'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
fs.copyFileSync(
  path.join(root, 'LICENSE'),
  path.join(root, 'vscode-extension', 'LICENSE'),
);
const target = path.join(root, 'vscode-extension', 'toolchain');
fs.mkdirSync(target, { recursive: true });
for (const name of [
  'lexer.js',
  'parser.js',
  'presets.js',
  'preview.js',
  'object-runtime.js',
])
  fs.copyFileSync(path.join(root, 'src', name), path.join(target, name));
fs.copyFileSync(
  path.join(root, 'stu.png'),
  path.join(root, 'vscode-extension', 'stu.png'),
);
