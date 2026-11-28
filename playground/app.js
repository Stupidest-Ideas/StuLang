'use strict';

const editorPane = document.getElementById('EditorPane');
const resultPane = document.getElementById('ResultPane');
const status = document.getElementById('Status');
const copy = document.getElementById('Copy');
const download = document.getElementById('Download');
const docsPane = document.getElementById('DocumentationPane');
const docs = document.createElement('iframe');
docs.title = 'StuLang documentation';
docs.setAttribute('sandbox', 'allow-same-origin');
docs.srcdoc = window.StuLang.documentation;
docsPane.append(docs);
docs.addEventListener('load', () => {
  docs.contentDocument.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link?.getAttribute('href') === 'index.html') {
      event.preventDefault();
      location.hash = 'playground';
    } else if (link?.getAttribute('href') === 'docs.html') {
      event.preventDefault();
      docs.contentWindow.scrollTo(0, 0);
    }
  });
});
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
const editor = window.createStuEditor(source);
const files = new Map([['main.stu', editor.getDoc()]]);
let activeFile = 'main.stu';
try {
  const saved = JSON.parse(localStorage.getItem('stulang-files'));
  if (
    Array.isArray(saved) &&
    saved.length &&
    saved.every(
      (entry) =>
        Array.isArray(entry) &&
        typeof entry[0] === 'string' &&
        entry[0].endsWith('.stu') &&
        typeof entry[1] === 'string',
    )
  ) {
    files.clear();
    for (const [name, text] of saved)
      files.set(name, new CodeMirror.Doc(text, 'stulang'));
    activeFile = files.keys().next().value;
    editor.swapDoc(files.get(activeFile));
  }
} catch {
  /* Storage may be unavailable for local files. */
}
function saveFiles() {
  try {
    localStorage.setItem(
      'stulang-files',
      JSON.stringify([...files].map(([name, doc]) => [name, doc.getValue()])),
    );
  } catch {
    /* Source downloads remain available when browser storage is unavailable. */
  }
}
window.addEventListener('pagehide', saveFiles);
const fileBar = document.createElement('div');
fileBar.className = 'file-bar';
const fileSelect = document.createElement('select');
fileSelect.setAttribute('aria-label', 'Source file');
fileBar.append(fileSelect);
label.before(fileBar);
function renderFiles() {
  fileSelect.replaceChildren(
    ...[...files.keys()].map((name) => new Option(name, name)),
  );
  fileSelect.value = activeFile;
}
function selectFile(name) {
  if (!files.has(name)) throw new Error('File not found: ' + name);
  activeFile = name;
  editor.swapDoc(files.get(name));
  renderFiles();
  compile();
  editor.focus();
}
function fileAction(text, action) {
  const button = document.createElement('button');
  button.textContent = text;
  button.addEventListener('click', action);
  fileBar.append(button);
}
function askName(initial) {
  const name = prompt(
    'File name (for example pages/about.stu)',
    initial,
  )?.trim();
  if (!name) return;
  if (!/^[\w-]+(?:\/[\w-]+)*\.stu$/.test(name) || files.has(name)) {
    alert(
      'Use a unique .stu file name with letters, numbers, dashes, or folders.',
    );
    return;
  }
  return name;
}
fileSelect.addEventListener('change', () => selectFile(fileSelect.value));
fileAction('New file', () => {
  const name = askName('page.stu');
  if (!name) return;
  files.set(name, new CodeMirror.Doc('View; FSA; Page: ()::', 'stulang'));
  selectFile(name);
});
fileAction('Rename', () => {
  const name = askName(activeFile);
  if (!name) return;
  const doc = files.get(activeFile);
  files.delete(activeFile);
  files.set(name, doc);
  selectFile(name);
});
fileAction('Delete', () => {
  if (files.size === 1 || !confirm('Delete ' + activeFile + '?')) return;
  files.delete(activeFile);
  selectFile(files.keys().next().value);
});
const importFiles = document.createElement('input');
importFiles.type = 'file';
importFiles.accept = '.stu';
importFiles.multiple = true;
importFiles.hidden = true;
fileBar.append(importFiles);
fileAction('Open files', () => importFiles.click());
importFiles.addEventListener('change', async () => {
  for (const file of importFiles.files) {
    if (!file.name.endsWith('.stu')) continue;
    if (files.has(file.name) && !confirm('Replace ' + file.name + '?'))
      continue;
    files.set(file.name, new CodeMirror.Doc(await file.text(), 'stulang'));
    activeFile = file.name;
  }
  selectFile(activeFile);
  importFiles.value = '';
});
fileAction('Save source', () => {
  const url = URL.createObjectURL(
    new Blob([editor.getValue()], { type: 'text/plain' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = activeFile.split('/').pop();
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
renderFiles();
label.addEventListener('click', () => editor.focus());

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
  saveFiles();
  try {
    clearTimeout(liveCompileTimer);
    compiled = window.StuLang.compile(editor.getValue(), {
      filename: activeFile,
    });
    output.value = compiled;
    frame.srcdoc = window.StuLang.compile(editor.getValue(), {
      filename: activeFile,
      playground: true,
    });
    copy.disabled = false;
    download.disabled = false;
    status.textContent = 'Compiled. Preview and HTML are up to date.';
    status.dataset.error = 'false';
  } catch (error) {
    compiled = '';
    copy.disabled = true;
    download.disabled = true;
    output.value = '';
    frame.srcdoc = '';
    status.textContent = error.message;
    status.dataset.error = 'true';
  }
}
document.getElementById('Compile').addEventListener('click', compile);
let liveCompileTimer;
const pageHistory = [];
let historyIndex = -1;
window.addEventListener('message', (event) => {
  if (
    event.source !== frame.contentWindow ||
    event.data?.type !== 'stu-navigate'
  )
    return;
  const { action, target } = event.data;
  try {
    if (action === 'Reload') return compile();
    if (action === 'Back' || action === 'Forward') {
      const next = historyIndex + (action === 'Back' ? -1 : 1);
      if (next >= 0 && next < pageHistory.length) {
        selectFile(pageHistory[next]);
        historyIndex = next;
      }
      return;
    }
    if (typeof target !== 'string') return;
    if (/^https?:\/\//i.test(target)) {
      window.open(target, '_blank', 'noopener,noreferrer');
      return;
    }
    const resolved = new URL(target, 'https://project.local/' + activeFile);
    const name = decodeURIComponent(resolved.pathname.slice(1));
    if (!files.has(name)) throw new Error('File not found: ' + name);
    if (pageHistory[historyIndex] !== activeFile) {
      pageHistory.splice(++historyIndex);
      pageHistory.push(activeFile);
    }
    if (action === 'Replace') pageHistory[historyIndex] = name;
    else {
      pageHistory.splice(++historyIndex);
      pageHistory.push(name);
    }
    selectFile(name);
  } catch (error) {
    status.textContent = error.message;
    status.dataset.error = 'true';
  }
});
editor.on('change', () => {
  compiled = '';
  copy.disabled = true;
  download.disabled = true;
  status.dataset.error = 'false';
  status.textContent = 'Typing… preview updates automatically.';
  clearTimeout(liveCompileTimer);
  liveCompileTimer = setTimeout(compile, 350);
});
editor.setOption('extraKeys', {
  'Ctrl-Enter': compile,
  'Cmd-Enter': compile,
  'Ctrl-Space': 'autocomplete',
  'Cmd-Space': 'autocomplete',
  Tab: (cm) =>
    cm.somethingSelected()
      ? cm.indentSelection('add')
      : cm.replaceSelection('    '),
  'Shift-Tab': (cm) => cm.indentSelection('subtract'),
  Esc: (cm) => cm.getInputField().blur(),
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
download.addEventListener('click', () => {
  if (!compiled) return;
  const url = URL.createObjectURL(new Blob([compiled], { type: 'text/html' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'stulang-program.html';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
function showPage() {
  const reading = location.hash === '#documentation';
  docsPane.hidden = !reading;
  document.getElementById('Workspace').hidden = reading;
  status.hidden = reading;
  for (const id of ['Compile', 'Copy', 'Download'])
    document.getElementById(id).hidden = reading;
  document
    .getElementById('ShowDocs')
    .setAttribute('aria-pressed', String(reading));
  document
    .getElementById('ShowPlayground')
    .setAttribute('aria-pressed', String(!reading));
  if (!reading) editor.refresh();
}
document.getElementById('ShowDocs').addEventListener('click', () => {
  location.hash = 'documentation';
});
document.getElementById('ShowPlayground').addEventListener('click', () => {
  location.hash = 'playground';
});
const workspace = document.getElementById('Workspace');
const divider = document.createElement('div');
divider.className = 'pane-divider';
divider.tabIndex = 0;
divider.setAttribute('role', 'separator');
divider.setAttribute('aria-label', 'Resize editor and preview');
divider.setAttribute('aria-valuemin', '20');
divider.setAttribute('aria-valuemax', '80');
editorPane.after(divider);
let split = 50;
const narrow = matchMedia('(max-width: 760px)');
function resizePanes(value) {
  split = Math.max(20, Math.min(80, value));
  workspace.style.setProperty('--editor-share', split + 'fr');
  workspace.style.setProperty('--preview-share', 100 - split + 'fr');
  divider.setAttribute('aria-valuenow', String(Math.round(split)));
  divider.setAttribute(
    'aria-orientation',
    narrow.matches ? 'horizontal' : 'vertical',
  );
  editor.refresh();
}
divider.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  divider.setPointerCapture(event.pointerId);
  workspace.classList.add('resizing');
});
divider.addEventListener('pointermove', (event) => {
  if (!divider.hasPointerCapture(event.pointerId)) return;
  const bounds = workspace.getBoundingClientRect();
  resizePanes(
    narrow.matches
      ? ((event.clientY - bounds.top) / bounds.height) * 100
      : ((event.clientX - bounds.left) / bounds.width) * 100,
  );
});
const stopResize = () => workspace.classList.remove('resizing');
divider.addEventListener('lostpointercapture', stopResize);
divider.addEventListener('pointerup', (event) => {
  divider.releasePointerCapture(event.pointerId);
  stopResize();
});
divider.addEventListener('keydown', (event) => {
  const delta = { ArrowLeft: -5, ArrowUp: -5, ArrowRight: 5, ArrowDown: 5 }[
    event.key
  ];
  if (delta || event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    resizePanes(
      event.key === 'Home' ? 20 : event.key === 'End' ? 80 : split + delta,
    );
  }
});
divider.addEventListener('dblclick', () => resizePanes(50));
narrow.addEventListener('change', () => resizePanes(split));
new ResizeObserver(() => editor.refresh()).observe(editorPane);
resizePanes(50);
window.addEventListener('hashchange', showPage);
showPage();
showTab(false);
compile();
