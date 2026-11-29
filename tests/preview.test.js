'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parse } = require('../src/parser');
const { createPreview } = require('../src/preview');
const { presets, POSITIONS } = require('../src/presets');

function render(source, options = {}) {
  const html = createPreview(parse(source), options);
  const elements = [];
  class Element {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.dataset = {};
      this.style = {};
      this.attributes = {};
      this.listeners = {};
    }
    append(element) {
      this.children.push(element);
    }
    prepend(element) {
      this.children.unshift(element);
    }
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    }
    getAttribute(name) {
      return this.attributes[name] ?? null;
    }
    addEventListener(name, callback) {
      this.listeners[name] = callback;
    }
    click() {
      this.listeners.click?.();
    }
  }
  const app = new Element('main');
  const error = new Element('pre');
  const document = {
    createElement(tag) {
      const element = new Element(tag);
      elements.push(element);
      return element;
    },
    getElementById(id) {
      return id === 'app' ? app : error;
    },
  };
  const timers = [];
  const script = html.match(/<script nonce="[^"]+">([\s\S]*)<\/script>/)[1];
  vm.runInNewContext(script, {
    document,
    window: options.window || { addEventListener() {} },
    acquireVsCodeApi: options.acquireVsCodeApi,
    setTimeout(callback, delay) {
      timers.push({ callback, delay });
    },
  });
  assert.equal(error.textContent, undefined, error.textContent);
  return {
    html,
    elements,
    timers,
    error,
    get: (id) => elements.find((element) => element.id === id),
  };
}

test('arithmetic, comparison, logical, assignment and update operators execute', () => {
  const expressions = [
    ['2 + 3 * 4', '14'],
    ['(2 + 3) * 4', '20'],
    ['2 ** 3 ** 2', '512'],
    ['9 / 2', '4.5'],
    ['9 % 4', '1'],
    ['7 - 3', '4'],
    ['-2 ** 2', '-4'],
    ['2 == 2', 'true'],
    ['2 != 3', 'true'],
    ['2 < 3', 'true'],
    ['3 > 2', 'true'],
    ['2 <= 2', 'true'],
    ['2 >= 2', 'true'],
    ['True && False', 'false'],
    ['False || True', 'true'],
    ['False Or True', 'true'],
    ['Not True', 'false'],
  ];
  for (const [expression, expected] of expressions) {
    const { elements } = render(`Print(${expression}):`);
    assert.equal(
      elements.find((e) => e.tagName === 'pre').textContent,
      expected,
      expression,
    );
  }
  const { elements } = render(
    'Var a = 10: a += 2: a -= 3: a *= 4: a /= 6: a++: a--: Var b = 0: b = a = 8: Print(a; b):',
  );
  assert.equal(elements.find((e) => e.tagName === 'pre').textContent, '8 8');
});

test('default parameters, nested functions, recursion, maps and lexical scope execute', () => {
  const { elements } = render(`
    Func Add(a; b = 2): ( Return(a + b): ):
    Func Outer(value): ( Func Inner(): (Return(value + 1):): Return(Inner()): ):
    Func Factorial(n): (If(n <= 1) > Return(1): < Return(n * Factorial(n - 1)):):
    Var data = Map("answer" = 1): data.answer += 2: data["extra"] = 4:
    Var values = [1; 2]: values[0] = 5:
    Con fixed = 9: Set mutable = 1: mutable = 2:
    Print(Add(3); Outer(6); Factorial(5); data.answer; data.extra; values[0]; fixed; mutable):
  `);
  assert.equal(
    elements.find((e) => e.tagName === 'pre').textContent,
    '5 7 120 3 4 5 9 2',
  );
});

