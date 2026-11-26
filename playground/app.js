'use strict';

const editorPane = document.getElementById('EditorPane');
const resultPane = document.getElementById('ResultPane');
const status = document.getElementById('Status');
const copy = document.getElementById('Copy');
const docs = document.createElement('a');
docs.href = 'docs.html';
docs.textContent = 'Documentation';
document.getElementById('Toolbar').append(docs);
const label = document.createElement('label');
label.htmlFor = 'source';
label.textContent = 'StuLang code';
const source = document.createElement('textarea');
source.id = 'source';
source.spellcheck = false;
source.setAttribute('autocapitalize', 'off');
source.setAttribute('autocomplete', 'off');
source.value = window.StuLang.example;
editorPane.append(label, source);

const tabs = document.createElement('div');
tabs.className = 'tabs';
const previewTab = document.createElement('button');
const htmlTab = document.createElement('button');
previewTab.textContent = 'Preview';
htmlTab.textContent = 'HTML';
const frame = document.createElement('iframe');
frame.title = 'Compiled StuLang preview';
frame.setAttribute('sandbox', 'allow-scripts');
const output = document.createElement('textarea');
output.readOnly = true;
output.spellcheck = false;
output.setAttribute('aria-label', 'Compiled HTML');
output.hidden = true;
tabs.append(previewTab, htmlTab);
resultPane.append(tabs, frame, output);
status.setAttribute('role', 'status');
status.setAttribute('aria-live', 'polite');
let compiled = '';

function showTab(html) {
  frame.hidden = html;
  output.hidden = !html;
  previewTab.setAttribute('aria-pressed', String(!html));
  htmlTab.setAttribute('aria-pressed', String(html));
}
previewTab.addEventListener('click', () => showTab(false));
htmlTab.addEventListener('click', () => showTab(true));
function compile() {
  try {
    compiled = window.StuLang.compile(source.value);
    output.value = compiled;
    frame.srcdoc = compiled;
    copy.disabled = false;
    status.textContent = 'Compiled. Preview and HTML are up to date.';
    status.dataset.error = 'false';
  } catch (error) {
    compiled = '';
    copy.disabled = true;
    status.textContent = error.message;
    status.dataset.error = 'true';
  }
}
document.getElementById('Compile').addEventListener('click', compile);
let liveCompileTimer;
source.addEventListener('input', () => {
  compiled = '';
  copy.disabled = true;
  status.dataset.error = 'false';
  status.textContent = 'Typing… preview updates automatically.';
  clearTimeout(liveCompileTimer);
  liveCompileTimer = setTimeout(compile, 350);
});
source.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    compile();
  }
  if (event.key === 'Tab') {
    event.preventDefault();
    source.setRangeText(
      '    ',
      source.selectionStart,
      source.selectionEnd,
      'end',
    );
    source.dispatchEvent(new Event('input'));
  }
});
copy.addEventListener('click', async () => {
  if (!compiled) return;
  try {
    await navigator.clipboard.writeText(compiled);
    status.textContent = 'HTML copied to clipboard.';
  } catch {
    showTab(true);
    output.focus();
    output.select();
    status.textContent = 'HTML selected. Press Ctrl+C (or Cmd+C) to copy.';
  }
});
showTab(false);
compile();
