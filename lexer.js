function tokenize(source) {
  const tokens = [];
  let pos = 0;
  let line = 1;

  // Helper functions to inspect characters without regex
  const peek = (offset = 0) => source[pos + offset] || '';
  const advance = () => {
    const char = source[pos++];
    if (char === '\n') line++;
    return char;
  };

  const isWhitespace = (ch) =>
    ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
  const isDigit = (ch) => ch >= '0' && ch <= '9';
  const isAlpha = (ch) =>
    (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
  const isIdentChar = (ch) => isAlpha(ch) || isDigit(ch) || ch === '-';

  const KEYWORDS = new Set(['View', 'Object', 'Set-Var', 'Set']);

  while (pos < source.length) {
    const ch = peek();

    // 1. Skip Whitespace
    if (isWhitespace(ch)) {
      advance();
      continue;
    }

    // 2. Skip Comments (# single-line and #* multi-line *#)
    if (ch === '#') {
      if (peek(1) === '*') {
        advance(); // consume '#'
        advance(); // consume '*'
        while (pos < source.length && !(peek() === '*' && peek(1) === '#')) {
          advance();
        }
        advance(); // consume '*'
        advance(); // consume '#'
      } else {
        while (pos < source.length && peek() !== '\n') {
          advance();
        }
      }
      continue;
    }

    // 3. Compound Block Closers: ):: and ):
    if (ch === ')' && peek(1) === ':') {
      advance(); // consume ')'
      advance(); // consume ':'
      if (peek() === ':') {
        advance(); // consume second ':'
        tokens.push({ type: 'ROOT_END', value: ')::', line });
      } else {
        tokens.push({ type: 'BLOCK_END', value: '):', line });
      }
      continue;
    }

    // 4. Block Opener : ( vs Standalone Full Stop :
    if (ch === ':') {
      advance(); // consume ':'
      // Look ahead past spaces/tabs to see if '(' follows
      let lookahead = 0;
      while (peek(lookahead) === ' ' || peek(lookahead) === '\t') {
        lookahead++;
      }
      if (peek(lookahead) === '(') {
        while (lookahead >= 0) {
          advance();
          lookahead--;
        }
        tokens.push({ type: 'BLOCK_START', value: ':(', line });
      } else {
        tokens.push({ type: 'FULL_STOP', value: ':', line });
      }
      continue;
    }

    // 5. Strings (Supports both straight "" and smart “” quotes)
    if (ch === '"' || ch === '“') {
      advance(); // consume opening quote
      let value = '';
      while (pos < source.length && peek() !== '"' && peek() !== '”') {
        value += advance();
      }
      if (pos >= source.length) {
        throw new SyntaxError(`Line ${line}: Unterminated string literal.`);
      }
      advance(); // consume closing quote
      tokens.push({ type: 'STRING', value, line });
      continue;
    }

    // 6. Prefixed Properties (!Text)
    if (ch === '!') {
      advance(); // consume '!'
      let name = '';
      while (isIdentChar(peek())) {
        name += advance();
      }
      tokens.push({ type: 'PROP_SET', value: '!' + name, line });
      continue;
    }

    // 7. Events & Custom_if (?Clicked, ?Custom_if(...))
    if (ch === '?') {
      advance(); // consume '?'
      let name = '';
      while (isIdentChar(peek())) {
        name += advance();
      }

      // Special depth-counting capture for ?Custom_if(...)
      if (name === 'Custom_if') {
        while (isWhitespace(peek())) advance();
        if (peek() !== '(') {
          throw new SyntaxError(`Line ${line}: Expected '(' after ?Custom_if`);
        }
        advance(); // consume outer '('

        let depth = 1;
        let condition = '';
        while (pos < source.length && depth > 0) {
          const innerChar = advance();
          if (innerChar === '(') depth++;
          else if (innerChar === ')') depth--;

          if (depth > 0) condition += innerChar;
        }

        if (depth !== 0) {
          throw new SyntaxError(
            `Line ${line}: Unclosed parenthesis in ?Custom_if`,
          );
        }
        tokens.push({ type: 'CUSTOM_IF', value: condition.trim(), line });
      } else {
        tokens.push({ type: 'EVENT', value: '?' + name, line });
      }
      continue;
    }

    // 8. Numbers & Percentages (70%, 100)
    if (isDigit(ch)) {
      let num = '';
      while (isDigit(peek())) {
        num += advance();
      }
      if (peek() === '%') {
        advance(); // consume '%'
        tokens.push({ type: 'PERCENT', value: num + '%', line });
      } else {
        tokens.push({ type: 'NUMBER', value: num, line });
      }
      continue;
    }

    // 9. Keywords & Hyphenated Identifiers
    if (isAlpha(ch)) {
      let word = '';
      while (isIdentChar(peek())) {
        word += advance();
      }
      const type = KEYWORDS.has(word) ? 'KEYWORD' : 'IDENT';
      tokens.push({ type, value: word, line });
      continue;
    }

    // 10. Single-Character Punctuation
    const singleTokens = {
      ';': 'CHAIN',
      '(': 'LPAREN',
      ')': 'RPAREN',
      '=': 'EQUALS',
      '>': 'ACTION_START',
      '<': 'ACTION_END',
    };

    if (singleTokens[ch]) {
      tokens.push({ type: singleTokens[ch], value: advance(), line });
      continue;
    }

    // Unknown character fallback
    throw new SyntaxError(`Line ${line}: Unexpected character '${ch}'`);
  }

  return tokens;
}

const sampleCode = `
View; FSA; Name_1: (
	Object; Text-Box; MS(70%); Bar; Color(Black); Name_2: (
		!Text = “hi this is my website”:
		?Clicked >!Text = “you clicked me”<
	):
	Object; Editable-Text-Box; ML(20%); Color(Blue); Default; Name_3: (
		!Text = “Type here”:
		Set text = User-Text;
		?Clicked >Set-Var(name_of_var; Name_3; User-Text)<
	):
	Object; SideBar; Right(10%); Color(grey); Default; Name_4: (
		!Text = “You Typed **name_of_var**”:
		# single line comment
		#* multi
		   line comment *#
		?Custom_if((name_of_var == "hello") && (10 > 5)) > !Text = “Nested parens work!” <
	):
)::
`;

console.log(tokenize(sampleCode));
