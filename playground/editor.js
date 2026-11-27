'use strict';
(function () {
  const keywords =
    'Var Con Set Func Return View Object Imp Async Await If Elif Else Repeat While For ForEach Break Continue Try Catch Finally Throw Print True False Null Or Not'.split(
      ' ',
    );
  const types =
    'Int Flo Str Chr Bool Ary Map Auto FSA Text-Box Button Editable-Text-Box SideBar Container NavBar CheckBox Slider Switch Table Table-Row Table-Cell Table-Header Progress'.split(
      ' ',
    );
  const properties =
    'Text Placeholder Value Min Max Step Checked Title Duration Background Color Radius Padding Margin Gap Border Width Height Font-Family Font-Size Font-Weight Box-Shadow Opacity Display Alignment Overflow Cursor Transition Animation Transform Backdrop-Filter'
      .split(' ')
      .map((word) => '!' + word);
  const events = ['?Clicked', '?Hovered', '?Unhovered', '?Input', '?Changed'];
  const words = [
    ...new Set([
      ...keywords,
      ...types,
      ...properties,
      ...events,
      ...(Array.isArray(window.StuLang.vocabulary)
        ? window.StuLang.vocabulary
        : []),
      'Random.Choice',
      'JS.Run_JS',
      'User-Text',
      'User-Value',
      'User-Checked',
      'Set-Var',
      'Navigate',
      'Navigate.Back',
      'Navigate.Forward',
      'Navigate.Reload',
      'Navigate.NewTab',
      'Navigate.Replace',
      'XY',
      'Offset',
      'Cell',
      'Fill',
      'Fixed',
      'Sticky',
    ]),
  ];
  CodeMirror.defineMode('stulang', function (config) {
    const js = CodeMirror.getMode(config, 'javascript');
    return {
      startState: () => ({
        comment: false,
        quote: null,
        pendingJS: false,
        js: null,
        depth: 0,
      }),
      copyState: (state) => ({
        ...state,
        js: state.js && CodeMirror.copyState(js, state.js),
      }),
      token(stream, state) {
        if (state.js) {
          const style = js.token(stream, state.js);
          if (!style && stream.current() === '{') state.depth++;
          if (!style && stream.current() === '}' && --state.depth === 0)
            state.js = null;
          return style;
        }
        if (state.comment) {
          if (stream.skipTo('*#')) {
            stream.match('*#');
            state.comment = false;
          } else stream.skipToEnd();
          return 'comment';
        }
        if (state.quote) {
          while (!stream.eol()) {
            const ch = stream.next();
            if (ch === '\\') stream.next();
            else if (ch === state.quote) {
              state.quote = null;
              break;
            }
          }
          return 'string';
        }
        if (stream.eatSpace()) return null;
        if (stream.match('#*')) {
          state.comment = true;
          return 'comment';
        }
        if (stream.peek() === '#') {
          stream.skipToEnd();
          return 'comment';
        }
        if (stream.match(/["'“‘]/)) {
          state.quote =
            { '“': '”', '‘': '’' }[stream.current()] || stream.current();
          return 'string';
        }
        if (stream.match(/\d+(?:\.\d+)?(?:px|rem|em|vh|vw|ms|s|deg|%)?/))
          return 'number';
        if (stream.match(/[!?]?[A-Za-z_][\w.-]*/)) {
          const word = stream.current();
          if (word === 'JS.Run_JS') state.pendingJS = true;
          if (keywords.includes(word)) return 'keyword';
          if (types.includes(word)) return 'type';
          if (word[0] === '!') return 'property';
          if (word[0] === '?') return 'def';
          return words.includes(word) ? 'builtin' : 'variable';
        }
        if (stream.next() === '{' && state.pendingJS) {
          state.pendingJS = false;
          state.js = CodeMirror.startState(js);
          state.depth = 1;
        }
        return 'operator';
      },
    };
  });
  function hints(cm) {
    const cursor = cm.getCursor();
    const token = cm.getTokenAt(cursor);
    if (/comment|string/.test(token.type || '') || token.state.js) return null;
    const prefix = cm
      .getLine(cursor.line)
      .slice(0, cursor.ch)
      .match(/[!?]?[\w.-]*$/)[0];
    const identifiers = cm.getValue().match(/\b[A-Za-z_][\w-]*/g) || [];
    return {
      list: [...new Set([...words, ...identifiers])]
        .filter(
          (word) =>
            word !== prefix &&
            word.toLowerCase().startsWith(prefix.toLowerCase()),
        )
        .sort()
        .slice(0, 60),
      from: CodeMirror.Pos(cursor.line, cursor.ch - prefix.length),
      to: cursor,
    };
  }
  window.createStuEditor = function (source) {
    const cm = CodeMirror.fromTextArea(source, {
      mode: 'stulang',
      theme: 'stulang',
      lineNumbers: true,
      lineWrapping: true,
      indentUnit: 4,
      tabSize: 4,
      inputStyle: 'textarea',
      screenReaderLabel: 'StuLang code editor',
      hintOptions: { hint: hints, completeSingle: false },
    });
    cm.on('inputRead', (editor, change) => {
      if (change.origin === '+input' && /[\w!?]$/.test(change.text.join('')))
        editor.showHint();
    });
    const help = document.createElement('div');
    help.className = 'editor-help';
    help.textContent =
      'Ctrl+Space: suggestions · ↑↓: choose · Enter/Tab: accept · Esc: dismiss · Ctrl/Cmd+Enter: compile';
    cm.getWrapperElement().after(help);
    return cm;
  };
})();
