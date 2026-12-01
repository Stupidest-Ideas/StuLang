# StuLang 26.41.1

StuLang is an experimental language with a Node.js lexer, AST parser, syntax checker, and a VS Code extension with interactive previews.

## Install

### Easy Windows installation (recommended)

1. Download [StuLang-26.41.1-windows-x64.zip](https://github.com/Stupidest-Ideas/StuLang/releases/download/v26.41.1/StuLang-26.41.1-windows-x64.zip).
2. Right-click the ZIP and choose **Extract All**. Open the extracted folder and double-click **Install-StuLang.cmd**.
3. Open a **new terminal** and run `stu --version`. It should print `26.41.1`.

No Node.js, administrator access, or manual PATH editing is required. Run the installer again to reinstall. It checks the download and version before installing into `%LOCALAPPDATA%\StuLang`.

If `stu --version` still reports `1.0.0`, run `where.exe stu` to locate older installations. The new executable is at `%LOCALAPPDATA%\StuLang\stu.exe`; remove the old installation or its PATH entry. For an old npm-linked copy, use `npm.cmd unlink -g stulang`.

You can also download the portable [stu.exe](https://github.com/Stupidest-Ideas/StuLang/releases/download/v26.41.1/stu.exe) and run it directly. Windows builds target 64-bit Windows.

### From source with Node.js

Install [Node.js](https://nodejs.org/) (a current LTS release is recommended; the CLI requires Node.js 18 or newer). Download this repository with GitHub's **Code > Download ZIP** and extract it, or clone it using your repository URL. Open a terminal in the project folder:

```sh
npm ci
node main.js --version
node main.js check examples/hello.stu
```

The version is `26.41.1`. The check command reports `syntax OK`.

To make the `STU` and `stulang` commands available globally, run `npm link` in the project folder. For example, run `STU check examples/hello.stu`.

## Run in VS Code

Requires VS Code 1.85 or newer. Build and install the extension:

```sh
npm run extension:package
code --install-extension stulang-26.41.1.vsix --force
```

Packaging requires internet access and a current Node.js LTS release. If `code` is not available, use **Extensions: Install from VSIX...** in VS Code's Command Palette and select the generated package. Reload VS Code if prompted. If the older local 2.0.0 extension is installed, use `--force` or uninstall it first.

Open [examples/calculator.stu](examples/calculator.stu), then click the editor play button or choose **StuLang: Run File**. Enter two numbers and choose **Add**, **Subtract**, **Multiply**, or **Divide**. The initial values `10` and `20` produce `30` with **Add**. The shortcut is **Ctrl+F5** (**Cmd+F5** on macOS). Run again after editing to restart the preview; unsaved changes are included.

Try [hello.stu](examples/hello.stu), [coinflip.stu](examples/coinflip.stu), and [interactive.stu](examples/interactive.stu) too.

## Documentation links

- [Language reference](docs/LANGUAGE.md): feature names and code examples.
- [Install and run guide](docs/INSTALL.md): detailed commands and troubleshooting.
- [Changelog](CHANGELOG.md): version 26.41.1 release scope.
- [VS Code extension](vscode-extension/README.md): editor support.

## Responsive layouts in 26.41.1

`Auto` now wraps and resizes content more reliably. Use `phone_auto`, `ipad_auto`
(or `tablet_auto`), `small_auto`, `medium_auto`, or `large_auto` on a view or
container for responsive layouts. Add `Scroll`, `Scroll-X`, or `Scroll-Y` for
keyboard-accessible scrolling. See the [layout examples](docs/LANGUAGE.md#responsive-layouts-and-scrolling).

## Alignment, properties, and object commands (26.41.1)

`!Alignment = Center:` now centers text in flex-based styles such as `Bar`.
`!Text-Align` is its alias. Use `MS` or `Center(ObjectName)` to position the
whole object. `!Vertical-Align = Middle:` centers a container's contents vertically.

```stu
View; FSA; Home: (
    Object; Container; Bar; Title: (
        !Text = "Welcome":
        !Alignment = Center:
        !Min-Height = 50px:
    ):
    Object; Button; Primary; PlayButton: (!Text = "Start Game":):
)::
On-Click(PlayButton) >
    Text(PlayButton; "Playing!"):
    Animate(PlayButton; Bounce; 1s):
<
```

The shared browser runtime supports the requested typography, size limits,
border sides, spacing, flex/grid, pointer and visibility properties, plus object
getters/setters, state, positioning, cloning, child management, styles, animations,
external events, reactive bindings, groups, and geometry queries. See the
[complete property and object API reference](docs/LANGUAGE.md#object-api-26400)
for signatures and behavior, and try [object-api.stu](examples/object-api.stu).

After declaring objects, call `Text(PlayButton; "Start Game")` to set a property
or `Var text = Text(PlayButton)` to read it. Commands also work inside functions
and events. Bindings refresh after StuLang event handlers; input value and checkbox
bindings update their variables in both directions.

### Recompile version 26.41.1

```sh
npm run release:prepare
npm run extension:package
code --install-extension stulang-26.41.1.vsix --force
```

`release:prepare` runs the Node regression suite, copies the current compiler and
object runtime into the extension, and rebuilds the offline playground. It also
generates `dist/object-api-test.html`: open it in a browser to run the object API
regressions (an empty error area and `document.body.dataset.testStatus === "passed"`
indicate success). The Node suite compiles this fixture; browser execution checks
the DOM, native controls, animations, events, and geometry. Packaging creates a
fresh VSIX with the same **26.41.1** version. Use `npm run package:win` to rebuild
the Windows executable separately.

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

## What version 26.41.1 supports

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

The shared preview and HTML compiler support Print, conditions, loops, async/await, try/catch/finally, throw, maps, member/indexed access, compound assignment, postfix updates, condition events, and timed actions. Imports support the built-in Random and Time modules; unknown modules report an error. Type annotations remain metadata. JavaScript runs in the browser with the preview's content security policy, not under Node.js. Only run code you trust.

## Development

### Regression tests

`npm test` checks the lexer, parser, all language-reference snippets, operators,
functions, control flow, CLI commands and errors, navigation, compiler output,
presets, bindings, and playground builds. It also generates the browser object API
fixture.

For real DOM checks, use Node.js 20 or newer:

```sh
npm ci
npx playwright install chromium firefox
npm run test:browser
```

The browser suite runs in Chromium and Firefox. It executes the object API
fixture (128 assertions), every registered preset with compatible object types,
reactive size/color overrides, all position anchors, hover/focus and animation
presets, reduced motion, loading/progress, visibility, asynchronous events,
runtime errors, and every example including timed actions. The preset/property
matrices expand automatically when registry entries are added. GitHub Actions
runs the Node suite on Node 18, 20, 22, and 24 and the browser suite on Node 22.

These checks cover the documented feature families; they do not prove every
possible program or combination of presets is correct. Type annotations remain
metadata, as described above. Native VS Code UI and packaged Windows executables
are separate integration surfaces; the suite tests the extension's preview
integration with a VS Code mock and the CLI through Node.

To use an installed Edge browser for the Chromium project on Windows:

```powershell
$env:STU_BROWSER_CHANNEL = 'msedge'
npx playwright test --project=chromium
```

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

Dependencies, generated toolchain copies, and VSIX packages are ignored by Git. Build a fresh `stulang-26.41.1.vsix` for distribution; older local VSIX files are not version 26.41.1 release artifacts.

## License and source code

StuLang is licensed under the GNU General Public License version 3 only
(`GPL-3.0-only`). See [LICENSE](LICENSE) for the full terms. Third-party
dependencies retain their own licenses.

The complete source for this release is on the
[main branch](https://github.com/Stupidest-Ideas/StuLang/tree/main),
including the compiler, runtime, playground, extension, tests, and build scripts.

```sh
git clone --branch main https://github.com/Stupidest-Ideas/StuLang.git
cd StuLang
npm ci
npm run release:prepare
```

### Stackable appearance presets

Combine styles in headers, for example `Object; Container; MS(80%); Bar, Navbar, Rounded; Navigation: (...)`. Styles apply left to right, and positioning stays independent. The [style catalog](docs/LANGUAGE.md#stackable-style-catalog) lists colors, borders, shadows, typography, surfaces, sizes, hover effects, and animations.

### Offline playground and documentation

Run `npm run playground:build`, then open [dist/playground/index.html](dist/playground/index.html).
This single HTML file includes the compiler, syntax editor, preview, and complete documentation;
it works offline and can be copied or shared on its own. Use Documentation and Playground to
switch views, and Download HTML to save your compiled program.

The shell is authored in [playground/playground.stu](playground/playground.stu) and compiled
with the StuLang compiler before the build embeds the editor, browser integration, styles,
and repository guides. Rebuild after changing the source or guides.
