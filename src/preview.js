'use strict';
const { randomBytes } = require('node:crypto');

// A deliberately small browser backend. Reject unsupported syntax explicitly.
function createPreview(ast) {
  const names = new Map();
  const name = (value) => {
    if (!names.has(value)) names.set(value, `s${names.size}`);
    return names.get(value);
  };
  const fail = (node) => {
    throw new Error(
      `Preview does not support ${node.type} at ${node.loc?.line}:${node.loc?.column}`,
    );
  };
  const literal = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
  function expression(node) {
    switch (node.type) {
      case 'Literal':
        if (typeof node.value !== 'string') return literal(node.value);
        return node.value
          .split(/\*\*([A-Za-z_][\w-]*)\*\*/g)
          .map((part, i) => (i % 2 ? `String(${name(part)})` : literal(part)))
          .join(' + ');
      case 'Identifier':
        return name(node.name);
      case 'ArrayExpression':
        return `[${node.elements.map(expression).join(',')}]`;
      case 'MemberExpression':
        if (
          !node.computed &&
          node.object.type === 'Identifier' &&
          node.object.name === 'Random' &&
          node.property === 'Choice'
        ) {
          return '((items) => items[Math.floor(Math.random() * items.length)])';
        }
        return fail(node);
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
          ].includes(node.operator)
        )
          return fail(node);
        return `(${expression(node.left)} ${node.operator} ${expression(node.right)})`;
      case 'AssignmentExpression':
        if (node.left.type !== 'Identifier' || node.operator !== '=')
          return fail(node);
        return `(${expression(node.left)} = ${expression(node.right)})`;
      case 'CallExpression':
        return `${expression(node.callee)}(${node.arguments.map(expression).join(',')})`;
      default:
        return fail(node);
    }
  }
  function statement(node) {
    switch (node.type) {
      case 'VariableDeclaration':
        return `${node.kind === 'Const' ? 'const' : 'let'} ${name(node.name)} = ${node.init ? expression(node.init) : 'undefined'};`;
      case 'FunctionDeclaration':
        return `function ${name(node.name)}(${node.params.map((p) => name(p.name) + (p.defaultValue ? ` = ${expression(p.defaultValue)}` : '')).join(',')}) {${node.body.map(statement).join('\n')}}`;
      case 'ReturnStatement':
        return `return ${node.argument ? expression(node.argument) : ''};`;
      case 'ExpressionStatement':
        return `${expression(node.expression)};`;
      default:
        return fail(node);
    }
  }
  let counter = 0;
  function view(node, parent) {
    if (!['ViewDeclaration', 'ObjectDeclaration'].includes(node.type))
      return fail(node);
    const element = `e${counter++}`;
    const kind = node.header[0]?.name;
    if (
      node.type === 'ObjectDeclaration' &&
      !['Text-Box', 'Button'].includes(kind)
    )
      return fail(node);
    let code = `const ${element} = document.createElement('${node.type === 'ViewDeclaration' ? 'section' : kind === 'Button' ? 'button' : 'div'}'); ${parent}.append(${element});\n`;
    for (const header of node.header) {
      if (
        header.type === 'Identifier' &&
        ['FSA', 'Text-Box', 'Button', 'Default', 'Rounded'].includes(
          header.name,
        )
      ) {
        if (header.name === 'Rounded')
          code += `${element}.style.borderRadius = '999px';\n`;
      } else if (
        header.type === 'CallExpression' &&
        ['MS', 'BMS'].includes(header.callee.name) &&
        header.arguments.length === 1 &&
        /^\d+(\.\d+)?%$/.test(header.arguments[0].value)
      ) {
        code += `${element}.style.width = ${literal(header.arguments[0].value)};\n`;
      } else fail(header);
    }
    for (const child of node.body) {
      if (child.type === 'ObjectDeclaration') code += view(child, element);
      else if (
        child.type === 'EventDeclaration' &&
        child.name === 'Clicked' &&
        !child.async &&
        !child.arguments.length
      ) {
        code += `${element}.addEventListener('click', () => {try {${child.body.map(statement).join('\n')} refresh();} catch (error) {showError(error);}});\n`;
      } else if (
        child.type === 'ExpressionStatement' &&
        child.expression.type === 'AssignmentExpression' &&
        child.expression.operator === '=' &&
        child.expression.left.type === 'PropertyReference' &&
        child.expression.left.name === 'Text'
      ) {
        code += `bindings.push(() => {${element}.textContent = ${expression(child.expression.right)};});\n`;
      } else fail(child);
    }
    return code;
  }
  const code = ast.body
    .map((node) =>
      node.type === 'ViewDeclaration'
        ? view(node, "document.getElementById('app')")
        : statement(node),
    )
    .join('\n');
  const nonce = randomBytes(16).toString('hex');
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'"><style>body{font:16px system-ui;padding:32px;color:var(--vscode-editor-foreground,#eee);background:var(--vscode-editor-background,#181818)}section{display:flex;flex-direction:column;gap:24px}button{padding:14px;border:0;background:var(--vscode-button-background,#1673c9);color:var(--vscode-button-foreground,white);cursor:pointer}#error{color:#e66;white-space:pre-wrap}</style></head><body><main id="app"></main><pre id="error" role="alert"></pre><script nonce="${nonce}">const bindings=[];const refresh=()=>bindings.forEach(fn=>fn());const showError=error=>document.getElementById('error').textContent=error.message;window.addEventListener('error',event=>showError(event.error || new Error(event.message)));try {${code}\nrefresh();} catch(error){showError(error);}</script></body></html>`;
}
module.exports = { createPreview };
