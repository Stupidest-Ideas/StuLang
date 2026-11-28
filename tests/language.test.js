'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { tokenize } = require('../src/lexer');
const { parse } = require('../src/parser');
const { createPreview } = require('../src/preview');
const root = path.resolve(__dirname, '..');

test('lexer preserves comments, locations, quoted escapes, numbers and every unit', () => {
  const tokens = tokenize(
    '# comment\n#* block\ncomment *#\nPrint("a\\n\\u0042\\x43"; “smart”; \'single\'; .5; 1e2):',
    { filename: 'lex.stu' },
  );
  assert.equal(tokens[0].line, 4);
  assert.equal(tokens[0].column, 1);
  assert.deepEqual(
    tokens.filter((t) => t.type === 'STRING').map((t) => t.value),
    ['a\nBC', 'smart', 'single'],
  );
  assert.deepEqual(
    tokens
      .filter((t) => ['FLOAT', 'INTEGER'].includes(t.type))
      .map((t) => t.value),
    [0.5, 100],
  );
  for (const unit of ['rem', 'deg', 'px', 'em', 'vh', 'vw', 'ms', 's', '%'])
    assert.equal(tokenize(`Print(12${unit}):`)[2].value, `12${unit}`);
  assert.equal(tokenize('Print(10 % 3):')[3].type, 'MODULO');
  assert.equal(tokenize('Var hyphen-name = 1:')[1].value, 'hyphen-name');
});

test('lexer and parser reject malformed input with source locations', () => {
  for (const source of [
    '"unfinished',
    '#* unfinished',
    '"\\xZZ"',
    '@',
    '!',
    'Var = 1:',
    'Print(1)',
    'View; FSA; V: (',
    '1 = 2:',
    'JS.Run_JS {',
  ])
    assert.throws(
      () => parse(source, { filename: 'broken.stu' }),
      /broken\.stu:\d+:\d+:/,
      source,
    );
  assert.throws(() => tokenize(null), /Source must be a string/);
});

test('all language reference snippets parse and all examples compile', () => {
  const reference = fs.readFileSync(
    path.join(root, 'docs/LANGUAGE.md'),
    'utf8',
  );
  const snippets = [...reference.matchAll(/```stu\r?\n([\s\S]*?)```/g)];
  assert.ok(snippets.length > 40);
  snippets.forEach((match, i) =>
    assert.doesNotThrow(() => parse(match[1]), `reference snippet ${i + 1}`),
  );
  for (const name of fs
    .readdirSync(path.join(root, 'examples'))
    .filter((n) => n.endsWith('.stu')))
    assert.doesNotThrow(
      () =>
        createPreview(
          parse(fs.readFileSync(path.join(root, 'examples', name), 'utf8')),
        ),
      name,
    );
});

test('all declaration type labels and kinds survive parsing', () => {
  for (const kind of ['Var', 'Con', 'Set'])
    for (const type of [
      'Int',
      'Flo',
      'Str',
      'Chr',
      'Bool',
      'Ary',
      'Map',
      'Auto',
    ]) {
      const ast = parse(`${kind} ${type} item = Null:`);
      assert.equal(ast.body[0].kind, kind);
      assert.ok(JSON.stringify(ast.body[0]).includes(`"${type}"`));
    }
});

test('CLI help, version, check, tokens, AST, compile/build and errors', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stulang-cli-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'input.stu');
  fs.writeFileSync(file, 'Print("CLI works"):\n');
  const run = (...args) =>
    spawnSync(process.execPath, [path.join(root, 'main.js'), ...args], {
      encoding: 'utf8',
      timeout: 10000,
    });
  assert.match(run('--help').stdout, /Usage:/);
  assert.equal(
    run('--version').stdout.trim(),
    require('../package.json').version,
  );
  assert.match(run('check', file).stdout, /syntax OK/);
  assert.equal(JSON.parse(run('tokens', file).stdout)[0].value, 'Print');
  assert.equal(JSON.parse(run('ast', file).stdout).type, 'Program');
  for (const cmd of ['compile', 'build']) {
    const output = path.join(dir, cmd, 'page.html');
    const result = run(cmd, file, '-o', output);
    assert.equal(result.status, 0, result.stderr);
    assert.match(fs.readFileSync(output, 'utf8'), /CLI works/);
  }
  for (const args of [
    ['unknown'],
    ['check'],
    ['check', file, '--bad'],
    ['compile', file, '-o'],
    ['compile', file, '-o', path.join(dir, 'out.txt')],
    ['run', file, '--port', '-1'],
    ['run', file, '--port', '65536'],
    ['check', path.join(dir, 'missing.stu')],
  ])
    assert.equal(run(...args).status, 1, args.join(' '));
  fs.writeFileSync(file, 'Var = 1:');
  const broken = run('check', file);
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /input\.stu:1:\d+/);
});
