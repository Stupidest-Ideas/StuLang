'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parse } = require('../src/parser');
const { createPreview } = require('../src/preview');
const { properties } = require('../src/presets');
const { commands } = require('../src/object-runtime');

const propertyExamples = {
  Alignment: 'Center',
  'Text-Align': 'Center',
  'Vertical-Align': 'Middle',
  'Line-Height': '1.5',
  'Letter-Spacing': '2px',
  'Word-Spacing': '4px',
  'Text-Indent': '10px',
  'Text-Overflow': 'Ellipsis',
  'Text-Wrap': 'True',
  'Text-Shadow': '"0px 2px 4px black"',
  'Font-Style': 'Italic',
  'Min-Width': '100px',
  'Max-Width': '500px',
  'Min-Height': '50px',
  'Max-Height': '300px',
  'Aspect-Ratio': '"16/9"',
  'Z-Index': '10',
  'Border-Color': 'Red',
  'Border-Width': '2px',
  'Border-Style': 'Dashed',
  'Padding-Top': '10px',
  'Padding-Bottom': '10px',
  'Padding-Left': '10px',
  'Padding-Right': '10px',
  'Margin-Top': '10px',
  'Margin-Bottom': '10px',
  'Margin-Left': '10px',
  'Margin-Right': '10px',
  'Flex-Direction': 'Row',
  'Flex-Wrap': 'Wrap',
  'Justify-Content': 'Center',
  'Align-Items': 'Center',
  'Align-Self': 'Start',
  'Flex-Grow': '1',
  'Flex-Shrink': '0',
  'Grid-Columns': '3',
  'Grid-Rows': '3',
  'Column-Gap': '10px',
  'Row-Gap': '10px',
  'Pointer-Events': 'None',
  Visibility: 'Hidden',
};
const checks = [];
const check = (code, js) => {
  checks.push(code);
  if (js) checks.push(`JS.Run_JS { verify(${js}, ${JSON.stringify(code)}); }:`);
};
check(
  'Show(PlayButton):',
  `${JSON.stringify(Object.keys(propertyExamples))}.every((p,i)=>document.getElementById('Property'+i).style[${JSON.stringify(properties)}[p]] !== '')`,
);
for (const [property, value] of Object.entries(propertyExamples)) {
  check(
    `${property}(PlayButton; ${value}):`,
    `button.style[${JSON.stringify(properties[property])}] !== ''`,
  );
}
check('Text(PlayButton; "Start Game"):', 'button.textContent === "Start Game"');
for (const [name, value, css] of [
  ['Color', 'Red', 'red'],
  ['Background', 'Blue', 'blue'],
  ['Width', '200px', '200px'],
  ['Height', '100px', '100px'],
  ['Radius', '15px', '15px'],
  ['Opacity', '0.5', '0.5'],
  ['Font-Size', '24px', '24px'],
  ['Text-Align', 'Center', 'center'],
  ['Z-Index', '10', '10'],
])
  check(
    `${name}(PlayButton; ${value}):`,
    `button.style[${JSON.stringify(properties[name])}] === ${JSON.stringify(css)}`,
  );
for (const [name, expected] of [
  ['Text', '"Start Game"'],
  ['Width', '"200px"'],
  ['Height', '"100px"'],
  ['Color', '"red"'],
  ['Type', '"Button"'],
])
  check(
    `Var result${name} = ${name}(PlayButton):`,
    `result${name} === ${expected}`,
  );
