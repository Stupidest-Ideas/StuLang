'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { once } = require('node:events');
const { main } = require('../main');

const page = (text) =>
  `View; FSA; Home: ( Object; Text-Box; Label: ( !Text = "${text}": ): )::`;

test('run serves linked pages and reports missing or invalid sources', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'stulang-navigation-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'home.stu'), page('Home'));
  fs.mkdirSync(path.join(root, 'pages'));
  fs.writeFileSync(path.join(root, 'pages', 'about.stu'), page('About'));
  fs.writeFileSync(path.join(root, 'bad.stu'), 'invalid syntax');
  const server = main(['run', path.join(root, 'home.stu'), '--no-open']);
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}`;
  let response = await fetch(url + '/');
  assert.match(await response.text(), /Home/);
  response = await fetch(url + '/pages/about.html?test=1');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /About/);
  assert.equal((await fetch(url + '/missing.html')).status, 404);
  response = await fetch(url + '/bad.html');
  assert.equal(response.status, 500);
  assert.match(await response.text(), /SyntaxError/);
  assert.equal((await fetch(url + '/pages/about.stu')).status, 404);
  assert.equal((await fetch(url + '/%2e%2e%2foutside.html')).status, 404);
});

test('VS Code previews navigate between unsaved documents with independent history', async () => {
  const commands = {};
  const panels = [];
  const errors = [];
  const opened = [];
  const files = new Map();
  const uri = (name) => ({
    scheme: 'file',
    fsPath: path.resolve(name),
    toString() {
      return this.fsPath;
    },
  });
  const document = (name, text) => ({
    uri: uri(name),
    fileName: path.resolve(name),
    languageId: 'stulang',
    getText: () => page(text),
  });
  const home = document('home.stu', 'Home');
  const about = document('about.stu', 'UnsavedAbout');
  const other = document('other.stu', 'Other');
  for (const item of [home, about, other]) files.set(item.uri.fsPath, item);
  const vscode = {
    languages: {
      createDiagnosticCollection: () => ({ delete() {}, set() {} }),
    },
    commands: {
      registerCommand(name, callback) {
        commands[name] = callback;
        return {};
      },
    },
    window: {
      activeTextEditor: { document: home },
      createWebviewPanel() {
        const panel = {
          webview: {
            onDidReceiveMessage(callback) {
              panel.receive = callback;
            },
          },
        };
        panels.push(panel);
        return panel;
      },
      showErrorMessage: (message) => {
        errors.push(message);
        return new Promise(() => {});
      },
    },
    workspace: {
      textDocuments: [],
      openTextDocument: async (target) => {
        if (!files.has(target.fsPath)) throw new Error('Missing page');
        return files.get(target.fsPath);
      },
      onDidOpenTextDocument: () => ({}),
      onDidChangeTextDocument: () => ({}),
      onDidCloseTextDocument: () => ({}),
    },
    Uri: { file: uri, parse: (value) => value },
    ViewColumn: { Beside: 2 },
    env: {
      openExternal: async (value) => {
        opened.push(value);
        return true;
      },
    },
  };
  const module = { exports: {} };
  const filename = path.join(
    __dirname,
    '..',
    'vscode-extension',
    'extension.js',
  );
  const localRequire = (name) => {
    if (name === 'vscode') return vscode;
    if (name === './toolchain/parser') return require('../src/parser');
    if (name === './toolchain/preview') return require('../src/preview');
    return require(name);
  };
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    require: localRequire,
    module,
    URL,
    setTimeout,
    clearTimeout,
  });
  module.exports.activate({ subscriptions: [] });
  commands['stulang.run']();
  const panel = panels[0];
  const send = async (action, target) => {
    panel.receive({ type: 'navigate', action, target });
    await new Promise((resolve) => setImmediate(resolve));
  };
  await send('go', 'about.stu');
  assert.match(panel.webview.html, /UnsavedAbout/);
  await send('Back');
  assert.match(panel.webview.html, /Home/);
  await send('Forward');
  assert.match(panel.webview.html, /UnsavedAbout/);
  await send('NewTab', 'other.stu');
  assert.equal(panels.length, 2);
  assert.match(panels[1].webview.html, /Other/);
  await send('Replace', 'other.stu');
  await send('Back');
  assert.match(panel.webview.html, /Home/);
  await send('Forward');
  assert.match(panel.webview.html, /Other/);
  await send('Reload');
  assert.match(panel.webview.html, /Other/);
  await send('go', 'https://example.com');
  assert.deepEqual(opened, ['https://example.com/']);
  await send('go', 'missing.stu');
  assert.deepEqual(errors, ['Missing page']);
  assert.match(panel.webview.html, /Other/);
  await send('Back');
  await send('go', 'about.stu');
  await send('Forward');
  assert.match(panel.webview.html, /UnsavedAbout/);
});
