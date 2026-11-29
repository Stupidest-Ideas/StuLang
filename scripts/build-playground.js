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
    './object-runtime': read('src/object-runtime.js'),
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
window.StuLang = {compile: (source, options = {}) => require('./preview').createPreview(require('./parser').parse(source, {filename:options.filename || 'playground.stu'}), {playground:options.playground === true}), vocabulary:${JSON.stringify([...Object.keys(require('../src/presets').presets), ...require('../src/presets').AUTO_LAYOUTS, ...Object.keys(require('../src/presets').POSITIONS), ...Object.keys(require('../src/presets').properties), ...require('../src/object-runtime').commands, ...['Bind', 'Bind-Visibility', 'Bind-Enabled', 'Bind-Value', 'Bind-Checked', 'On-Click', 'On-Hover', 'On-Unhover', 'On-Double-Click', 'On-Change', 'On-Show', 'On-Hide', 'On-Create', 'On-Resize', 'On-Animation-End']])}, example:${JSON.stringify(read('playground/default.stu'))}};
})();`;
}
// Escape HTML raw-text terminators without changing JavaScript string values.
const inlineScript = (source) =>
  '<script>' + source.replace(/<(?=\/?script|!--)/gi, '\\x3c') + '</script>';
function build() {
  const cm = path.dirname(require.resolve('codemirror/package.json'));
  const vendor = (files) =>
    files
      .map((file) => fs.readFileSync(path.join(cm, file), 'utf8'))
      .join('\n');
  const icon =
    'data:image/png;base64,' +
    fs.readFileSync(path.join(root, 'stu.png')).toString('base64');
  const docs = documentation()
    .replace('href="stu.png"', 'href="' + icon + '"')
    .replace(
      '<link rel="stylesheet" href="docs.css">',
      '<style>' + read('playground/docs.css') + '</style>',
    );
  let html = createPreview(parse(read('playground/playground.stu')));
  // Only the trusted shell allows bundled scripts; user previews remain sandboxed.
  html = html.replace(
    /script-src 'nonce-[^']+';/,
    "script-src 'unsafe-inline'; frame-src 'self' about: blob:;",
  );
  html = html.replace(
    '<head>',
    '<head><title>StuLang playground & documentation</title><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="' +
      icon +
      '">',
  );
  html = html.replace(
    '</head>',
    '<style>' +
      vendor(['lib/codemirror.css', 'addon/hint/show-hint.css']) +
      '\n' +
      read('playground/style.css') +
      '</style></head>',
  );
  const scripts = [
    browserCompiler(),
    vendor([
      'lib/codemirror.js',
      'addon/hint/show-hint.js',
      'mode/javascript/javascript.js',
    ]),
    read('playground/editor.js'),
    'window.StuLang.documentation = ' + JSON.stringify(docs) + ';',
    read('playground/app.js'),
  ];
  html = html.replace(
    '</body>',
    () => scripts.map(inlineScript).join('\n') + '</body>',
  );
  // Preserve the bundled editor's license inside the portable artifact.
  html = html.replace(
    '</head>',
    '<!-- StuLang: GPL-3.0-only\nSource: https://github.com/Stupidest-Ideas/StuLang/tree/release/26.41.0-responsive-layouts\n' +
      read('LICENSE') +
      '\n-->\n<!-- CodeMirror license\n' +
      fs.readFileSync(path.join(cm, 'LICENSE'), 'utf8') +
      '--></head>',
  );
  const destination = path.join(root, 'dist/playground');
  fs.mkdirSync(destination, { recursive: true });
  fs.writeFileSync(path.join(destination, 'index.html'), html);
  console.log('Built standalone dist/playground/index.html');
  return html;
}
if (require.main === module) build();
module.exports = { browserCompiler, build };
