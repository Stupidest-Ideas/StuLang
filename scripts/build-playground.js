'use strict';
const fs = require('node:fs');
const path = require('node:path');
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
window.StuLang = {compile: source => require('./preview').createPreview(require('./parser').parse(source, {filename:'playground.stu'})), example:${JSON.stringify(read('playground/default.stu'))}};
})();`;
}
function build() {
  let html = createPreview(parse(read('playground/playground.stu')));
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
    `<style>${read('playground/style.css')}</style></head>`,
  );
  html = html.replace(
    '</body>',
    '<script src="compiler.js"></script><script src="app.js"></script></body>',
  );
  const destination = path.join(root, 'dist/playground');
  fs.mkdirSync(destination, { recursive: true });
  fs.copyFileSync(
    path.join(root, 'stu.png'),
    path.join(destination, 'stu.png'),
  );
  fs.writeFileSync(path.join(destination, 'index.html'), html);
  fs.writeFileSync(path.join(destination, 'compiler.js'), browserCompiler());
  fs.writeFileSync(path.join(destination, 'app.js'), read('playground/app.js'));
  fs.writeFileSync(path.join(destination, 'docs.html'), documentation());
  fs.writeFileSync(
    path.join(destination, 'docs.css'),
    read('playground/docs.css'),
  );
  fs.writeFileSync(path.join(destination, '.nojekyll'), '');
  console.log('Built dist/playground/index.html');
}
if (require.main === module) build();
module.exports = { browserCompiler, build };