test('control flow, maps, operators and errors execute in compiled HTML', () => {
  const { elements } = render(`
    Imp(Random): Imp(Time):
    Var data = Map("total" = 0):
    Var items = [1; 2; 3]:
    ForEach(item; items) > data["total"] += item: <
    For(i; 3; 0; -1) > data.total += i: <
    Repeat(2) > data.total++: <
    While(data.total < 16) > data.total += 1: <
    Repeat(10) >
      If(data.total == 17) > Break: <
      data.total++: Continue:
    <
    If(Not True) > Print("wrong"): <
    Elif(False Or data.total == 17) > Print(data.total): <
    Else > Print("wrong"): <
    Try > Throw("caught"): < Catch(error) > Print(error): <
    Finally > Print(-2 + +3): <
    Print(100px; 90deg):
  `);
  assert.deepEqual(
    elements.filter((e) => e.tagName === 'pre').map((e) => e.textContent),
    ['17', 'caught', '1', '100px 90deg'],
  );
});

test('async functions and events await timers and refresh bindings', async () => {
  const { get, timers, error } = render(`Var value = "before":
    Async Func Load(): ( Await Time.Wait(250ms): Return("after"): ):
    View; FSA; Home: (
      Object; Button; Go: ( Async ?Clicked > value = Await Load(): < ):
      Object; Text-Box; Label: ( !Text = "**value**": ):
    )::`);
  const pending = get('Go').listeners.click();
  assert.equal(timers[0].delay, 250);
  timers[0].callback();
  await pending;
  assert.equal(get('Label').children[0].textContent, 'after');
  assert.equal(error.textContent, undefined);
});

test('timed actions and condition events run and update the page', async () => {
  const { get, timers, elements } = render(`Var ready = False:
    ?Custom_if(ready) > Print("ready"): <
    Time.Wait(1s) > ready = True: <
    View; FSA; Home: ( Object; Text-Box; Label: (!Text = "**ready**":): )::`);
  assert.equal(timers[0].delay, 1000);
  await timers[0].callback();
  assert.equal(get('Label').children[0].textContent, 'true');
  assert.equal(elements.filter((e) => e.textContent === 'ready').length, 1);
});

test('imports reject unknown browser modules', () => {
  assert.throws(
    () => createPreview(parse('Imp(Unknown):')),
    /Unknown browser module: Unknown/,
  );
});

test('navigation actions use browser history and map local pages to HTML', () => {
  const calls = [];
  const window = {
    addEventListener() {},
    history: {
      back: () => calls.push(['back']),
      forward: () => calls.push(['forward']),
    },
    location: {
      assign: (value) => calls.push(['assign', value]),
      replace: (value) => calls.push(['replace', value]),
      reload: () => calls.push(['reload']),
    },
    open: (...args) => calls.push(['open', ...args]),
  };
  const { get, error } = render(
    `View; FSA; Home: (
    Object; Button; Go: ( ?Clicked > Navigate("about.stu"): < ):
    Object; Button; Web: ( ?Clicked > Navigate("https://example.com"): < ):
    Object; Button; Back: ( ?Clicked > Navigate.Back(): < ):
    Object; Button; Forward: ( ?Clicked > Navigate.Forward(): < ):
    Object; Button; Reload: ( ?Clicked > Navigate.Reload(): < ):
    Object; Button; Tab: ( ?Clicked > Navigate.NewTab("pages/about.stu?x=1#top"): < ):
    Object; Button; Replace: ( ?Clicked > Navigate.Replace("home.stu"): < ):
    Object; Button; Invalid: ( ?Clicked > Navigate("javascript:alert(1)"): < ):
  )::`,
    { window },
  );
  for (const id of ['Go', 'Web', 'Back', 'Forward', 'Reload', 'Tab', 'Replace'])
    get(id).click();
  assert.deepEqual(calls, [
    ['assign', 'about.html'],
    ['assign', 'https://example.com'],
    ['back'],
    ['forward'],
    ['reload'],
    ['open', 'pages/about.html?x=1#top', '_blank', 'noopener'],
    ['replace', 'home.html'],
  ]);
  get('Invalid').click();
  assert.match(error.textContent, /only supports/);
  assert.throws(
    () => createPreview(parse('Navigate.Back("wrong"):')),
    /Preview does not support/,
  );
  assert.throws(
    () => createPreview(parse('Navigate.Unknown():')),
    /Preview does not support/,
  );
});

