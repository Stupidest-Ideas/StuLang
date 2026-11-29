# StuLang for VS Code 26.41.0

Licensed under GPL-3.0-only; see the included LICENSE file. Full corresponding source
and build instructions are available in the
[StuLang release branch](https://github.com/Stupidest-Ideas/StuLang/tree/release/26.41.0-responsive-layouts).

Language tools for `.stu` files using View/Object syntax. Requires VS Code 1.85 or newer.

- Syntax highlighting, embedded JavaScript highlighting, and interpolation.
- Snippets, comments, bracket pairs, and indentation.
- Live syntax diagnostics.
- **StuLang: Check Syntax** to validate the active file.
- **StuLang: Show AST** to open the parsed syntax tree.
- **StuLang: Run File** for an interactive preview.

## Install and run

From the repository root, run `npm ci` and `npm run extension:package`. Select **Extensions: Install from VSIX...** in VS Code and choose `stulang-26.41.0.vsix`. Reload if prompted.

Open a `.stu` file and click the play button, use **StuLang: Run File**, or press **Ctrl+F5** (**Cmd+F5** on macOS). Run again after editing to restart the preview; unsaved changes are included.

The preview supports variables, constants, functions, returns, arithmetic and comparisons, arrays, `Random.Choice`, named-variable interpolation, live `User-Text` bindings, `Set-Var`, and `Clicked`, `Hovered`, and `Unhovered` events. Hover handlers can change an object's visible text while the pointer is over it and restore it on exit.

Supported objects are `Text-Box`, `Button`, `Editable-Text-Box`, `SideBar`, `Container`, `NavBar`, `CheckBox`, `Table`, `Table-Row`, `Table-Cell`, `Table-Header`, and `Progress`. Built-in presets cover general styling, containers, buttons, text, navigation, forms, feedback, effects, data, and sections. Positioning includes the 25 named grid anchors, `XY`, `Offset`, region sizing, `Cell`, `Fill`, `Auto`, `Fixed`, and `Sticky`.

Supported properties include text, placeholders, checkbox state, progress values, duration, tooltip title, and the documented CSS styling registry. Browser JavaScript blocks use `JS.Run_JS`. Valid parser syntax does not guarantee preview execution support; unsupported constructs fail explicitly.

`Navigate("about.stu")` opens another file relative to the current page, including unsaved editor changes. `Navigate.Back()`, `Navigate.Forward()`, `Navigate.Reload()`, `Navigate.NewTab(...)`, and `Navigate.Replace(...)` control preview navigation; HTTP(S) websites open in the default browser.

The language icon works with compatible themes such as Seti. Other themes may override it.
