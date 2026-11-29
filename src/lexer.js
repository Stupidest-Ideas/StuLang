'use strict';

const acorn = require('acorn');
const KEYWORDS = new Set(
  'View Object Imp Var Con Set Set-Var Bind Func Return If Elif Else For ForEach While Repeat Break Continue Try Catch Finally Throw Async Await Not Or'.split(
    ' ',
  ),
);
const operators = {
  '**': 'POWER',
  '++': 'INCREMENT',
  '--': 'DECREMENT',
  '+=': 'PLUS_EQUALS',
  '-=': 'MINUS_EQUALS',
  '*=': 'MULTIPLY_EQUALS',
  '/=': 'DIVIDE_EQUALS',
  '==': 'COMPARE_EQUAL',
  '!=': 'COMPARE_NOT_EQUAL',
  '>=': 'GREATER_EQUAL',
  '<=': 'LESS_EQUAL',
  '&&': 'AND',
  '||': 'OR',
  ';': 'CHAIN',
  ',': 'COMMA',
  ':': 'FULL_STOP',
  '(': 'LPAREN',
  ')': 'RPAREN',
  '[': 'LBRACKET',
  ']': 'RBRACKET',
  '.': 'DOT',
  '=': 'EQUALS',
  '+': 'PLUS',
  '-': 'MINUS',
  '*': 'MULTIPLY',
  '/': 'DIVIDE',
  '%': 'MODULO',
  '>': 'ACTION_START',
  '<': 'ACTION_END',
};

function tokenize(source, options = {}) {
  if (typeof source !== 'string')
    throw new TypeError('Source must be a string');
  const tokens = [];
  let pos = 0,
    line = 1,
    column = 1;
  const advance = () => {
    const ch = source[pos++];
    if (ch === '\n') {
      line++;
      column = 1;
    } else column++;
    return ch;
  };
  const consume = (end) => {
    while (pos < end) advance();
  };
  const fail = (message, at = { line, column }) => {
    throw new SyntaxError(
      `${options.filename || '<source>'}:${at.line}:${at.column}: ${message}`,
    );
  };
  while (pos < source.length) {
    const ch = source[pos];
    if (/\s/.test(ch)) {
      advance();
      continue;
    }
    const start = pos,
      loc = { line, column };
    const emit = (type, value) =>
      tokens.push({ type, value, ...loc, start, end: pos });
    if (ch === '#') {
      if (source[pos + 1] === '*') {
        const end = source.indexOf('*#', pos + 2);
        if (end < 0) fail('Unterminated multiline comment', loc);
        consume(end + 2);
      } else {
        while (pos < source.length && source[pos] !== '\n') advance();
      }
      continue;
    }
    if (ch === '{') {
      const recent = tokens.slice(-3);
      if (
        recent[0]?.value !== 'JS' ||
        recent[1]?.type !== 'DOT' ||
        recent[2]?.value !== 'Run_JS'
      )
        fail('Raw code is only allowed after JS.Run_JS', loc);
      try {
        const scanner = acorn.tokenizer(source.slice(pos), {
          ecmaVersion: 'latest',
        });
        let depth = 0,
          end;
        for (;;) {
          const token = scanner.getToken(),
            label = token.type.label;
          if (label === 'eof') fail('Unterminated JavaScript block', loc);
          if (label === '{' || label === '${') depth++;
          if (label === '}' && --depth === 0) {
            end = start + token.end;
            break;
          }
        }
        consume(end);
        emit('JS_BLOCK', source.slice(start + 1, end - 1));
      } catch (error) {
        fail(`Invalid JavaScript block: ${error.message}`, loc);
      }
      continue;
    }
    if (ch === '"' || ch === '\u201c' || ch === "'") {
      const close = ch === '\u201c' ? '\u201d' : ch;
      advance();
      let value = '';
      while (pos < source.length && source[pos] !== close) {
        let char = advance();
        if (char === '\\') {
          if (pos >= source.length) fail('Unterminated escape sequence', loc);
          char = advance();
          const escapes = {
            n: '\n',
            r: '\r',
            t: '\t',
            b: '\b',
            f: '\f',
            v: '\v',
            0: '\0',
          };
          if (char === 'u' || char === 'x') {
            const length = char === 'u' ? 4 : 2,
              hex = source.slice(pos, pos + length);
            if (!new RegExp(`^[0-9a-fA-F]{${length}}$`).test(hex))
              fail('Invalid hexadecimal escape');
            consume(pos + length);
            char = String.fromCharCode(parseInt(hex, 16));
          } else char = escapes[char] ?? char;
        }
        value += char;
      }
      if (pos === source.length) fail('Unterminated string', loc);
      advance();
      emit('STRING', value);
      continue;
    }
    if ((ch === '!' && source[pos + 1] !== '=') || ch === '?') {
      advance();
      const name = source
        .slice(pos)
        .match(/^[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/)?.[0];
      if (!name) fail(`Expected a name after ${ch}`, loc);
      consume(pos + name.length);
      emit(
        ch === '!' ? 'PROP_SET' : name === 'Custom_if' ? 'CUSTOM_IF' : 'EVENT',
        name,
      );
      continue;
    }
    const number = source
      .slice(pos)
      .match(/^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/);
    if (number) {
      consume(pos + number[0].length);
      const unit = source.slice(pos).match(/^(?:rem|deg|px|em|vh|vw|ms|s)\b/);
      if (unit) {
        consume(pos + unit[0].length);
        emit('UNIT', number[0] + unit[0]);
      } else if (
        source[pos] === '%' &&
        !/^[\s]*[\w.(]/.test(source.slice(pos + 1))
      ) {
        advance();
        emit('PERCENT', number[0] + '%');
      } else
        emit(/[.eE]/.test(number[0]) ? 'FLOAT' : 'INTEGER', Number(number[0]));
      continue;
    }
    const ident = source
      .slice(pos)
      .match(/^[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/)?.[0];
    if (ident) {
      consume(pos + ident.length);
      let type = KEYWORDS.has(ident) ? 'KEYWORD' : 'IDENT',
        value = ident;
      if (ident === 'True' || ident === 'False') {
        type = 'BOOLEAN';
        value = ident === 'True';
      }
      if (ident === 'Null') {
        type = 'NULL';
        value = null;
      }
      if (ident === 'Or' || ident === 'Not') type = ident.toUpperCase();
      emit(type, value);
      continue;
    }
    // Keep expression ')' and statement ':' separate; the parser resolves block endings.
    const op = operators[source.slice(pos, pos + 2)]
      ? source.slice(pos, pos + 2)
      : ch;
    if (operators[op]) {
      consume(pos + op.length);
      emit(operators[op], op);
      continue;
    }
    fail(`Unexpected character ${JSON.stringify(ch)}`, loc);
  }
  tokens.push({ type: 'EOF', value: null, line, column, start: pos, end: pos });
  return tokens;
}

module.exports = { tokenize, KEYWORDS };
