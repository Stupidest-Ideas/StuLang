#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { tokenize } = require('./src/lexer');
const { parse } = require('./src/parser');
const { createPreview } = require('./src/preview');

function openBrowser(url) {
  const command =
    process.platform === 'win32'
      ? 'powershell.exe'
      : process.platform === 'darwin'
        ? 'open'
        : 'xdg-open';
  const args =
    process.platform === 'win32'
      ? ['-NoProfile', '-NonInteractive', '-Command', `Start-Process '${url}'`]
      : [url];
  const child = spawn(command, args, { stdio: 'ignore', windowsHide: true });
  const warn = () =>
    console.error(`Could not open a browser. Open ${url} manually.`);
  child.on('error', warn);
  child.on('exit', (code) => {
    if (code) warn();
  });
}

function runPreview(html, filename, port, open) {
  const root = fs.realpathSync(path.dirname(path.resolve(filename)));
  const server = http.createServer((request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }
    let page = html;
    try {
      const pathname = decodeURIComponent(
        new URL(request.url, 'http://localhost').pathname,
      );
      if (pathname !== '/') {
        if (!pathname.toLowerCase().endsWith('.html'))
          throw Object.assign(new Error('Not found'), { code: 'ENOENT' });
        const source = path.resolve(
          root,
          '.' + pathname.replace(/\.html$/i, '.stu'),
        );
        const relative = path.relative(root, source);
        if (
          relative.startsWith('..' + path.sep) ||
          relative === '..' ||
          path.isAbsolute(relative)
        )
          throw Object.assign(new Error('Not found'), { code: 'ENOENT' });
        const real = fs.realpathSync(source);
        const realRelative = path.relative(root, real);
        if (
          realRelative.startsWith('..' + path.sep) ||
          realRelative === '..' ||
          path.isAbsolute(realRelative)
        )
          throw Object.assign(new Error('Not found'), { code: 'ENOENT' });
        page = createPreview(
          parse(fs.readFileSync(real, 'utf8'), { filename: real }),
        );
      }
    } catch (error) {
      const status =
        error.code === 'ENOENT' ? 404 : error instanceof URIError ? 400 : 500;
      response.writeHead(status, {
        'Content-Type': 'text/plain; charset=utf-8',
      });
      response.end(
        status === 404 ? 'Not found' : `${error.name}: ${error.message}`,
      );
      return;
    }
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    response.end(request.method === 'HEAD' ? undefined : page);
  });
  server.on('error', (error) => {
    console.error(`${error.name}: ${error.message}`);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${server.address().port}/`;
    console.log(
      `StuLang running at ${url}\nPress Ctrl+C to stop. Run again after editing.`,
    );
    if (open) openBrowser(url);
  });
  return server;
}

function main(args = process.argv.slice(2)) {
  const [command, filename, ...extra] = args;
  if (command === '--version') {
    console.log(require('./package.json').version);
    return;
  }
  if (!command || command === '--help') {
    console.log(
      `Usage: STU <command> <file.stu> [options]
  run       Run in your browser (--port <0-65535>, --no-open)
  compile   Compile to standalone HTML (-o <output.html>)
  build     Alias for compile
  check     Check source syntax
  ast       Print the parsed syntax tree
  tokens    Print lexer tokens
  --version Print the version
  --help    Show this help

Use node main.js instead of STU without npm link. The stulang alias also works.
compile defaults to dist/<source-name>.html; run uses a free local port.
Execution supports the same subset as the VS Code preview.`,
    );
    return;
  }
  try {
    if (
      !['tokens', 'ast', 'check', 'compile', 'build', 'run'].includes(command)
    )
      throw new Error(
        `Unknown command '${command}'. Use --help for available commands.`,
      );
    if (!filename || filename.startsWith('-'))
      throw new Error('Expected a source filename. Use --help for usage.');
    let output,
      port = 0,
      open = true;
    for (let i = 0; i < extra.length; i++) {
      const option = extra[i];
      if (
        ['compile', 'build'].includes(command) &&
        ['-o', '--output'].includes(option)
      ) {
        output = extra[++i];
        if (!output || output.startsWith('-'))
          throw new Error('Expected an output filename after ' + option);
      } else if (command === 'run' && option === '--no-open') open = false;
      else if (command === 'run' && option === '--port') {
        const value = extra[++i];
        if (!/^\d+$/.test(value || '') || Number(value) > 65535)
          throw new Error('Port must be an integer from 0 to 65535.');
        port = Number(value);
      } else
        throw new Error(
          `Unexpected argument '${option}'. Use --help for usage.`,
        );
    }
    const source = fs.readFileSync(filename, 'utf8');
    const result =
      command === 'tokens'
        ? tokenize(source, { filename })
        : parse(source, { filename });
    if (['compile', 'build', 'run'].includes(command)) {
      const html = createPreview(result);
      if (command === 'run') return runPreview(html, filename, port, open);
      const target = path.resolve(
        output || path.join('dist', path.parse(filename).name + '.html'),
      );
      if (path.extname(target).toLowerCase() !== '.html')
        throw new Error('Output must have an .html extension.');
      if (
        target === path.resolve(filename) ||
        (fs.existsSync(target) &&
          fs.realpathSync(target) === fs.realpathSync(filename))
      )
        throw new Error('Output cannot overwrite the source file.');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, html, 'utf8');
      console.log(`Compiled ${filename} -> ${target}`);
      return;
    }
    console.log(
      command === 'check'
        ? `${filename}: syntax OK`
        : JSON.stringify(result, null, 2),
    );
  } catch (error) {
    console.error(`${error.name}: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { main };
if (require.main === module) main();