test('webview navigation sends actions to the extension', () => {
  const messages = [];
  const { get } = render(
    `View; FSA; Home: (
    Object; Button; Next: ( ?Clicked > Navigate("about.stu"): < ):
    Object; Button; Back: ( ?Clicked > Navigate.Back(): < ):
  )::`,
    {
      webview: true,
      acquireVsCodeApi: () => ({
        postMessage: (message) => messages.push(message),
      }),
    },
  );
  get('Next').click();
  get('Back').click();
  assert.deepEqual(JSON.parse(JSON.stringify(messages)), [
    { type: 'navigate', action: 'go', target: 'about.stu' },
    { type: 'navigate', action: 'Back' },
  ]);
});

test('interactive controls support smart quotes, editing, clicks and interpolation', () => {
  const source = `Var message = "":
    View; FSA; Home: (
      Object; Text-Box; Name_2: (!Text = "hi this is my website": ?Clicked > !Text = "you clicked me": <):
      Object; Editable-Text-Box; Name_3: (!Text = "Type here": Set text = User-Text: ?Clicked > Set-Var(message; Name_3; User-Text): <):
      Object; SideBar; Name_4: (!Text = "You Typed **message**":):
    )::`.replace(/"([^"]*)"/g, '“$1”');
  const { get } = render(source);
  const label = get('Name_2'),
    input = get('Name_3'),
    sidebar = get('Name_4');
  assert.equal(label.children[0].textContent, 'hi this is my website');
  assert.equal(input.value, 'Type here');
  assert.equal(sidebar.children[0].textContent, 'You Typed ');
  label.click();
  assert.equal(label.children[0].textContent, 'you clicked me');
  input.value = 'StuLang';
  input.listeners.input();
  input.click();
  assert.equal(input.value, 'StuLang');
  assert.equal(sidebar.children[0].textContent, 'You Typed StuLang');
});

test('presets stack in order below header modifiers and explicit properties', () => {
  const { get } = render(`View; FSA; Home: (
    Object; Button; Primary; Danger; Rounded; Color(Blue); Custom(Bg="orange"; Round=12px); Submit: (
      !Text = "Go":
      !Background = "purple":
    ):
  )::`);
  assert.equal(get('Submit').style.background, 'purple');
  assert.equal(get('Submit').style.color, 'Blue');
  assert.equal(get('Submit').style.borderRadius, '12px');
  assert.equal(get('Submit').style.padding, '12px 20px');
});

test('User-Text updates its bound variable while typing', () => {
  const { get } = render(`View; FSA; Home: (
    Object; Editable-Text-Box; Input: (
      !Text = "Initial":
      Set text = User-Text:
    ):
    Object; Text-Box; Output: ( !Text = "**text**": ):
  )::`);
  assert.equal(get('Output').children[0].textContent, 'Initial');
  get('Input').value = 'Changed';
  get('Input').listeners.input();
  assert.equal(get('Output').children[0].textContent, 'Changed');
});

test('hover and unhover events can replace an object text property', () => {
  const { get } = render(`View; FSA; Home: (
    Object; Text-Box; Label: (
      !Text = "Hover over me":
      ?Hovered > !Text = "You are hovering"<
      ?Unhovered > !Text = "Hover over me"<
    ):
  )::`);
  const label = get('Label');
  assert.equal(label.children[0].textContent, 'Hover over me');
  label.listeners.mouseenter();
  assert.equal(label.children[0].textContent, 'You are hovering');
  label.listeners.mouseleave();
  assert.equal(label.children[0].textContent, 'Hover over me');
});

