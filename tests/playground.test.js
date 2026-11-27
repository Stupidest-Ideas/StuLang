'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { webcrypto } = require('node:crypto');
const { browserCompiler } = require('../scripts/build-playground');
const { documentation } = require('../scripts/playground-docs');

test('documentation includes guides, working anchors, and escaped code', () => {
  const html = documentation();
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of html.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(ids.includes(match[1]), `Missing anchor: ${match[1]}`);
  }
  for (const id of [
    'language',
    'install',
    'extension',
    'changelog',
    'example-calculator',
  ]) {
    assert.ok(ids.includes(id));
  }
  assert.ok(html.includes('&lt;/script'));
  assert.ok(html.includes('**result**'));
  assert.ok(!html.includes('<script'));
});

test('browser bundle compiles every example without Node globals', () => {
  const context = { window: {}, crypto: webcrypto };
  vm.runInNewContext(browserCompiler(), context);
  assert.ok(Array.isArray(context.window.StuLang.vocabulary));
  assert.ok(context.window.StuLang.vocabulary.includes('Rounded'));
  const examples = path.join(__dirname, '../examples');
  for (const file of fs
    .readdirSync(examples)
    .filter((file) => file.endsWith('.stu'))) {
    const html = context.window.StuLang.compile(
      fs.readFileSync(path.join(examples, file), 'utf8'),
    );
    assert.ok(html.startsWith('<!doctype html>'), file);
    assert.match(html, /script nonce="[a-f0-9]{32}"/);
  }
  assert.throws(
    () => context.window.StuLang.compile('View; broken'),
    /playground.stu/,
  );
});

test('editor initializes when an older compiler has no valid vocabulary', () => {
  const code = fs.readFileSync(
    path.join(__dirname, '../playground/editor.js'),
    'utf8',
  );
  for (const vocabulary of [undefined, null, {}, 'old', ['Rounded']]) {
    const context = {
      window: { StuLang: { vocabulary } },
      CodeMirror: { defineMode() {} },
    };
    vm.runInNewContext(code, context);
    assert.equal(typeof context.window.createStuEditor, 'function');
  }
});

test('standalone build embeds all assets and preserves script boundaries', () => {
  const { build } = require('../scripts/build-playground');
  const html = build();
  assert.doesNotMatch(
    html,
    /<(?:script|link)\b[^>]*(?:src|href)="(?!data:)[^"]+"/i,
  );
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 6);
  for (const [, code] of scripts) new vm.Script(code);
  const context = { window: {}, crypto: webcrypto };
  vm.runInNewContext(scripts[1][1], context);
  vm.runInNewContext(scripts[4][1], context);
  assert.match(context.window.StuLang.documentation, /Language reference/);
  assert.match(
    context.window.StuLang.compile('View; FSA; Test: ()::'),
    /<!doctype html>/,
  );
});