check(
  'Var x = X(PlayButton): Var y = Y(PlayButton):',
  'Number.isFinite(x) && Number.isFinite(y)',
);
check(
  'Var inputText = User-Text(Input): Var checked = Checked(CheckBox1):',
  'inputText === "initial" && checked === false',
);
check(
  'Visibility(PlayButton; Visible): Show(PlayButton): Var visible = Is-Visible(PlayButton):',
  'visible',
);
check('Hide(PlayButton):', 'button.hidden');
check('Toggle(PlayButton):', '!button.hidden');
check('Disable(PlayButton):', 'button.disabled');
check('Enable(PlayButton):', '!button.disabled');
check(
  'Pointer-Events(PlayButton; Auto): Focus(PlayButton):',
  'document.activeElement === button',
);
check('Unfocus(PlayButton):', 'document.activeElement !== button');
check('Lock(Input):', 'input.readOnly && input.inert');
check('Unlock(Input):', '!input.readOnly && !input.inert');
check('Reset(PlayButton):', 'button.textContent === "Original"');
check(
  'Move(PlayButton; MS):',
  'button.style.left === "50%" && button.style.top === "50%"',
);
check('Move(PlayButton; 50%; 30%):', 'button.style.top === "30%"');
check(
  'Move-X(PlayButton; 100px): Move-Y(PlayButton; 50px):',
  'button.style.left === "100px" && button.style.top === "50px"',
);
check(
  'Offset(PlayButton; 10px; 20px):',
  'button.style.translate === "10px 20px"',
);
check('Center(PlayButton):', 'button.style.left === "50%"');
check(
  'Offset(PlayButton; 0px; 0px): Move-To(PlayButton; OtherObject):',
  'Math.abs(button.getBoundingClientRect().left-other.getBoundingClientRect().left)<1',
);
check(
  'Move-Above(PlayButton; OtherObject):',
  'Math.abs(button.getBoundingClientRect().bottom-other.getBoundingClientRect().top)<1',
);
check(
  'Move-Below(PlayButton; OtherObject):',
  'Math.abs(button.getBoundingClientRect().top-other.getBoundingClientRect().bottom)<1',
);
check(
  'JS.Run_JS { window.beforeSwap=button.getBoundingClientRect().top; }: Swap-Position(PlayButton; OtherObject):',
  'Math.abs(other.getBoundingClientRect().top-window.beforeSwap)<1',
);
check(
  'Clone(PlayButton; NewButton):',
  'document.getElementById("NewButton").textContent === button.textContent',
);
check(
  'Rename(NewButton; StartButton):',
  'document.getElementById("StartButton") !== null',
);
check(
  'Replace(StartButton; Replacement):',
  'document.getElementById("StartButton") === null',
);
check(
  'Move-Into(Replacement; Container1):',
  'document.getElementById("Replacement").parentElement.id === "Container1"',
);
check(
  'Add-Child(Container1; PlayButton):',
  'button.parentElement.id === "Container1"',
);
check(
  'Var count = Child-Count(Container1): Var child = Get-Child(Container1; 1):',
  'count === 2 && child === button',
);
check('Remove-Child(Container1; PlayButton):', 'button.parentElement === null');
check(
  'Add-Child(Home; PlayButton): Clear-Children(Container1):',
  'document.getElementById("Container1").children.length === 0',
);
check(
  'Clone(PlayButton; Disposable): Delete(Disposable):',
  'document.getElementById("Disposable") === null',
);
check(
  'Add-Style(PlayButton; Rounded):',
  'button.style.borderRadius === "16px"',
);
check(
  'Remove-Style(PlayButton; Rounded):',
  'button.style.borderRadius !== "16px"',
);
check(
  'Toggle-Style(PlayButton; Dark): Var styled = Has-Style(PlayButton; Dark):',
  'styled',
);
check('Clear-Styles(PlayButton):', 'button.dataset.presets === ""');
check(
  'Set-Styles(PlayButton; Primary; Pill; Bold):',
  'button.style.fontWeight === "700" && button.dataset.presets === "Primary Pill Bold"',
);
check(
  'Copy-Style(OtherObject; PlayButton):',
  'other.style.fontWeight === "700"',
);
check('Reset-Style(OtherObject):', 'other.style.fontWeight !== "700"');
check(
  'Add-Hover-Style(PlayButton; Glow): JS.Run_JS { button.dispatchEvent(new Event("mouseenter")); }:',
  'button.style.boxShadow !== ""',
);
check(
  'JS.Run_JS { button.dispatchEvent(new Event("mouseleave")); }: Add-Focus-Style(PlayButton; Outline): JS.Run_JS { button.dispatchEvent(new Event("focusin")); }:',
  'button.style.border !== ""',
);
check('JS.Run_JS { button.dispatchEvent(new Event("focusout")); }:');
for (const animation of ['Fade-In', 'Fade-Out', 'Bounce', 'Shake'])
  check(
    `Animate(PlayButton; ${animation}; 500ms):`,
    `button.style.animationName === ${JSON.stringify('stu-' + animation.toLowerCase())}`,
  );
