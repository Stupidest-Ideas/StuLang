'use strict';
const vscode = require('vscode');
const path = require('node:path');
const { parse } = require('./toolchain/parser');
const { createPreview } = require('./toolchain/preview');

function activate(context) {
  const diagnostics = vscode.languages.createDiagnosticCollection('stulang');
  const timers = new Map();
  function validate(document) {
    if (document.languageId !== 'stulang' || document.isClosed) return null;
    try {
      const ast = parse(document.getText(), { filename: document.fileName });
      diagnostics.delete(document.uri);
      return ast;
    } catch (error) {
      const position = error.message.match(/:(\d+):(\d+):/);
      const line = Math.min(
        Math.max(Number(position?.[1] || 1) - 1, 0),
        document.lineCount - 1,
      );
      const column = Math.min(
        Math.max(Number(position?.[2] || 1) - 1, 0),
        document.lineAt(line).text.length,
      );
      const range = new vscode.Range(
        line,
        column,
        line,
        Math.min(column + 1, document.lineAt(line).text.length),
      );
      const diagnostic = new vscode.Diagnostic(
        range,
        error.message,
        vscode.DiagnosticSeverity.Error,
      );
      diagnostic.source = 'StuLang syntax';
      diagnostics.set(document.uri, [diagnostic]);
      return null;
    }
  }
  function current() {
    const document = vscode.window.activeTextEditor?.document;
    if (!document || document.languageId !== 'stulang') {
      vscode.window.showInformationMessage('Open a .stu file first.');
      return null;
    }
    return document;
  }
  function preview(document, ast) {
    const html = createPreview(ast, { webview: true });
    const panel = vscode.window.createWebviewPanel(
      'stulang.preview',
      'StuLang Preview',
      vscode.ViewColumn.Beside,
      { enableScripts: true, localResourceRoots: [] },
    );
    const history = [document.uri];
    let index = 0;
    panel.webview.html = html;
    async function load(uri) {
      const next = await vscode.workspace.openTextDocument(uri);
      return createPreview(parse(next.getText(), { filename: next.fileName }), {
        webview: true,
      });
    }
    let pending = Promise.resolve();
    panel.webview.onDidReceiveMessage((message) => {
      pending = pending
        .then(async () => {
          if (message.type !== 'navigate') return;
          const { action, target } = message;
          if (['Back', 'Forward', 'Reload'].includes(action)) {
            const next =
              index + (action === 'Back' ? -1 : action === 'Forward' ? 1 : 0);
            if (next < 0 || next >= history.length) return;
            const html = await load(history[next]);
            index = next;
            panel.webview.html = html;
            return;
          }
          if (
            !['go', 'NewTab', 'Replace'].includes(action) ||
            typeof target !== 'string'
          )
            throw new Error('Invalid navigation request');
          if (/^https?:\/\//i.test(target)) {
            const url = new URL(target);
            if (!['http:', 'https:'].includes(url.protocol))
              throw new Error('Invalid website URL');
            if (!(await vscode.env.openExternal(vscode.Uri.parse(url.href))))
              throw new Error('Could not open website: ' + target);
            return;
          }
          if (
            !/\.stu$/i.test(target) ||
            path.isAbsolute(target) ||
            target.startsWith('//')
          )
            throw new Error('Navigate requires a relative .stu path');
          if (history[index].scheme !== 'file')
            throw new Error('Navigate requires a file-based StuLang page');
          const uri = vscode.Uri.file(
            path.resolve(path.dirname(history[index].fsPath), target),
          );
          if (action === 'NewTab') {
            const next = await vscode.workspace.openTextDocument(uri);
            preview(next, parse(next.getText(), { filename: next.fileName }));
            return;
          }
          const html = await load(uri);
          if (action === 'Replace') history[index] = uri;
          else {
            history.splice(index + 1);
            history.push(uri);
            index++;
          }
          panel.webview.html = html;
        })
        .catch((error) => {
          vscode.window.showErrorMessage(error.message);
        });
    });
    context.subscriptions.push(panel);
  }
  context.subscriptions.push(
    diagnostics,
    vscode.commands.registerCommand('stulang.run', () => {
      const document = current();
      if (!document) return;
      const ast = validate(document);
      if (!ast) return;
      try {
        preview(document, ast);
      } catch (error) {
        vscode.window.showErrorMessage(error.message);
      }
    }),
    vscode.workspace.onDidOpenTextDocument(validate),
    vscode.workspace.onDidChangeTextDocument(({ document }) => {
      if (document.languageId !== 'stulang') return;
      const key = document.uri.toString();
      clearTimeout(timers.get(key));
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          validate(document);
        }, 200),
      );
    }),
    vscode.workspace.onDidCloseTextDocument((document) => {
      const key = document.uri.toString();
      clearTimeout(timers.get(key));
      timers.delete(key);
      diagnostics.delete(document.uri);
    }),
    vscode.commands.registerCommand('stulang.check', () => {
      const document = current();
      if (document && validate(document))
        vscode.window.showInformationMessage('StuLang syntax OK.');
    }),
    vscode.commands.registerCommand('stulang.ast', async () => {
      const document = current();
      if (!document) return;
      const ast = validate(document);
      if (!ast) return;
      const output = await vscode.workspace.openTextDocument({
        language: 'json',
        content: JSON.stringify(ast, null, 2),
      });
      await vscode.window.showTextDocument(output, vscode.ViewColumn.Beside);
    }),
    {
      dispose() {
        for (const timer of timers.values()) clearTimeout(timer);
        timers.clear();
      },
    },
  );
  vscode.workspace.textDocuments.forEach(validate);
}
module.exports = { activate };
