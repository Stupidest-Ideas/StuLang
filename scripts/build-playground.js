'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { parse } = require('../src/parser');
const { createPreview } = require('../src/preview');
const { documentation } = require('./playground-docs');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

// Bundle the existing CommonJS compiler without a second compiler or CDN.
function browserCompiler() {
  const modules = {
    acorn: fs.readFileSync(require.resolve('acorn'), 'utf8'),
    './lexer': read('src/lexer.js'),
    './parser': read('src/parser.js'),
    './presets': read('src/presets.js'),
    './preview': read('src/preview.js'),
    'node:crypto': `exports.randomBytes = size => ({toString: () => Array.from(crypto.getRandomValues(new Uint8Array(size)), byte => byte.toString(16).padStart(2, '0')).join('')});`,
  };
  return `(function(){
const modules = {${Object.entries(modules)
    .map(
      ([id, code]) =>
        `${JSON.stringify(id)}: function(module, exports, require){\n${code}\n}`,
    )
    .join(',\n')}};
const cache = {};
function require(id){if(!cache[id]){const module={exports:{}};cache[id]=module;modules[id](module,module.exports,require);}return cache[id].exports;}
window.StuLang = {compile: source => require('./preview').createPreview(require('./parser').parse(source, {filename:'playground.stu'})), vocabulary:${JSON.stringify([...Object.keys(require('../src/presets').presets), ...Object.keys(require('../src/presets').POSITIONS), ...Object.keys(require('../src/presets').properties)])}, example:${JSON.stringify(read('playground/default.stu'))}};
})();`;
}
function build() {
  let html = createPreview(parse(read('playground/playground.stu')));
  html = html.replace(
    "style-src 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
  );
  // Only this trusted shell permits inline scripts and child frames. Compiled
  // programs retain the compiler's own CSP and run in an opaque sandbox.
  html = html.replace(
    /script-src 'nonce-[^']+';/,
    "script-src 'self' 'unsafe-inline'; frame-src 'self' blob:;",
  );
  html = html.replace(
    '<head>',
    '<head><title>StuLang playground</title><link rel="icon" type="image/png" href="stu.png"><meta name="viewport" content="width=device-width, initial-scale=1">',
  );
  html = html.replace(
    '</head>',
    `<link rel="stylesheet" href="editor-vendor.css"><style>${read('playground/style.css')}</style></head>`,
  );
  html = html.replace(
    '</body>',
    '<script src="compiler.js"></script><script src="editor-vendor.js"></script><script src="editor.js"></script><script src="app.js"></script></body>',
  );
  const destination = path.join(root, 'dist/playground');
  fs.mkdirSync(destination, { recursive: true });
  fs.copyFileSync(
    path.join(root, 'stu.png'),
    path.join(destination, 'stu.png'),
  );
  fs.writeFileSync(path.join(destination, 'compiler.js'), browserCompiler());
  fs.writeFileSync(path.join(destination, 'app.js'), read('playground/app.js'));
  fs.writeFileSync(path.join(destination, 'docs.html'), documentation());
  fs.writeFileSync(
    path.join(destination, 'docs.css'),
    read('playground/docs.css'),
  );
  const cm = path.dirname(require.resolve('codemirror/package.json'));
  fs.writeFileSync(
    path.join(destination, 'editor-vendor.js'),
    [
      'lib/codemirror.js',
      'addon/hint/show-hint.js',
      'mode/javascript/javascript.js',
    ]
      .map((file) => fs.readFileSync(path.join(cm, file), 'utf8'))
      .join('\n'),
  );
  fs.writeFileSync(
    path.join(destination, 'editor-vendor.css'),
    ['lib/codemirror.css', 'addon/hint/show-hint.css']
      .map((file) => fs.readFileSync(path.join(cm, file), 'utf8'))
      .join('\n'),
  );
  fs.copyFileSync(
    path.join(cm, 'LICENSE'),
    path.join(destination, 'codemirror-LICENSE.txt'),
  );
  fs.writeFileSync(
    path.join(destination, 'editor.js'),
    read('playground/editor.js'),
  );
  fs.writeFileSync(path.join(destination, '.nojekyll'), '');
  // Version every shell asset so a deployment cannot reuse an older compiler
  // alongside a newer editor from the browser cache.
  html = html.replace(
    /(src|href)="([^"?]+\.(?:js|css))"/g,
    (match, attribute, file) => {
      const version = createHash('sha256')
        .update(fs.readFileSync(path.join(destination, file)))
        .digest('hex')
        .slice(0, 12);
      return `${attribute}="${file}?v=${version}"`;
    },
  );
  fs.writeFileSync(path.join(destination, 'index.html'), html);
  console.log('Built dist/playground/index.html');
}
if (require.main === module) build();
module.exports = { browserCompiler, build };