test('all named position presets map to their 5 by 5 anchor points', () => {
  const objects = Object.keys(POSITIONS)
    .map((name) => `Object; Container; ${name}; ${name}Object: ( ):`)
    .join('\n');
  const { get } = render(`View; FSA; Home: (\n${objects}\n)::`);
  for (const [name, { x, y }] of Object.entries(POSITIONS)) {
    const element = get(`${name}Object`);
    assert.equal(element.style.position, 'absolute', name);
    assert.equal(element.style.left, `${x}%`, name);
    assert.equal(element.style.top, `${y}%`, name);
    assert.equal(element.style.transform, `translate(-${x}%, -${y}%)`, name);
  }
});

test('custom position controls support coordinates, offsets, cells and modes', () => {
  const { get } = render(`View; FSA; Home: (
    Object; Container; XY(30%; 60%); Percent: ( ):
    Object; Container; XY(100px; 200px); Pixels: ( ):
    Object; Container; TL; Offset(10px; 20px); Shifted: ( ):
    Object; Container; Cell(2; 3); GridCell: ( ):
    Object; Container; Fill; Filled: ( ):
    Object; Container; Auto; Automatic: ( ):
    Object; Container; Fixed; FixedObject: ( ):
    Object; Container; Sticky; StickyObject: ( ):
    Object; Container; Left(20%); LeftRegion: ( ):
    Object; Container; Top(10%); TopRegion: ( ):
    Object; Container; Bottom(15%); BottomRegion: ( ):
  )::`);
  assert.equal(get('Percent').style.left, '30%');
  assert.equal(get('Percent').style.top, '60%');
  assert.equal(get('Pixels').style.left, '100px');
  assert.equal(get('Pixels').style.top, '200px');
  assert.equal(get('Shifted').style.translate, '10px 20px');
  assert.equal(get('GridCell').style.gridRow, '2');
  assert.equal(get('GridCell').style.gridColumn, '3');
  assert.equal(get('Home').style.display, 'grid');
  assert.equal(get('Filled').style.width, '100%');
  assert.equal(get('Filled').style.gridRow, '1 / -1');
  assert.equal(get('Automatic').style.position, 'static');
  assert.equal(get('FixedObject').style.position, 'fixed');
  assert.equal(get('StickyObject').style.position, 'sticky');
  assert.equal(get('LeftRegion').style.width, '20%');
  assert.equal(get('TopRegion').style.width, '100%');
  assert.equal(get('TopRegion').style.height, '10%');
  assert.equal(get('BottomRegion').style.height, '15%');
  assert.throws(
    () =>
      createPreview(
        parse('View; FSA; V: ( Object; Container; Cell(6; 1); C: ( ): )::'),
      ),
    /Preview does not support CallExpression/,
  );
});

test('text bindings can refer to variables declared after a view', () => {
  const { get } = render(`View; FSA; Home: (
    Object; Text-Box; Label: ( !Text = "**message**": ):
  )::
  Var message = "Hello":`);
  assert.equal(get('Label').children[0].textContent, 'Hello');
});

test('JavaScript blocks share variables with clicked events', () => {
  const { get } = render(`Var result = "Flip a coin":
  View; FSA; CoinFlip: (
    Object; Text-Box; MS(60%); Default; Result: (
      !Text = "**result**":
    ):
    Object; Button; BMS(30%); Rounded; Flip: (
      !Text = "Flip":
      ?Clicked >
        result = Random.Choice(["Heads"; "Tails"])
      <
    ):
    Object; Button; TMS(30%); Rounded; Stats: (
      !Text = "Show Stats":
      ?Clicked >
        JS.Run_JS {
          const stats = [];
          stats.push(result);
        }
        !Text = "**stats**":
      <
    ):
  )::`);
  get('Flip').click();
  const result = get('Result').children[0].textContent;
  assert.ok(['Heads', 'Tails'].includes(result));
  get('Stats').click();
  assert.equal(get('Stats').children[0].textContent, result);
  get('Flip').click();
  assert.equal(get('Stats').children[0].textContent, result);
});

