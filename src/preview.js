'use strict';
const acorn = require('acorn');
const { randomBytes } = require('node:crypto');
const {
  properties,
  presets,
  resolvePreset,
  POSITIONS,
  AUTO_LAYOUTS,
} = require('./presets');
const { installObjectRuntime, commands, arities } = require('./object-runtime');

// Shared browser compiler for standalone HTML and the editor preview.
function createPreview(ast, options = {}) {
  let context = null;
  let contextKind = null;
  const implicit = new Set(),
    declared = new Set();
  function scan(nodes) {
    for (const node of nodes) {
      if (node.type === 'VariableDeclaration') declared.add(node.name);
      if (
        node.type === 'ExpressionStatement' &&
        node.expression.callee?.name === 'Set-Var'
      ) {
        const target = node.expression.arguments[0];
        if (target?.type === 'Identifier') implicit.add(target.name);
      }
      if (node.body) scan(node.body);
    }
  }
  scan(ast.body);
  const names = new Map();
  const scopes = [new Map()];
  let javascriptCounter = 0;
  const localName = (value) => {
    if (!names.has(value)) names.set(value, `s${names.size}`);
    return names.get(value);
  };
  const name = (value) => {
    for (let i = scopes.length - 1; i >= 0; i--)
      if (scopes[i].has(value)) return scopes[i].get(value);
    return localName(value);
  };
  function withScope(nodes, extra, compile) {
    const scope = new Map();
    for (const value of extra) scope.set(value, localName(value));
    for (const node of nodes) {
      if (
        node.type === 'VariableDeclaration' ||
        node.type === 'FunctionDeclaration'
      )
        scope.set(node.name, localName(node.name));
    }
    scopes.push(scope);
    try {
      return compile();
    } finally {
      scopes.pop();
    }
  }
  function javascript(node) {
    let program;
    try {
      program = acorn.parse(node.code, { ecmaVersion: 'latest' });
    } catch (error) {
      throw new SyntaxError(
        `Invalid JavaScript block at ${node.loc.line}:${node.loc.column}: ${error.message}`,
      );
    }
    if (/<\/script/i.test(node.code))
      throw new Error(
        `JavaScript block at ${node.loc.line}:${node.loc.column} cannot contain a closing script tag`,
      );
    const exports = new Set();
    function binding(pattern) {
      if (pattern.type === 'Identifier') exports.add(pattern.name);
      else if (pattern.type === 'RestElement') binding(pattern.argument);
      else if (pattern.type === 'AssignmentPattern') binding(pattern.left);
      else if (pattern.type === 'ArrayPattern')
        pattern.elements.forEach((element) => {
          if (element) binding(element);
        });
      else if (pattern.type === 'ObjectPattern')
        pattern.properties.forEach((property) =>
          binding(property.type === 'RestElement' ? property : property.value),
        );
    }
    for (const item of program.body) {
      if (item.type === 'VariableDeclaration')
        item.declarations.forEach((declaration) => binding(declaration.id));
      else if (
        (item.type === 'FunctionDeclaration' ||
          item.type === 'ClassDeclaration') &&
        item.id
      )
        exports.add(item.id.name);
    }
    for (const key of exports)
      if (scopes[scopes.length - 1].has(key))
        throw new Error(
          `JavaScript declaration '${key}' conflicts with a declaration in the same scope at ${node.loc.line}:${node.loc.column}`,
        );
    const visible = new Map();
    for (const scope of scopes)
      for (const [key, value] of scope) visible.set(key, value);
    const descriptors = [...visible]
      .filter(([key]) => /^[A-Za-z_$][\w$]*$/.test(key) && !exports.has(key))
      .map(
        ([key, value]) =>
          `${literal(key)}:{get(){return ${value}},set(value){${value}=value},enumerable:true}`,
      );
    const id = `__stu_js_${javascriptCounter++}`;
    const exposed = [...exports]
      .map((key) => {
        const parameter =
          key === '__stu_value' ? '__stu_value_1' : '__stu_value';
        return `get [${literal(key)}](){return ${key}},set [${literal(key)}](${parameter}){${key}=${parameter}}`;
      })
      .join(',');
    for (const key of exports)
      scopes[scopes.length - 1].set(key, `${id}[${literal(key)}]`);
    return `const ${id} = (() => {with (Object.defineProperties(Object.create(null),{${descriptors.join(',')}})) {\n${node.code}\nreturn {${exposed}};\n}})();`;
  }
  const fail = (node) => {
    throw new Error(
      `Preview does not support ${node.type} at ${node.loc?.line}:${node.loc?.column}`,
    );
  };
  const literal = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
  const block = (nodes, extra = []) =>
    withScope(nodes, extra, () => nodes.map(statement).join('\n'));
  function expression(node) {
    switch (node.type) {
      case 'Literal':
        if (typeof node.value !== 'string') return literal(node.value);
        return node.value
          .split(/\*\*([A-Za-z_][\w-]*)\*\*/g)
          .map((part, i) => (i % 2 ? `String(${name(part)})` : literal(part)))
          .join(' + ');
      case 'Identifier':
        if (!scopes.some((scope) => scope.has(node.name))) {
          if (node.name === 'Time') return 'timeAPI';
          if (node.name === 'Random') return 'randomAPI';
        }
        if (node.name === 'User-Value' && context)
          return `Number(${context}.value)`;
        if (node.name === 'User-Checked' && context)
          return `${context}.checked`;
        if (node.name === 'User-Text' && context) return `${context}.value`;
        return name(node.name);
      case 'ArrayExpression':
        return `[${node.elements.map(expression).join(',')}]`;
      case 'MapExpression':
        return `Object.fromEntries([${node.entries.map(({ key, value }) => `[${expression(key)},${expression(value)}]`).join(',')}])`;
      case 'UnaryExpression':
        return `(${node.operator === 'Not' ? '!' : node.operator}${expression(node.argument)})`;
      case 'AwaitExpression':
        return `(await ${expression(node.argument)})`;
      case 'UpdateExpression':
        return `(${expression(node.argument)}${node.operator})`;
      case 'MemberExpression':
        if (
          !node.computed &&
          node.object.type === 'Identifier' &&
          node.object.name === 'Random' &&
          node.property === 'Choice'
        ) {
          return '((items) => items[Math.floor(Math.random() * items.length)])';
        }
        return `${expression(node.object)}[${node.computed ? expression(node.property) : literal(node.property)}]`;
      case 'BinaryExpression':
        if (
          ![
            '+',
            '-',
            '*',
            '/',
            '%',
            '**',
            '==',
            '!=',
            '===',
            '!==',
            '<',
            '>',
            '<=',
            '>=',
            '&&',
            '||',
            'Or',
          ].includes(node.operator)
        )
          return fail(node);
        return `(${expression(node.left)} ${node.operator === 'Or' ? '||' : node.operator} ${expression(node.right)})`;
      case 'AssignmentExpression':
        if (
          node.left.type === 'PropertyReference' &&
          context &&
          node.operator === '='
        ) {
          if (
            !Object.hasOwn(properties, node.left.name) &&
            ![
              'Text',
              'Placeholder',
              'Value',
              'Max',
              'Min',
              'Step',
              'Checked',
              'Title',
              'Duration',
            ].includes(node.left.name)
          )
            return fail(node);
          return `setProperty(${context}, ${literal(node.left.name)}, () => ${propertyValue(node.left.name, node.right)})`;
        }
        if (!['Identifier', 'MemberExpression'].includes(node.left.type))
          return fail(node);
        return `(${expression(node.left)} ${node.operator} ${expression(node.right)})`;
      case 'CallExpression':
        if (node.callee.type === 'Identifier') {
          const command = node.callee.name;
          if (command === 'Print')
            return `print(${node.arguments.map(expression).join(',')})`;
          const argument = (value) =>
            value.type === 'Identifier' &&
            !scopes.some((scope) => scope.has(value.name))
              ? literal(value.name)
              : expression(value);
          if (
            command === 'Bind' ||
            [
              'Bind-Visibility',
              'Bind-Enabled',
              'Bind-Value',
              'Bind-Checked',
            ].includes(command)
          ) {
            const expected = command === 'Bind' ? 3 : 2;
            if (node.arguments.length !== expected) return fail(node);
            const [target, field, variable] = node.arguments;
            const value = command === 'Bind' ? variable : field;
            const property =
              command === 'Bind'
                ? staticValue(field)
                : {
                    'Bind-Visibility': 'Visible',
                    'Bind-Enabled': 'Enabled',
                    'Bind-Value': 'Value',
                    'Bind-Checked': 'Checked',
                  }[command];
            if (value.type !== 'Identifier') return fail(value);
            return `objectAPI.bind(${argument(target)},${literal(property)},()=>${expression(value)}${['Bind-Value', 'Bind-Checked'].includes(command) ? `,value=>{${expression(value)}=value}` : ''})`;
          }
          if (
            commands.includes(command) ||
            Object.hasOwn(properties, command)
          ) {
            const counts = Object.hasOwn(properties, command)
              ? [1, 2]
              : arities[command];
            if (
              counts
                ? !counts.includes(node.arguments.length)
                : node.arguments.length < 2
            )
              throw new Error(
                command +
                  ' has an invalid argument count at ' +
                  node.loc.line +
                  ':' +
                  node.loc.column,
              );
            return `objectAPI.call(${literal(command)},${node.arguments.map(argument).join(',')})`;
          }
        }
        if (
          node.callee.type === 'Identifier' &&
          node.callee.name === 'Navigate'
        ) {
          if (node.arguments.length !== 1) return fail(node);
          return `navigate("go", ${expression(node.arguments[0])})`;
        }
        if (
          node.callee.type === 'MemberExpression' &&
          !node.callee.computed &&
          node.callee.object.type === 'Identifier' &&
          node.callee.object.name === 'Navigate'
        ) {
          const method = node.callee.property;
          const counts = {
            Back: 0,
            Forward: 0,
            Reload: 0,
            NewTab: 1,
            Replace: 1,
          };
          if (
            !Object.hasOwn(counts, method) ||
            node.arguments.length !== counts[method]
          )
            return fail(node);
          return `navigate(${literal(method)}, ${node.arguments.map(expression).join(',')})`;
        }
        if (node.callee.name === 'Set-Var') {
          const [target, object, field] = node.arguments;
          if (
            node.arguments.length !== 3 ||
            target.type !== 'Identifier' ||
            object.type !== 'Identifier' ||
            field.type !== 'Identifier' ||
            field.name !== 'User-Text'
          )
            return fail(node);
          return `(${name(target.name)} = getObject(${literal(object.name)}).value)`;
        }
        return `${expression(node.callee)}(${node.arguments.map(expression).join(',')})`;
      default:
        return fail(node);
    }
  }
  function statement(node) {
    switch (node.type) {
      case 'EventDeclaration':
        if (node.name !== 'Custom_if' || node.arguments.length !== 1)
          return fail(node);
        return `watchers.push({active:false, test:()=>${expression(node.arguments[0])}, run:${node.async ? 'async ' : ''}()=>{try {${block(node.body)}}catch(error){showError(error)}}});`;
      case 'ImportDeclaration':
        if (!['Random', 'Time'].includes(node.name))
          throw new Error(`Unknown browser module: ${node.name}`);
        return '';
      case 'IfStatement':
        return (
          node.branches
            .map(
              (branch, i) =>
                `${i ? 'else ' : ''}if (${expression(branch.condition)}) {${block(branch.body)}}`,
            )
            .join(' ') +
          (node.alternate ? ` else {${block(node.alternate)}}` : '')
        );
      case 'RepeatStatement': {
        const id = javascriptCounter++;
        return `for (let __repeat${id}=0, __count${id}=${expression(node.arguments[0])}; __repeat${id}<__count${id}; __repeat${id}++) {${block(node.body)}}`;
      }
      case 'WhileStatement':
        return `while (${expression(node.arguments[0])}) {${block(node.body)}}`;
      case 'ForEachStatement':
        return `for (let ${name(node.arguments[0].name)} of ${expression(node.arguments[1])}) {${block(node.body, [node.arguments[0].name])}}`;
      case 'ForStatement': {
        const [variable, start, end, step] = node.arguments;
        const id = javascriptCounter++,
          v = name(variable.name);
        return `{const __end${id}=${expression(end)}, __step${id}=${step ? expression(step) : '1'}; if (!Number.isFinite(__step${id}) || __step${id}===0) throw new Error('For step must be finite and nonzero'); for (let ${v}=${expression(start)}; __step${id}>0 ? ${v}<__end${id} : ${v}>__end${id}; ${v}+=__step${id}) {${block(node.body, [variable.name])}}}`;
      }
      case 'BreakStatement':
        return 'break;';
      case 'ContinueStatement':
        return 'continue;';
      case 'ThrowStatement':
        return `throw ${expression(node.argument)};`;
      case 'TryStatement':
        return `try {${block(node.body)}}${node.handler ? ` catch (${name(node.handler.param)}) {${block(node.handler.body, [node.handler.param])}}` : ''}${node.finalizer ? ` finally {${block(node.finalizer)}}` : ''}`;
      case 'ActionStatement': {
        const call = node.expression;
        if (
          call.callee.object?.name === 'Time' &&
          call.callee.property === 'Wait' &&
          call.arguments.length === 1
        )
          return `setTimeout(async () => {try {${block(node.body)} refresh();} catch(error){showError(error)}}, duration(${expression(call.arguments[0])}));`;
        if (
          ![
            'On-Click',
            'On-Hover',
            'On-Unhover',
            'On-Double-Click',
            'On-Change',
            'On-Show',
            'On-Hide',
            'On-Create',
            'On-Resize',
            'On-Animation-End',
          ].includes(call.callee.name) ||
          call.arguments.length !== 1
        )
          return fail(node);
        const target = call.arguments[0];
        const ref =
          target.type === 'Identifier' &&
          !scopes.some((scope) => scope.has(target.name))
            ? literal(target.name)
            : expression(target);
        return `objectAPI.on(${ref},${literal(call.callee.name)},()=>{${withScope(node.body, [], () => node.body.map(statement).join('\n'))}});`;
      }
      case 'VariableDeclaration':
        if (
          context &&
          node.kind === 'Set' &&
          node.name.toLowerCase() === 'text' &&
          node.init.type === 'Identifier' &&
          node.init.name === 'User-Text'
        ) {
          if (contextKind !== 'Editable-Text-Box') return fail(node);
          const variable = name(node.name);
          return `let ${variable}; initializers.push(() => {${variable} = ${context}.value;}); ${context}.addEventListener('input', () => {${variable} = ${context}.value; refresh();});`;
        }
        return `${node.kind === 'Con' ? 'const' : 'let'} ${name(node.name)} = ${node.init ? expression(node.init) : 'undefined'};`;
      case 'FunctionDeclaration':
        return withScope(
          node.body,
          node.params.map((p) => p.name),
          () =>
            `${node.async ? 'async ' : ''}function ${name(node.name)}(${node.params.map((p) => name(p.name) + (p.defaultValue ? ` = ${expression(p.defaultValue)}` : '')).join(',')}) {${node.body.map(statement).join('\n')}}`,
        );
      case 'ReturnStatement':
        return `return ${node.argument ? expression(node.argument) : ''};`;
      case 'ExpressionStatement':
        return `${expression(node.expression)};`;
      case 'JavaScriptBlock':
        return javascript(node);
      default:
        return fail(node);
    }
  }
  let counter = 0;
  const ids = new Set();
  function staticValue(node) {
    if (node.type === 'Literal') return node.value;
    if (node.type === 'Identifier') return node.name;
    return fail(node);
  }
  function positionLength(node) {
    let sign = '';
    let value = node;
    if (node.type === 'UnaryExpression' && ['-', '+'].includes(node.operator)) {
      sign = node.operator === '-' ? '-' : '';
      value = node.argument;
    }
    if (value.type !== 'Literal') return fail(node);
    if (
      value.literalType === 'PERCENT' ||
      (value.literalType === 'UNIT' && /px$/.test(value.value))
    )
      return sign + value.value;
    if (typeof value.value === 'number') return `${sign}${value.value}px`;
    return fail(node);
  }
  function propertyValue(property, node) {
    return properties[property] && node.type === 'Identifier'
      ? literal(node.name)
      : expression(node);
  }
  function view(node, parent) {
    if (!['ViewDeclaration', 'ObjectDeclaration'].includes(node.type))
      return fail(node);
    const element = `e${counter++}`;
    const previous = context;
    const previousKind = contextKind;
    context = element;
    const kind =
      node.type === 'ViewDeclaration' ? 'View' : node.header[0]?.name;
    contextKind = kind;
    const tags = {
      View: 'section',
      'Text-Box': 'div',
      Button: 'button',
      'Editable-Text-Box': 'input',
      SideBar: 'aside',
      Container: 'div',
      NavBar: 'nav',
      CheckBox: 'input',
      Slider: 'input',
      Switch: 'input',
      Table: 'table',
      'Table-Row': 'tr',
      'Table-Cell': 'td',
      'Table-Header': 'th',
      Progress: 'progress',
    };
    if (!Object.hasOwn(tags, kind)) return fail(node);
    if (ids.has(node.id)) throw new Error(`Duplicate object ID: ${node.id}`);
    ids.add(node.id);
    let style = { position: 'relative' },
      modifiers = {},
      attributes = {},
      hover = {},
      applied = [],
      behaviors = [];
    if (kind === 'Slider' || kind === 'Switch') {
      const preset = resolvePreset(kind, kind);
      Object.assign(style, preset.style);
      Object.assign(attributes, preset.attributes);
      applied.push(kind);
      if (preset.behavior) behaviors.push(preset.behavior);
    }
    for (const header of node.header.slice(1)) {
      const key = header.name || header.callee?.name;
      if (header.type === 'Identifier') {
        if (Object.hasOwn(POSITIONS, key)) {
          const { x, y } = POSITIONS[key];
          modifiers.position = 'absolute';
          modifiers.left = `${x}%`;
          modifiers.top = `${y}%`;
          modifiers.transform = `translate(-${x}%, -${y}%)`;
        } else if (key === 'Fill') {
          modifiers.alignSelf = 'stretch';
          modifiers.justifySelf = 'stretch';
          modifiers.width = '100%';
          modifiers.height = '100%';
          modifiers.gridRow = '1 / -1';
          modifiers.gridColumn = '1 / -1';
        } else if (AUTO_LAYOUTS.includes(key)) {
          modifiers.position = 'static';
          modifiers.left = 'auto';
          modifiers.top = 'auto';
          modifiers.transform = 'none';
          modifiers.translate = 'none';
          modifiers.right = 'auto';
          modifiers.bottom = 'auto';
          modifiers.minWidth = '0';
          modifiers.maxWidth = '100%';
          modifiers.overflowWrap = 'anywhere';
          attributes['data-layout'] = key.toLowerCase();
          if (['View', 'Container', 'SideBar', 'NavBar'].includes(kind)) {
            style.display = 'flex';
            style.flexWrap = 'wrap';
            style.gap = '16px';
            style.alignItems = 'stretch';
          }
        } else if (key === 'Fixed') {
          modifiers.position = 'fixed';
        } else if (key === 'Sticky') {
          modifiers.position = 'sticky';
          modifiers.top = '0px';
        } else {
          const preset = resolvePreset(key, kind);
          Object.assign(style, preset.style);
          Object.assign(attributes, preset.attributes);
          Object.assign(hover, preset.hover);
          applied.push(key);
          if (preset.behavior) behaviors.push(preset.behavior);
        }
      } else if (header.type === 'CallExpression') {
        if (key === 'XY' && header.arguments.length === 2) {
          modifiers.position = 'absolute';
          modifiers.left = positionLength(header.arguments[0]);
          modifiers.top = positionLength(header.arguments[1]);
          modifiers.transform = 'none';
        } else if (key === 'Offset' && header.arguments.length === 2) {
          modifiers.translate = `${positionLength(header.arguments[0])} ${positionLength(header.arguments[1])}`;
        } else if (
          key === 'Cell' &&
          header.arguments.length === 2 &&
          header.arguments.every(
            (argument) =>
              argument.type === 'Literal' &&
              argument.literalType === 'INTEGER' &&
              argument.value >= 1 &&
              argument.value <= 5,
          )
        ) {
          modifiers.gridRow = String(header.arguments[0].value);
          modifiers.gridColumn = String(header.arguments[1].value);
        } else if (key === 'Custom') {
          for (const arg of header.arguments) {
            if (
              arg.type !== 'AssignmentExpression' ||
              arg.operator !== '=' ||
              !Object.hasOwn(properties, arg.left.name)
            )
              return fail(arg);
            style[properties[arg.left.name]] = staticValue(arg.right);
          }
          applied.push(key);
        } else if (
          Object.hasOwn(properties, key) &&
          header.arguments.length === 1
        )
          modifiers[properties[key]] = staticValue(header.arguments[0]);
        else if (
          [
            ...Object.keys(POSITIONS),
            'TL',
            'TMS',
            'TR',
            'ML',
            'MS',
            'MR',
            'BL',
            'BMS',
            'BR',
            'Left',
            'Right',
            'Top',
            'Bottom',
            'Center',
          ].includes(key) &&
          header.arguments.length === 1 &&
          /^\d+(\.\d+)?%$/.test(header.arguments[0].value)
        ) {
          const value = header.arguments[0].value;
          if (Object.hasOwn(POSITIONS, key)) {
            const { x, y } = POSITIONS[key];
            modifiers.position = 'absolute';
            modifiers.left = `${x}%`;
            modifiers.top = `${y}%`;
            modifiers.transform = `translate(-${x}%, -${y}%)`;
            modifiers.width = value;
            continue;
          }
          if (key === 'Top' || key === 'Bottom') {
            modifiers.width = '100%';
            modifiers.height = value;
            modifiers.alignSelf = 'stretch';
          } else {
            modifiers.width = value;
            modifiers.alignSelf = ['TL', 'ML', 'BL', 'Left'].includes(key)
              ? 'flex-start'
              : ['TR', 'MR', 'BR', 'Right'].includes(key)
                ? 'flex-end'
                : 'center';
          }
          if (['TL', 'TMS', 'TR', 'Top'].includes(key))
            modifiers.marginBottom = 'auto';
          if (['BL', 'BMS', 'BR', 'Bottom'].includes(key))
            modifiers.marginTop = 'auto';
        } else return fail(header);
      } else return fail(header);
    }
    if (
      node.body.some(
        (child) =>
          child.type === 'ObjectDeclaration' &&
          child.header.some((header) => header.callee?.name === 'Cell'),
      )
    ) {
      style.display = 'grid';
      style.gridTemplateColumns = 'repeat(5, minmax(0, 1fr))';
      style.gridTemplateRows = 'repeat(5, minmax(0, 1fr))';
    }
    if (kind === 'View') {
      if (node.header[0]?.name !== 'FSA') return fail(node.header[0]);
      style.minHeight = 'calc(100vh - 64px)';
    }
    const tag = behaviors.includes('DropdownMenu')
      ? 'details'
      : behaviors.includes('CircularProgress')
        ? 'div'
        : tags[kind];
    let code = `const ${element} = document.createElement(${literal(tag)}); ${parent}.append(${element}); objects.set(${literal(node.id)},${element}); ${element}.id=${literal(node.id)};\n`;
    code += `${element}.dataset.kind=${literal(kind)}; ${element}.dataset.presets=${literal(applied.join(' '))};\n`;
    if (kind === 'CheckBox') code += `${element}.type='checkbox';\n`;
    if (kind === 'Button') code += `${element}.type='button';\n`;
    code += `Object.assign(${element}.style,${literal({ ...style, ...modifiers })});\n`;
    code += `${element}.stuLayout=${literal({ position: 'relative', ...modifiers })};\n`;
    for (const [key, value] of Object.entries(attributes))
      code += `${element}.setAttribute(${literal(key)},${literal(value)});\n`;
    code += `setup(${element},${literal(behaviors)});\n`;
    if (Object.keys(hover).length)
      code += `setupHover(${element},${literal(hover)});\n`;
    code += withScope(node.body, [], () => {
      let code = '';
      for (const child of node.body) {
        if (child.type === 'ObjectDeclaration') code += view(child, element);
        else if (
          child.type === 'EventDeclaration' &&
          ['Clicked', 'Hovered', 'Unhovered', 'Input', 'Changed'].includes(
            child.name,
          ) &&
          !child.arguments.length
        ) {
          const body = withScope(child.body, [], () =>
            child.body.map(statement).join('\n'),
          );
          const eventName = {
            Clicked: 'click',
            Hovered: 'mouseenter',
            Unhovered: 'mouseleave',
            Input: 'input',
            Changed: 'change',
          }[child.name];
          code += `${element}.addEventListener(${literal(eventName)}, ${child.async ? 'async ' : ''}() => {try {${body} refresh();} catch (error) {showError(error);}});\n`;
          if (
            child.name === 'Clicked' &&
            ![
              'Button',
              'Editable-Text-Box',
              'CheckBox',
              'Slider',
              'Switch',
            ].includes(kind)
          )
            code += `${element}.tabIndex=0; ${element}.setAttribute('role','button'); ${element}.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();${element}.click();}});\n`;
        } else if (
          child.type === 'ExpressionStatement' &&
          child.expression.type === 'AssignmentExpression' &&
          child.expression.operator === '=' &&
          child.expression.left.type === 'PropertyReference'
        ) {
          const property = child.expression.left.name;
          if (
            !Object.hasOwn(properties, property) &&
            ![
              'Text',
              'Placeholder',
              'Value',
              'Max',
              'Min',
              'Step',
              'Checked',
              'Title',
              'Duration',
            ].includes(property)
          )
            return fail(child);
          code += `setProperty(${element},${literal(property)},()=>${propertyValue(property, child.expression.right)});\n`;
        } else if (
          child.type === 'VariableDeclaration' ||
          child.type === 'JavaScriptBlock' ||
          child.type === 'ActionStatement' ||
          child.type === 'ExpressionStatement'
        ) {
          code += statement(child);
        } else code += statement(child);
      }
      return code;
    });
    context = previous;
    contextKind = previousKind;
    return code;
  }
  const code =
    [...implicit]
      .filter((value) => !declared.has(value))
      .map((value) => `let ${name(value)} = '';`)
      .join('\n') +
    withScope(ast.body, [...implicit], () =>
      ast.body
        .map((node) =>
          node.type === 'ViewDeclaration'
            ? view(node, "document.getElementById('app')")
            : statement(node),
        )
        .join('\n'),
    );
  const nonce = randomBytes(16).toString('hex');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data: https: http:"><style>
body{font:16px system-ui;padding:32px;color:var(--vscode-editor-foreground,#eee);background:var(--vscode-editor-background,#181818)}
section{display:flex;flex-direction:column;gap:24px}
button{padding:14px;border:0;background:var(--vscode-button-background,#1673c9);color:var(--vscode-button-foreground,white);cursor:pointer}
#error{color:#e66;white-space:pre-wrap}
[data-kind]{box-sizing:border-box}
[data-kind][hidden]{display:none!important}
[data-layout]{min-width:0;max-width:100%;overflow-wrap:anywhere}
[data-layout] > [data-kind]{min-width:0;max-width:100%;flex-shrink:1;overflow-wrap:anywhere}
[data-layout]:not([data-layout="auto"]){width:100%;margin-inline:auto;flex-direction:row}
[data-layout="phone_auto"]{max-width:min(100%,480px)!important;--stu-columns:1}
[data-layout="ipad_auto"],[data-layout="tablet_auto"]{max-width:min(100%,820px)!important;--stu-columns:2}
[data-layout="small_auto"]{max-width:min(100%,1100px)!important;--stu-columns:3}
[data-layout="medium_auto"]{max-width:min(100%,1440px)!important;--stu-columns:4}
[data-layout="large_auto"]{max-width:min(100%,1920px)!important;--stu-columns:5}
[data-layout]:not([data-layout="auto"]) > [data-kind]{flex:1 1 max(220px,calc(100% / var(--stu-columns) - 16px));max-width:100%}
[data-layout="phone_auto"] > [data-kind]{flex-basis:100%}
[data-layout] :is(button,input,select,textarea){max-width:100%;min-height:44px;font-size:inherit}
[data-presets~="Scroll"],[data-presets~="Scroll-X"],[data-presets~="Scroll-Y"]{min-width:0;min-height:0;scrollbar-gutter:stable;overscroll-behavior:contain}
[data-presets~="Scroll-X"] > [data-kind],[data-presets~="Scroll-Y"] > [data-kind],[data-presets~="Scroll"] > [data-kind]{flex-shrink:0}
@media(max-width:600px){body:has([data-layout]){margin:0;padding:12px}[data-layout]:not([data-layout="auto"]) > [data-kind]{flex-basis:100%}}
progress{appearance:none;border:0;background:#e2e8f0;color:#2563eb;accent-color:currentColor}
progress::-webkit-progress-bar{background:#e2e8f0;border-radius:inherit}
progress::-webkit-progress-value{background:currentColor;border-radius:inherit}
progress::-moz-progress-bar{background:currentColor;border-radius:inherit}
[data-presets~="StripedTable"] tr:nth-child(even){background:#e2e8f0;color:#0f172a}
[data-presets~="CompactTable"] td,[data-presets~="CompactTable"] th{padding:4px}
[data-presets~="BorderedTable"] td,[data-presets~="BorderedTable"] th{border:1px solid #94a3b8}
:is([data-presets~="Toggle"],[data-presets~="Switch"]){background:#94a3b8;vertical-align:middle}
:is([data-presets~="Toggle"],[data-presets~="Switch"]):checked{background:currentColor}
:is([data-presets~="Toggle"],[data-presets~="Switch"])::before{content:'';display:block;width:18px;height:18px;margin:3px;border-radius:50%;background:white;transition:transform .2s}
:is([data-presets~="Toggle"],[data-presets~="Switch"]):checked::before{transform:translateX(20px)}
[data-presets~="SearchInput"]{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='10' cy='10' r='6' fill='none' stroke='%2364748b' stroke-width='2'/%3E%3Cpath d='M15 15l5 5' stroke='%2364748b' stroke-width='2'/%3E%3C/svg%3E");background-position:10px center;background-size:16px;background-repeat:no-repeat}
[data-presets~="Loading"]::before{content:'';display:inline-block;box-sizing:border-box;width:1em;height:1em;border:0.125em solid #cbd5e1;border-top-color:currentColor;border-radius:50%;animation:stu-spin 1s linear infinite}
@keyframes stu-fade-in{from{opacity:0}to{opacity:1}}
@keyframes stu-slide-in{from{opacity:0;translate:0 16px}to{opacity:1;translate:0 0}}
@keyframes stu-rotate{to{rotate:360deg}}
@keyframes stu-fade-out{from{opacity:1}to{opacity:0}}
@keyframes stu-slide-down{from{opacity:0;translate:0 -16px}to{opacity:1;translate:0 0}}
@keyframes stu-slide-left{from{opacity:0;translate:16px 0}to{opacity:1;translate:0 0}}
@keyframes stu-slide-right{from{opacity:0;translate:-16px 0}to{opacity:1;translate:0 0}}
@keyframes stu-bounce{0%,100%{translate:0 0}50%{translate:0 -12px}}
@keyframes stu-shake{0%,100%{translate:0 0}25%,75%{translate:-6px 0}50%{translate:6px 0}}
@keyframes stu-spin{to{transform:rotate(360deg)}}@keyframes stu-pulse{50%{opacity:.5}}
@media (prefers-reduced-motion:reduce){[data-presets]{animation:none!important}[data-presets~="Loading"]::before,[data-presets~="Skeleton"]{animation:none}:is([data-presets~="Toggle"],[data-presets~="Switch"])::before{transition:none}}
</style></head><body><main id="app"></main><pre id="error" role="alert"></pre><script nonce="${nonce}">
const properties=${literal(properties)};
const objects=new Map(), bindings=new Map(), initializers=[];
const showError=error=>document.getElementById('error').textContent=error?.message ?? String(error);
const watchers=[];
function print(...values){const line=document.createElement('pre');line.textContent=values.map(String).join(' ');document.getElementById('app').append(line)}
function duration(value){const match=String(value).match(/^(\\d+(?:\\.\\d+)?)(ms|s)?$/);if(!match)throw new Error('Time.Wait requires a non-negative duration');return Number(match[1])*(match[2]==='s'?1000:1)}
const timeAPI={Wait:value=>new Promise(resolve=>setTimeout(resolve,duration(value)))};
const randomAPI={Choice:items=>items[Math.floor(Math.random()*items.length)]};
window.addEventListener('error',event=>showError(event.error || new Error(event.message)));
${options.webview ? `const vscode=acquireVsCodeApi();` : ''}
function navigate(action,target){
  if(action==='go'||action==='NewTab'||action==='Replace'){
    if(typeof target!=='string'||!target.trim())throw new Error('Navigate requires a non-empty destination string');
    if(/^[a-z][a-z0-9+.-]*:/i.test(target)){
      if(!/^https?:\\/\\//i.test(target))throw new Error('Navigate only supports .stu paths and HTTP(S) URLs');
    }else if(!/\\.stu(?:[?#].*)?$/i.test(target)||target.startsWith('//')){
      throw new Error('Navigate requires a .stu path or HTTP(S) URL');
    }
  }
  ${
    options.playground
      ? `parent.postMessage({type:'stu-navigate',action,target}, '*');`
      : options.webview
        ? `vscode.postMessage({type:'navigate',action,target});`
        : `
  if(action==='Back')return window.history.back();
  if(action==='Forward')return window.history.forward();
  if(action==='Reload')return window.location.reload();
  const destination=/^https?:\\/\\//i.test(target)?target:target.replace(/\\.stu(?=([?#]|$))/i,'.html');
  if(action==='NewTab')window.open(destination,'_blank','noopener');
  else if(action==='Replace')window.location.replace(destination);
  else window.location.assign(destination);`
  }
}
function getObject(id){const element=objects.get(id);if(!element)throw new Error('Unknown object: '+id);if(element.dataset.kind!=='Editable-Text-Box')throw new Error('Set-Var requires an Editable-Text-Box: '+id);return element}
function refresh(){for(const watcher of watchers){const active=Boolean(watcher.test());if(active&&!watcher.active){watcher.active=true;const result=watcher.run();if(result?.then)result.then(refresh,showError)}else watcher.active=active}for(const properties of bindings.values())for(const update of properties.values())update()}
function setupHover(element,styles){
  element.stuHoverCleanup?.();
  let hovered=false,focused=false,saved=null;
  const update=()=>{
    const active=hovered||focused;
    if(active&&!saved){
      saved={};
      const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      for(const [key,value] of Object.entries(styles)){
        if(reduced&&['scale','translate','rotate'].includes(key))continue;
        saved[key]=element.style[key]||'';
        element.style[key]=value;
      }
    }else if(!active&&saved){Object.assign(element.style,saved);saved=null}
  };
  const listeners={mouseenter:()=>{hovered=true;update()},mouseleave:()=>{hovered=false;update()},focusin:()=>{focused=true;update()},focusout:event=>{if(event.relatedTarget&&element.contains(event.relatedTarget))return;focused=false;update()}};
  for(const [type,listener] of Object.entries(listeners))element.addEventListener(type,listener);
  element.stuHoverCleanup=()=>{hovered=false;focused=false;update();for(const [type,listener] of Object.entries(listeners))element.removeEventListener(type,listener)};
}
function setup(element,behaviors){
  if(element.dataset.kind==='Progress')element.max=100;
  if(behaviors.includes('DropdownMenu')){const summary=document.createElement('summary');summary.textContent='Menu';element.append(summary);element.stuText=summary}
  if(behaviors.includes('Tooltip')){element.tabIndex=0}
  if(behaviors.includes('CircularProgress')){element.setAttribute('role','progressbar')}
  if(behaviors.includes('Loading'))element.setAttribute('role','status');
  if(behaviors.includes('Toast'))element.setAttribute('role','status');
  if(behaviors.includes('SearchInput'))element.setAttribute('aria-label','Search');
}
function setProperty(element,property,value){
  let entries=bindings.get(element);if(!entries){entries=new Map();bindings.set(element,entries)}
  let initial=true;
  const update=()=>{
    const result=value();
    if(property==='Text'){
      if(element.dataset.kind==='Editable-Text-Box'){if(initial)element.value=result}
      else {if(!element.stuText){element.stuText=document.createElement('span');element.prepend(element.stuText)}element.stuText.textContent=result}
      if(element.dataset.presets.split(' ').includes('Tooltip'))element.title=result;
    }else if(property==='Background-Image'){
      const url=String(result);
      if(url==='none')element.style.backgroundImage='none';
      else {
        if(!/^https?:\\/\\//i.test(url)&&!/^data:image\\/png;base64,/i.test(url))throw new Error('Background-Image requires an HTTP(S) image URL or a data:image/png;base64 URL');
        element.style.backgroundImage='url('+JSON.stringify(url)+')';
      }
    }else if(Object.hasOwn(properties,property)){
      let css=result;
      if(property==='Text-Wrap')css=result===true?'normal':result===false?'nowrap':String(result).toLowerCase();
      else if(property==='Grid-Columns'||property==='Grid-Rows'){
        if(typeof result==='number'){if(!Number.isInteger(result)||result<1)throw new Error(property+' requires a positive integer');css='repeat('+result+', minmax(0, 1fr))'}
        element.style.display='grid';
      }else if(['Alignment','Text-Align','Vertical-Align','Font-Style','Border-Style','Flex-Direction','Flex-Wrap','Justify-Content','Align-Items','Align-Self','Pointer-Events','Visibility','Text-Overflow','Display'].includes(property))css=String(result).toLowerCase();
      if(property==='Alignment'||property==='Text-Align'){
        element.style.textAlign=css;
        // Text in a flex container is a flex item; text-align alone cannot place it.
        const display=element.style.display;
        if(display==='flex'||display==='inline-flex')element.style[element.style.flexDirection==='column'?'alignItems':'justifyContent']=({left:'flex-start',right:'flex-end',center:'center',start:'flex-start',end:'flex-end'})[css]||css;
      }else if(property==='Vertical-Align'){
        if(!['input','td','th'].includes(element.tagName.toLowerCase())){element.style.display='flex';element.style.flexDirection='column';element.style.justifyContent=({top:'flex-start',middle:'center',bottom:'flex-end'})[css]||css}
        element.style.verticalAlign=css;
      }else element.style[properties[property]]=css;
    }
    else if(property==='Placeholder')element.placeholder=result;
    else if(property==='Title')element.title=result;
    else if(property==='Checked'){if(initial || element.stuChecked!==Boolean(result))element.checked=Boolean(result);element.stuChecked=Boolean(result)}
    else if(property==='Duration'){const duration=Number(result);if(!Number.isFinite(duration)||duration<0)throw new Error('Duration must be a non-negative number of milliseconds');element.stuDuration=duration}
    else if(property==='Min'||property==='Step')element[property.toLowerCase()]=result;
    else if(property==='Value'||property==='Max'){
      if(element.dataset.presets.split(' ').includes('CircularProgress')){
        element.setAttribute(property==='Value'?'aria-valuenow':'aria-valuemax',result);
        const current=Number(element.getAttribute('aria-valuenow')||0),max=Number(element.getAttribute('aria-valuemax')||100);
        const percent=max>0?Math.max(0,Math.min(100,current/max*100)):0;
        element.style.backgroundImage='radial-gradient(closest-side, white 70%, transparent 72%), conic-gradient(currentColor '+percent+'%, #e2e8f0 0)';
      }else if(property!=='Value'||initial||element.stuValue!==result){element[property.toLowerCase()]=result;if(property==='Value')element.stuValue=result}
    }
    initial=false;
  };
  entries.set(property,update);
}
const objectAPI=(${installObjectRuntime.toString()})({objects,bindings,properties,presets:${literal(presets)},positions:${literal(POSITIONS)},setProperty,refresh,setupHover,initializers,showError});
(async () => {try {${code}
refresh();
objectAPI.capture();
for(const initialize of initializers)initialize();
refresh();
for(const element of objects.values())if(element.dataset.presets.split(' ').includes('Toast'))setTimeout(()=>{element.hidden=true},element.stuDuration===undefined?5000:element.stuDuration);
} catch(error){showError(error);}})();</script></body></html>`;
}
module.exports = { createPreview };