check(
  'Rotate(PlayButton; 90deg): Scale(PlayButton; 1.5):',
  'button.style.rotate === "90deg" && button.style.scale === "1.5"',
);
check(
  'Pause-Animation(PlayButton):',
  'button.style.animationPlayState === "paused"',
);
check(
  'Resume-Animation(PlayButton):',
  'button.style.animationPlayState === "running"',
);
check('Stop-Animation(PlayButton):', 'button.style.animationName === "none"');
check(
  'Animate-To(PlayButton; XY(50%; 50%); 1s):',
  'button.getAnimations().length > 0 && button.style.top === "50%"',
);
check(
  'Pause-Animation(PlayButton):',
  'button.getAnimations()[0].playState === "paused"',
);
check(
  'Resume-Animation(PlayButton): Stop-Animation(PlayButton):',
  'button.getAnimations().length === 0',
);
for (const [name, event] of Object.entries({
  'On-Click': 'click',
  'On-Hover': 'mouseenter',
  'On-Unhover': 'mouseleave',
  'On-Double-Click': 'dblclick',
  'On-Change': 'change',
  'On-Animation-End': 'animationend',
}))
  check(
    `${name}(PlayButton) > eventCount = eventCount + 1: < JS.Run_JS { window.beforeEvent=eventCount;button.dispatchEvent(new Event(${JSON.stringify(event)})); }:`,
    `eventCount === window.beforeEvent + 1`,
  );
check(
  'On-Show(PlayButton) > showCount = showCount + 1: < On-Hide(PlayButton) > hideCount = hideCount + 1: < Hide(PlayButton): Show(PlayButton):',
  'showCount === 1 && hideCount === 1',
);
check(
  'On-Create(PlayButton) > created = True: < On-Resize(PlayButton) > resized = True: <',
);
check(
  'Bind(PlayButton; Text; score): Bind(PlayButton; Color; currentColor): Bind(PlayButton; Width; currentWidth): score = 42: currentColor = "green": currentWidth = "210px": Show(PlayButton):',
  'button.textContent === "42" && button.style.color === "green" && button.style.width === "210px"',
);
check(
  'Unbind(PlayButton; Text): score = 99: Show(PlayButton):',
  'button.textContent === "42"',
);
check(
  'Bind-Visibility(PlayButton; isVisible): isVisible = False: Enable(PlayButton):',
  'button.hidden',
);
check(
  'isVisible = True: Bind-Enabled(PlayButton; isReady): isReady = False: Show(PlayButton):',
  'button.disabled',
);
check(
  'Bind-Value(Input; username): Bind-Value(Slider1; volume): Bind-Checked(CheckBox1; enabled): Bind-Value(Progress1; progress): Show(PlayButton):',
  'input.value === "Ada" && document.getElementById("Slider1").value === "25" && document.getElementById("CheckBox1").checked && document.getElementById("Progress1").value === 60',
);
check(
  'JS.Run_JS { input.value="Grace";input.dispatchEvent(new Event("input"));const slider=document.getElementById("Slider1");slider.value="75";slider.dispatchEvent(new Event("change"));const checkbox=document.getElementById("CheckBox1");checkbox.checked=false;checkbox.dispatchEvent(new Event("change")); }:',
  'username === "Grace" && volume === 75 && enabled === false',
);
check(
  'Value(Input; "Fixed"): JS.Run_JS { input.value="No binding";input.dispatchEvent(new Event("input")); }:',
  'username === "Grace"',
);
check(
  'Var exists = Exists(PlayButton): Var found = Get-Object("PlayButton"): Var buttons = Get-All(Button): Var primary = Get-By-Style(Primary):',
  'exists && found === button && buttons.includes(button) && primary.includes(button)',
);
check(
  'Group(MenuButtons; PlayButton; OtherObject): Unbind(PlayButton; Visible): Hide(MenuButtons):',
  'button.hidden && other.hidden',
);
check(
  'Show(MenuButtons): Add-Style(MenuButtons; Rounded):',
  '!button.hidden && !other.hidden && other.style.borderRadius === "16px"',
);
check(
  'Move-To(PlayButton; OtherObject): Var overlaps = Overlaps(PlayButton; OtherObject): Var distance = Distance-To(PlayButton; OtherObject):',
  'overlaps && Number.isFinite(distance)',
);

