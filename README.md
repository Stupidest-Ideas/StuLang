# StuLang 1.0

StuLang is an experimental language with a Node.js lexer, AST parser, syntax checker, and a VS Code extension with interactive previews.

## Install

Install [Node.js](https://nodejs.org/) (a current LTS release is recommended; the CLI requires Node.js 18 or newer). Download this repository with GitHub's **Code > Download ZIP** and extract it, or clone it using your repository URL. Open a terminal in the project folder:

```sh
npm ci
node main.js --version
node main.js check examples/hello.stu
```

The version is `1.0.0`. The check command reports `syntax OK`.

To make the `STU` and `stulang` commands available globally, run `npm link` in the project folder. For example, run `STU check examples/hello.stu`.

## Run in VS Code

Requires VS Code 1.85 or newer. Build and install the extension:

```sh
npm run extension:package
code --install-extension stulang-v1.vsix --force
```

Packaging requires internet access and a current Node.js LTS release. If `code` is not available, use **Extensions: Install from VSIX...** in VS Code's Command Palette and select the generated package. Reload VS Code if prompted. If the older local 2.0.0 extension is installed, use `--force` or uninstall it first.

Open [examples/calculator.stu](examples/calculator.stu), then click the editor play button or choose **StuLang: Run File**. Enter two numbers and choose **Add**, **Subtract**, **Multiply**, or **Divide**. The initial values `10` and `20` produce `30` with **Add**. The shortcut is **Ctrl+F5** (**Cmd+F5** on macOS). Run again after editing to restart the preview; unsaved changes are included.

Try [hello.stu](examples/hello.stu), [coinflip.stu](examples/coinflip.stu), and [interactive.stu](examples/interactive.stu) too.

## Online playground / GitHub Pages

Run `npm ci` and `npm run playground:build`, then open
`dist/playground/index.html`. The editor is on the left; the right side has
Preview and HTML tabs. The preview recompiles automatically after edits; click
**Compile** (or press Ctrl/Cmd+Enter) to compile immediately. The coin-flip
example with streak and stats buttons is loaded initially. Click **Copy HTML**
to copy a standalone HTML document. If clipboard access is unavailable, the
HTML is selected for manual copying.

Click **Documentation** in the playground toolbar for the complete language reference,
setup guides, runtime limitations, and runnable examples. The documentation page is
generated from the project guides on every build and works offline.

The interface is defined in [playground/playground.stu](playground/playground.stu),
with browser controls in [playground/app.js](playground/app.js). The build bundles
the existing compiler and Acorn locally; compilation needs no server or CDN.
Preview code runs in a sandboxed iframe. The existing browser runtime limitations
still apply, and linked `.stu` pages are not compiled by this single-file editor.

To publish at `https://<username>.github.io/<repository>/`:

1. Push this repository to GitHub on `main` or `master`.
2. In **Settings → Pages → Build and deployment**, choose **GitHub Actions**.
3. Run **Deploy playground to GitHub Pages** from the Actions tab, or push another
   change. The included workflow builds and deploys `dist/playground`.

All assets use relative URLs, so repository subpaths work. You can also upload the
entire generated `dist/playground` folder to any static host.

## Documentation links

- [Language reference](docs/LANGUAGE.md): feature names and code examples.
- [Install and run guide](docs/INSTALL.md): detailed commands and troubleshooting.
- [Changelog](CHANGELOG.md): version 1.0 release scope.
- [VS Code extension](vscode-extension/README.md): editor support.

## CLI commands

Run `node main.js run examples/coinflip.stu` to open a browser preview, or `node main.js compile examples/coinflip.stu` to create `dist/coinflip.html`. `build` is an alias for `compile`; use `-o path.html` to select an output. See `node main.js --help` for options.

| Command                                  | Result                    |
| ---------------------------------------- | ------------------------- |
| `node main.js --help`                    | Show usage                |
| `node main.js --version`                 | Show version              |
| `node main.js check examples/hello.stu`  | Check syntax              |
| `node main.js tokens examples/hello.stu` | Print tokens as JSON      |
| `node main.js ast examples/hello.stu`    | Print the AST as JSON     |
| `node AST_gen examples/hello.stu`        | Alternate AST entry point |

Use `.stu` files. Legacy `.dl` files are also accepted by the CLI. Errors include filename, line, and column and return a nonzero exit status.

## What version 1.0 supports

### Language and parser

- Source files with comments, smart or normal quotes, identifiers, declarations, constants, arrays, maps, and string interpolation.
- Type labels for `Int`, `Flo`, `Str`, `Chr`, `Bool`, `Ary`, `Map`, and `Auto`.
- Arithmetic, exponentiation, remainder, comparisons, logical operators, assignments, updates, member access, and array indexing syntax.
- Functions with parameters and default parameter values, return values, imports, async/function-await syntax, and nested function blocks.
- Views, object headers, properties, layout modifiers, presets, custom styles, events, conditions, loops, break/continue, try/catch/finally/throw, and raw JavaScript blocks.
- Lexed token output and AST output through the CLI or VS Code.

Syntax checking does not validate types, resolve imports or names, enforce constants, or execute programs. Embedded JavaScript is accepted and lexed by Acorn, with additional preview safety checks.

### Browser preview

The VS Code preview, `STU run`, and `STU compile`/`STU build` execute the same browser runtime:

- `Var`, `Con`, and `Set` declarations and default function parameters.
- Functions, return values, assignments, arithmetic, comparisons, logical expressions, arrays, and `Random.Choice`.
- Named-variable interpolation such as `"Hello, **name**!"` and live text refresh after events.
- Views and objects: `Text-Box`, `Button`, `Editable-Text-Box`, `SideBar`, `Container`, `NavBar`, `CheckBox`, `Table`, `Table-Row`, `Table-Cell`, `Table-Header`, and `Progress`.
- Editable input text, live `User-Text` bindings, `Set-Var`, `Clicked`, `Hovered`, and `Unhovered` handlers, `Text`, `Placeholder`, `Value`, `Max`, `Checked`, `Title`, and `Duration`.
- FSA views, 25 named position anchors, custom percentage/pixel coordinates, offsets, grid cells, fill/auto/fixed/sticky modes, CSS properties and header modifiers, 10 preset groups, behavioral presets, and custom presets.
- Browser JavaScript through `JS.Run_JS`, with StuLang-visible variable bindings and shared JavaScript declarations.
- Navigation between StuLang pages and to external websites, including history, reload, and new tabs.

Unsupported constructs can be accepted by the parser but fail with an explicit unsupported-preview diagnostic. `Print`, conditions, loops, imports, async/await, try/catch/finally, throw, maps, indexed access, compound assignment, and postfix updates are not implemented as a complete browser runtime feature set. JavaScript runs in the browser with the preview's content security policy, not under Node.js. Only run code you trust.

## Development

```sh
npm ci
npm run check
node --test tests\preview.test.js tests\navigation.test.js
npm run format:check
npm run format
npm run extension:prepare
```

JavaScript uses CommonJS without transpilation. Acorn tokenizes embedded JavaScript. Prettier formats JavaScript, JSON, and Markdown; `.stu` examples retain their language-specific formatting.

[src](src) contains the maintained implementation; [main.js](main.js) is the CLI. The root [lexer.js](lexer.js) is a legacy reference prototype. The extension toolchain is generated from the maintained source using `extension:prepare`.

Dependencies, generated toolchain copies, and VSIX packages are ignored by Git. Build a fresh `stulang-v1.vsix` for distribution; older local VSIX files are not version 1.0 release artifacts. No open-source license has been selected.
