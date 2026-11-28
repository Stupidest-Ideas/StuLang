'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const escape = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const documents = [
  ['overview', 'README.md', 'Overview & support'],
  ['language', 'docs/LANGUAGE.md', 'Language reference'],
  ['install', 'docs/INSTALL.md', 'Install & troubleshoot'],
  ['extension', 'vscode-extension/README.md', 'VS Code extension'],
  ['changelog', 'CHANGELOG.md', 'Changelog'],
];

// A deliberately small renderer for the repository's trusted Markdown guides.
// Escape source HTML and protect code spans before processing links/emphasis.
function inline(text, file) {
  const codes = [];
  text = text.replace(
    /`([^`]+)`/g,
    (_, code) =>
      `\u0000${codes.push(`<code>${escape(code)}</code>`) - 1}\u0000`,
  );
  text = escape(text)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
      if (/^https?:\/\//.test(href)) return `<a href="${href}">${label}</a>`;
      const resolved = path.posix.normalize(
        path.posix.join(path.posix.dirname(file), href),
      );
      const doc = documents.find((entry) => entry[1] === resolved);
      if (doc) return `<a href="#${doc[0]}">${label}</a>`;
      if (/^examples\/[\w-]+\.stu$/.test(resolved))
        return `<a href="#example-${path.posix.basename(resolved, '.stu')}">${label}</a>`;
      return label;
    })
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return text.replace(/\u0000(\d+)\u0000/g, (_, index) => codes[index]);
}
function render(markdown, file, prefix, toc) {
  const lines = markdown.split(/\r?\n/);
  const output = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.startsWith('```')) {
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++)
        code.push(lines[i]);
      i++;
      output.push(
        `<pre tabindex="0"><code>${escape(code.join('\n'))}</code></pre>`,
      );
    } else if (/^#{1,6} /.test(line)) {
      const heading = line.match(/^(#+) (.*)/);
      const level = Math.min(6, heading[1].length + 1);
      const id = `${prefix}-${i}`;
      if (level === 3 || level === 4)
        toc.push(`<a href="#${id}">${escape(heading[2])}</a>`);
      output.push(
        `<h${level} id="${id}">${inline(heading[2], file)}</h${level}>`,
      );
      i++;
    } else if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|'))
        rows.push(lines[i++]);
      const cells = (row, tag) =>
        row
          .trim()
          .slice(1, -1)
          .split(/(?<!\|)\|(?!\|)/)
          .map((cell) => `<${tag}>${inline(cell.trim(), file)}</${tag}>`)
          .join('');
      output.push(
        `<div class="table-scroll"><table><thead><tr>${cells(rows[0], 'th')}</tr></thead><tbody>${rows
          .slice(2)
          .map((row) => `<tr>${cells(row, 'td')}</tr>`)
          .join('')}</tbody></table></div>`,
      );
    } else if (/^(?:- |\d+\. )/.test(line)) {
      const ordered = /^\d/.test(line);
      const tag = ordered ? 'ol' : 'ul';
      const items = [];
      const pattern = ordered ? /^\d+\. / : /^- /;
      while (i < lines.length && pattern.test(lines[i])) {
        const item = [lines[i++].replace(pattern, '')];
        while (i < lines.length && /^\s+\S/.test(lines[i]))
          item.push(lines[i++].trim());
        items.push(`<li>${inline(item.join(' '), file)}</li>`);
      }
      output.push(`<${tag}>${items.join('')}</${tag}>`);
    } else {
      const paragraph = [line];
      i++;
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#|```|\||- |\d+\. )/.test(lines[i])
      )
        paragraph.push(lines[i++]);
      output.push(`<p>${inline(paragraph.join(' '), file)}</p>`);
    }
  }
  return output.join('\n');
}
function documentation() {
  const navigation = [];
  const sections = documents.map(([id, file, title]) => {
    const topics = [];
    const content = render(read(file), file, id, topics);
    navigation.push(
      `<details${id === 'language' ? ' open' : ''}><summary><a href="#${id}">${title}</a></summary>${topics.join('')}</details>`,
    );
    return `<section id="${id}">${content}</section>`;
  });
  const examples = fs
    .readdirSync(path.join(root, 'examples'))
    .filter((file) => file.endsWith('.stu'))
    .map(
      (file) =>
        `<section id="example-${path.basename(file, '.stu')}"><h3>${escape(file)}</h3><p>Copy this complete program into the playground editor, then click Compile.</p><pre tabindex="0"><code>${escape(read(file === 'coinflip.stu' ? 'playground/default.stu' : `examples/${file}`))}</code></pre></section>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>StuLang documentation</title><link rel="icon" type="image/png" href="stu.png"><link rel="stylesheet" href="docs.css"></head><body>
<a class="skip" href="#content">Skip to documentation</a><header><a class="brand" href="index.html">StuLang <span>1.0</span></a><nav aria-label="Main"><a href="index.html">Playground</a><a href="docs.html" aria-current="page">Documentation</a></nav></header>
<div class="layout"><aside aria-label="Documentation topics"><a href="#start">Build your first program</a><a href="#examples">Complete examples</a>${navigation.join('')}</aside><main id="content"><section id="start"><p class="eyebrow">LEARN · BUILD · SHARE</p><h1>Build with StuLang.</h1><p class="intro">From your first button to interactive pages. Explore the language, copy a working example, and bring it to life in the playground.</p><a class="cta" href="index.html">Open playground →</a><h2>Your first interactive program</h2><ol><li>Open the playground and replace the editor contents with the calculator example below.</li><li>Click Compile, then click Add in Preview. The initial numbers, 10 and 20, produce 30.</li><li>Type two numbers into the inputs, then choose Add, Subtract, Multiply, or Divide. Blank inputs and division by zero show a helpful message.</li><li>Use Copy HTML and save the result as an .html file to open or share your program.</li></ol><p class="notice"><strong>Know what runs:</strong> The playground executes the browser-preview subset. Conditions, loops, imports, async/await, maps, indexed access, and several other constructs are parser-only features. See <a href="#overview">the support guide</a> before using them. Use New file or Open files to work with multiple .stu pages. Local Navigate links open matching project files in Preview. Drag the divider to resize the editor and preview, or focus it and use arrow keys. Save source downloads the selected source; Copy HTML and Download HTML export the current page only.</p></section><section id="examples"><h2>Complete, runnable examples</h2>${examples}</section>${sections.join('')}<footer>Generated from the project guides and examples with every playground build.</footer></main></div></body></html>`;
}
module.exports = { documentation };