const source = `
Var eventCount = 0: Var showCount = 0: Var hideCount = 0: Var created = False: Var resized = False:
Var score = 0: Var currentColor = "red": Var currentWidth = "100px": Var isVisible = True: Var isReady = True:
Var username = "Ada": Var volume = 25: Var enabled = True: Var progress = 60:
View; FSA; Home: (
  Object; Button; PlayButton: (!Text = "Original":):
  Object; Button; XY(100px; 100px); OtherObject: (!Text = "Other":):
  Object; Button; Replacement: ():
  Object; Container; Container1: ():
  Object; Editable-Text-Box; Input: (!Text = "initial":):
  Object; CheckBox; CheckBox1: (!Checked = False:):
  Object; Slider; Slider1: ():
  Object; Progress; Progress1: (!Max = 100:):
  Object; Container; Bar; AlignmentCheck: (!Text = "Centered": !Alignment = Center:):
  ${Object.entries(propertyExamples)
    .map(([p, v], i) => `Object; Text-Box; Property${i}: (!${p} = ${v}:):`)
    .join('\n')}
)::
JS.Run_JS {
  const button=document.getElementById('PlayButton'),other=document.getElementById('OtherObject'),input=document.getElementById('Input');
  window.objectTestResults=[];
  function verify(value,label){if(!value)throw new Error('FAIL: '+label);window.objectTestResults.push(label)}
}:
${checks.join('\n')}
JS.Run_JS {
  let resizeAttempts = 0;
  function finishTests(){
    // ResizeObserver is delivered on a rendering frame, not within a fixed 100ms.
    if(!resized && resizeAttempts++ < 60){setTimeout(finishTests,50);return}
    try{
      verify(created, 'On-Create fired');verify(resized, 'On-Resize fired');
      const aligned=document.getElementById('AlignmentCheck');
      verify(aligned.style.textAlign==='center' && aligned.style.justifyContent==='center','Alignment centers flex text');
      document.body.dataset.testStatus='passed';
    }catch(error){document.getElementById('error').textContent=error.message;document.body.dataset.testStatus='failed'}
  }
  setTimeout(finishTests,0);
}:
`;

test('all requested properties and object commands compile into a browser regression fixture', () => {
  for (const p of Object.keys(propertyExamples)) assert.ok(properties[p], p);
  for (const command of commands)
    assert.ok(checks.join('\n').includes(command + '('), command);
  const html = createPreview(parse(source));
  new vm.Script(html.match(/<script nonce="[^"]+">([\s\S]*)<\/script>/)[1]);
  fs.mkdirSync(path.join(__dirname, '../dist'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '../dist/object-api-test.html'), html);
});
test('object API rejects invalid argument counts and malformed event blocks', () => {
  for (const code of [
    'Show():',
    'Move(A):',
    'Text(A; "x"; "y"):',
    'Bind(A; Text):',
    'On-Click(A; B) > <',
  ])
    assert.throws(() => createPreview(parse(code)));
});
test('external events parse at top level and inside functions', () => {
  assert.equal(
    parse('On-Click(Button1) > Text(Button1; "ok"): <').body[0].type,
    'ActionStatement',
  );
  assert.doesNotThrow(() =>
    createPreview(
      parse('Func Wire(): ( On-Click(Button1) > Text(Button1; "ok"): < ):'),
    ),
  );
});
