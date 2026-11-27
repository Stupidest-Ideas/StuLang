'use strict';

const { tokenize } = require('./lexer');
const TYPES = new Set([
  'Int',
  'Flo',
  'Str',
  'Chr',
  'Bool',
  'Ary',
  'Map',
  'Auto',
]);
const PRECEDENCE = {
  '=': 1,
  '+=': 1,
  '-=': 1,
  '*=': 1,
  '/=': 1,
  Or: 2,
  '||': 2,
  '&&': 3,
  '==': 4,
  '!=': 4,
  '>': 5,
  '<': 5,
  '>=': 5,
  '<=': 5,
  '+': 6,
  '-': 6,
  '*': 7,
  '/': 7,
  '%': 7,
  '**': 8,
};
const assignable = (node) =>
  ['Identifier', 'MemberExpression', 'PropertyReference'].includes(node.type);

class Parser {
  constructor(input, options = {}) {
    this.tokens = typeof input === 'string' ? tokenize(input, options) : input;
    this.index = 0;
    this.filename = options.filename || '<source>';
  }
  current() {
    return this.tokens[this.index];
  }
  is(value) {
    return this.current().value === value;
  }
  take() {
    return this.tokens[this.index++];
  }
  match(value) {
    if (this.is(value)) return this.take();
    return null;
  }
  error(message, token = this.current()) {
    throw new SyntaxError(
      `${this.filename}:${token.line}:${token.column}: ${message}`,
    );
  }
  expect(value) {
    if (!this.is(value))
      this.error(
        `Expected '${value}', found '${this.current().value ?? 'end of file'}'`,
      );
    return this.take();
  }
  name() {
    if (this.current().type !== 'IDENT') this.error('Expected an identifier');
    return this.take().value;
  }
  node(type, token, fields = {}) {
    return { type, ...fields, loc: { line: token.line, column: token.column } };
  }
  parse() {
    const start = this.current(),
      body = [];
    while (this.current().type !== 'EOF') body.push(this.statement(false));
    return this.node('Program', start, { body });
  }
  end(action) {
    if (this.match(':') || this.match(';')) return;
    if (action && this.is('<')) return;
    this.error("Expected ':' or ';' after statement");
  }
  body(close, action = false) {
    const body = [];
    while (!this.is(close)) {
      if (this.current().type === 'EOF')
        this.error(`Unclosed block; expected '${close}'`);
      body.push(this.statement(action));
    }
    this.expect(close);
    return body;
  }
  action() {
    this.expect('>');
    return this.body('<', true);
  }
  args() {
    this.expect('(');
    const args = [];
    if (!this.is(')')) {
      do {
        args.push(this.expression());
      } while (this.match(';'));
    }
    this.expect(')');
    return args;
  }
  statement(action) {
    const token = this.current();
    let async = false;
    if (this.match('Async')) async = true;
    if (this.is('Func')) {
      this.take();
      const name = this.name();
      this.expect('(');
      const params = [];
      if (!this.is(')'))
        do {
          const param = this.current(),
            name = this.name();
          const defaultValue = this.match('=') ? this.expression(2) : null;
          params.push(this.node('Parameter', param, { name, defaultValue }));
        } while (this.match(';'));
      this.expect(')');
      this.expect(':');
      this.expect('(');
      const body = this.body(')');
      this.expect(':');
      return this.node('FunctionDeclaration', token, {
        name,
        params,
        async,
        body,
      });
    }
    if (['EVENT', 'CUSTOM_IF'].includes(this.current().type)) {
      const event = this.take();
      const args = this.is('(') ? this.args() : [];
      if (event.type === 'CUSTOM_IF' && args.length !== 1)
        this.error('Custom_if requires one condition', event);
      return this.node('EventDeclaration', token, {
        name: event.value,
        arguments: args,
        async,
        body: this.action(),
      });
    }
    if (async) this.error('Async must precede Func or an event', token);
    if (this.is('View') || this.is('Object')) {
      const kind = this.take().value;
      const header = [];
      while (this.match(';') || this.match(','))
        header.push(this.expression(2));
      if (header.length < 2)
        this.error(`${kind} requires a type/layout and an ID`, token);
      const id = header.pop();
      if (id.type !== 'Identifier')
        this.error(`${kind} ID must be an identifier`, token);
      this.expect(':');
      this.expect('(');
      const body = this.body(')');
      this.expect(':');
      if (kind === 'View') this.expect(':');
      return this.node(`${kind}Declaration`, token, {
        id: id.name,
        header,
        body,
      });
    }
    if (this.match('Imp')) {
      this.expect('(');
      const name = this.name();
      this.expect(')');
      this.end(action);
      return this.node('ImportDeclaration', token, { name });
    }
    if (this.is('Var') || this.is('Con') || this.is('Set')) {
      const kind = this.take().value;
      const dataType = TYPES.has(this.current().value)
        ? this.take().value
        : 'Auto';
      const name = this.name();
      this.expect('=');
      const init = this.expression(2, !action);
      this.end(action);
      return this.node('VariableDeclaration', token, {
        kind,
        dataType,
        name,
        init,
      });
    }
    if (this.match('If')) {
      const branches = [];
      const condition = this.singleArgument();
      branches.push({ condition, body: this.action() });
      while (this.match('Elif'))
        branches.push({
          condition: this.singleArgument(),
          body: this.action(),
        });
      const alternate = this.match('Else') ? this.action() : null;
      return this.node('IfStatement', token, { branches, alternate });
    }
    if (['Repeat', 'While', 'For', 'ForEach'].includes(this.current().value)) {
      const kind = this.take().value,
        args = this.args();
      const counts = { Repeat: [1], While: [1], For: [3, 4], ForEach: [2] };
      if (!counts[kind].includes(args.length))
        this.error(`Invalid ${kind} argument count`, token);
      if (['For', 'ForEach'].includes(kind) && args[0].type !== 'Identifier')
        this.error('Loop variable must be an identifier', token);
      return this.node(`${kind}Statement`, token, {
        arguments: args,
        body: this.action(),
      });
    }
    if (this.match('Try')) {
      const body = this.action();
      let handler = null,
        finalizer = null;
      if (this.match('Catch')) {
        this.expect('(');
        const param = this.name();
        this.expect(')');
        handler = { param, body: this.action() };
      }
      if (this.match('Finally')) finalizer = this.action();
      if (!handler && !finalizer)
        this.error('Try requires Catch or Finally', token);
      return this.node('TryStatement', token, { body, handler, finalizer });
    }
    if (this.is('Break') || this.is('Continue')) {
      const kind = this.take().value;
      this.end(action);
      return this.node(`${kind}Statement`, token);
    }
    if (this.is('Return') || this.is('Throw')) {
      const kind = this.take().value,
        argument = this.singleArgument();
      this.end(action);
      return this.node(`${kind}Statement`, token, { argument });
    }
    if (
      this.is('JS') &&
      this.tokens[this.index + 1]?.value === '.' &&
      this.tokens[this.index + 2]?.value === 'Run_JS'
    ) {
      this.take();
      this.take();
      this.take();
      if (this.current().type !== 'JS_BLOCK')
        this.error('Expected a raw JavaScript block');
      const code = this.take().value;
      this.match(':');
      return this.node('JavaScriptBlock', token, { code });
    }
    const expression = this.expression(1, !action);
    if (this.is('>') && expression.type === 'CallExpression') {
      return this.node('ActionStatement', token, {
        expression,
        body: this.action(),
      });
    }
    this.end(action);
    return this.node('ExpressionStatement', token, { expression });
  }
  singleArgument() {
    const args = this.args();
    if (args.length !== 1) this.error('Expected exactly one argument');
    return args[0];
  }
  expression(min = 1, angles = true) {
    const token = this.take();
    let left;
    if (
      [
        'INTEGER',
        'FLOAT',
        'STRING',
        'BOOLEAN',
        'NULL',
        'UNIT',
        'PERCENT',
      ].includes(token.type)
    ) {
      left = this.node('Literal', token, {
        value: token.value,
        literalType: token.type,
      });
    } else if (token.value === 'Map' && this.is('(')) {
      this.take();
      const entries = [];
      if (!this.is(')'))
        do {
          const key = this.expression(2);
          this.expect('=');
          entries.push({ key, value: this.expression(2) });
        } while (this.match(';'));
      this.expect(')');
      left = this.node('MapExpression', token, { entries });
    } else if (
      token.type === 'IDENT' ||
      ['Bind', 'Set-Var'].includes(token.value)
    ) {
      left = this.node('Identifier', token, { name: token.value });
    } else if (token.type === 'PROP_SET') {
      left = this.node('PropertyReference', token, { name: token.value });
    } else if (['-', '+', 'Not', 'Await'].includes(token.value)) {
      left = this.node(
        token.value === 'Await' ? 'AwaitExpression' : 'UnaryExpression',
        token,
        { operator: token.value, argument: this.expression(8, angles) },
      );
    } else if (token.value === '(') {
      left = this.expression();
      this.expect(')');
    } else if (token.value === '[') {
      const elements = [];
      if (!this.is(']'))
        do {
          elements.push(this.expression(2));
        } while (this.match(';'));
      this.expect(']');
      left = this.node('ArrayExpression', token, { elements });
    } else this.error('Expected an expression', token);
    for (;;) {
      if (this.is('(')) {
        left = this.node('CallExpression', token, {
          callee: left,
          arguments: this.args(),
        });
        continue;
      }
      if (this.match('.')) {
        const property = this.name();
        left = this.node('MemberExpression', token, {
          object: left,
          property,
          computed: false,
        });
        continue;
      }
      if (this.match('[')) {
        const property = this.expression();
        this.expect(']');
        left = this.node('MemberExpression', token, {
          object: left,
          property,
          computed: true,
        });
        continue;
      }
      if (this.is('++') || this.is('--')) {
        if (!assignable(left)) this.error('Invalid update target', token);
        left = this.node('UpdateExpression', token, {
          operator: this.take().value,
          argument: left,
        });
        continue;
      }
      const op = this.current().value,
        precedence = PRECEDENCE[op];
      if (
        !precedence ||
        precedence < min ||
        (!angles && (op === '<' || op === '>'))
      )
        break;
      // A call followed by '>' introduces a timed action, not a comparison.
      if (
        op === '>' &&
        left.type === 'CallExpression' &&
        ((left.callee.type === 'MemberExpression' &&
          left.callee.object.name === 'Time') ||
          (left.callee.type === 'Identifier' &&
            left.callee.name.startsWith('On-')))
      )
        break;
      this.take();
      const right = this.expression(
        precedence + (precedence === 1 || op === '**' ? 0 : 1),
        angles,
      );
      if (precedence === 1 && !assignable(left))
        this.error('Invalid assignment target', token);
      left = this.node(
        precedence === 1 ? 'AssignmentExpression' : 'BinaryExpression',
        token,
        { operator: op, left, right },
      );
    }
    return left;
  }
}

function parse(input, options) {
  return new Parser(input, options).parse();
}
module.exports = { parse, Parser };
