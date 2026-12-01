'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = require('../package.json');

test('CLI version matches release metadata even outside the repository', () => {
  const version = execFileSync(process.execPath, [path.join(root, 'main.js'), '--version'], {
    cwd: require('node:os').tmpdir(), encoding: 'utf8',
  }).trim();
  assert.equal(version, manifest.version);
  assert.equal(require('../package-lock.json').version, version);
  assert.equal(require('../vscode-extension/package.json').version, version);
  assert.equal(require('../vscode-extension/package-lock.json').version, version);
});