test('JavaScript changes StuLang variables and later blocks share JS bindings', () => {
  const { get } = render(`Var count = 1:
  View; FSA; Home: (
    Object; Button; Update: (
      ?Clicked >
        JS.Run_JS { count += 1; let value = count; }
        JS.Run_JS { value += 2; count = value; }
        !Text = "**count** / **value**":
      <
    ):
  )::`);
  get('Update').click();
  assert.equal(get('Update').children[0].textContent, '4 / 4');
  get('Update').click();
  assert.equal(get('Update').children[0].textContent, '7 / 7');
});

test('JavaScript declarations are scoped and event errors are displayed', () => {
  const { get, error } = render(`Var value = "outer":
  View; FSA; Home: (
    Object; Button; First: (
      ?Clicked >
        JS.Run_JS { let value = "inner"; }
        !Text = "**value**":
      <
    ):
    Object; Button; Second: (
      ?Clicked >
        !Text = "**value**":
      <
    ):
    Object; Button; Fail: (
      ?Clicked >
        JS.Run_JS { throw new Error("JavaScript failed"); }
      <
    ):
  )::`);
  get('First').click();
  get('Second').click();
  assert.equal(get('First').children[0].textContent, 'inner');
  assert.equal(get('Second').children[0].textContent, 'outer');
  get('Fail').click();
  assert.equal(error.textContent, 'JavaScript failed');
});

test('invalid JavaScript and closing script tags report errors', () => {
  assert.throws(
    () => createPreview(parse('JS.Run_JS { const value = ; }')),
    /Invalid JavaScript block at 1:1/,
  );
  assert.throws(
    () => createPreview(parse('JS.Run_JS { const value = "</script>"; }')),
    /cannot contain a closing script tag/,
  );
  assert.throws(
    () => createPreview(parse('JS.Run_JS { let value = 1; } Var value = 2:')),
    /JavaScript declaration 'value' conflicts/,
  );
});

test('StuLang function parameters can shadow JavaScript declarations', () => {
  const { get } = render(`JS.Run_JS { let value = "outer"; }
  Func identity(value): ( Return(value): ):
  View; FSA; Home: (
    Object; Button; Item: (
      ?Clicked > !Text = identity("inner"): <
    ):
  )::`);
  get('Item').click();
  assert.equal(get('Item').children[0].textContent, 'inner');
});

test('unknown and incompatible presets report useful errors', () => {
  assert.throws(
    () =>
      createPreview(
        parse('View; FSA; V: ( Object; Button; Primery; B: ( ): )::'),
      ),
    /Unknown preset: Primery.*Primary/,
  );
  assert.throws(
    () =>
      createPreview(
        parse('View; FSA; V: ( Object; Text-Box; PasswordInput; B: ( ): )::'),
      ),
    /PasswordInput.*Editable-Text-Box.*Text-Box/,
  );
});

test('behavioral presets preserve text, attributes, events and nested objects', () => {
  const { get, timers } = render(`View; FSA; Home: (
    Object; Editable-Text-Box; PasswordInput; Password: ( !Placeholder = "Secret": ):
    Object; Editable-Text-Box; NumberInput; Amount: ( ):
    Object; Editable-Text-Box; SearchInput; Search: ( ):
    Object; CheckBox; Toggle; Switch: ( !Checked = True: ):
    Object; Container; DropdownMenu; Menu: (
      !Text = "Options":
      Object; Text-Box; Child: ( !Text = "Child": ):
    ):
    Object; Progress; CircularProgress; Progress1: ( !Max = 200: !Value = 50: ):
    Object; Text-Box; Toast; Notice: ( !Text = "Done": !Duration = 1500: ):
  )::`);
  assert.equal(get('Password').attributes.type, 'password');
  assert.equal(get('Password').placeholder, 'Secret');
  assert.equal(get('Amount').attributes.type, 'number');
  assert.equal(get('Search').attributes.type, 'search');
  assert.equal(get('Switch').attributes.role, 'switch');
  assert.equal(get('Switch').checked, true);
  assert.equal(get('Menu').children[0].textContent, 'Options');
  assert.equal(get('Menu').children[1], get('Child'));
  assert.equal(get('Progress1').attributes['aria-valuenow'], '50');
  assert.match(get('Progress1').style.backgroundImage, /25%/);
  assert.equal(timers[0].delay, 1500);
  timers[0].callback();
  assert.equal(get('Notice').hidden, true);
});

