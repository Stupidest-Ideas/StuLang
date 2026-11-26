# StuLang for VS Code 1.0

Language tools for `.stu` files using View/Object syntax. Requires VS Code 1.85 or newer.

- Syntax highlighting, embedded JavaScript highlighting, and interpolation.
- Snippets, comments, bracket pairs, and indentation.
- Live syntax diagnostics.
- **StuLang: Check Syntax** and **StuLang: Show AST** commands.
- **StuLang: Run File** for an interactive preview.

## Install and run

From the repository root, run `npm ci` and `npm run extension:package`. Select **Extensions: Install from VSIX...** in VS Code and choose `stulang-v1.vsix`. Reload if prompted.

Open a `.stu` file and click the play button, use **StuLang: Run File**, or press **Ctrl+F5** (**Cmd+F5** on macOS). Run again after editing to restart the preview; unsaved changes are included.

The preview supports variables, functions, returns, arithmetic, arrays, `Random.Choice`, named-variable interpolation, views, Text-Box and Button objects, Text properties, and Clicked events. Basic FSA, Default, Rounded, and percentage MS/BMS styling is supported. This is a limited preview; valid syntax does not imply execution support.

The language icon works with compatible themes such as Seti. Other themes may override it.