test('every registered preset can be resolved for a compatible object', () => {
  for (const [name, preset] of Object.entries(presets)) {
    const type = preset.types?.[0] || 'Text-Box';
    assert.doesNotThrow(
      () => render(`View; FSA; V: ( Object; ${type}; ${name}; Item: ( ): )::`),
      name,
    );
  }
});

test('all presets respect universal size and color headers and reactive properties', () => {
  for (const [name, preset] of Object.entries(presets)) {
    for (const type of preset.types || ['Text-Box']) {
      const { get } = render(`Var size = "120px": Var ink = "red":
        View; FSA; V: (
          Object; ${type}; Width(240px); Height(80px); Color(Blue); ${name}; Header: ():
          Object; ${type}; ${name}; Item: (
            !Width = "**size**": !Height = "**size**": !Color = "**ink**":
          ):
          Object; Button; Change: (?Clicked > size = "64px": ink = "green": <):
        )::`);
      assert.equal(get('Header').style.width, '240px', name);
      assert.equal(get('Header').style.height, '80px', name);
      assert.equal(get('Header').style.color, 'Blue', name);
      assert.equal(get('Item').style.width, '120px', name);
      assert.equal(get('Item').style.color, 'red', name);
      get('Change').click();
      assert.equal(get('Item').style.width, '64px', name);
      assert.equal(get('Item').style.height, '64px', name);
      assert.equal(get('Item').style.color, 'green', name);
    }
  }
});

test('progress uses percentage defaults and circular progress updates with custom maxima', () => {
  const { get, html } = render(`Var amount = 50: Var maximum = 200:
    View; FSA; V: (
      Object; Progress; ProgressBar; Bar: (!Value = amount: !Color = Red:):
      Object; Progress; CircularProgress; Ring: (!Value = amount: !Max = maximum: !Color = Green:):
      Object; Button; Change: (?Clicked > amount = 300: maximum = 400: <):
    )::`);
  assert.equal(get('Bar').max, 100);
  assert.equal(get('Bar').value, 50);
  assert.match(get('Ring').style.backgroundImage, /currentColor 25%/);
  get('Change').click();
  assert.match(get('Ring').style.backgroundImage, /currentColor 75%/);
  assert.match(html, /border-top-color:currentColor/);
  assert.match(
    html,
    /progress::-webkit-progress-value\{background:currentColor/,
  );
});

test('calculator example reads both inputs and performs all four operations', () => {
  const { get, error } = render(
    fs.readFileSync(path.join(__dirname, '../examples/calculator.stu'), 'utf8'),
  );
  const calculate = (first, second, button, expected) => {
    get('First').value = first;
    get('Second').value = second;
    get(button).click();
    assert.equal(get('Result').children[0].textContent, 'Result: ' + expected);
    assert.equal(error.textContent, undefined);
  };
  calculate('10', '20', 'Add', '30');
  calculate('7.5', '2.5', 'Subtract', '5');
  calculate('-3', '4', 'Multiply', '-12');
  calculate('9', '2', 'Divide', '4.5');
  calculate('9', '0', 'Divide', 'Cannot divide by zero');
  calculate('', '2', 'Add', 'Enter two valid numbers');
  calculate('abc', '2', 'Add', 'Enter two valid numbers');
});
