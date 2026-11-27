# Changelog

## 1.0.0

Initial version 1.0 release of the current View/Object language tools.

- Lexer, AST parser, and command-line syntax inspection.
- Smart and standard quotes, comments, declarations, expressions, functions, imports, views, objects, events, control-flow syntax, and raw JavaScript syntax.
- VS Code highlighting, embedded JavaScript highlighting, snippets, live diagnostics, Check Syntax, Show AST, and Run File commands.
- Browser preview for variables, functions, returns, expressions, arrays, random choice, views, supported objects, editable text, Clicked/Hovered/Unhovered events, 25 named position anchors, coordinate and grid positioning, presets, properties, and JavaScript blocks.
- CLI `check`, `tokens`, `ast`, `run`, `compile`, and `build` commands; `STU` and `stulang` package binaries.
- Standalone HTML compilation and local-browser preview.
- Hello, calculator, coin-flip, and interactive examples.
- Installation guide and complete language reference.
- Consistent formatting and version 1.0.0 package metadata.

A syntax/runtime feature matrix is documented in `docs/LANGUAGE.md`. A complete general-purpose runtime and semantic validator are not included; browser execution is intentionally limited to the documented preview subset.

# 26.40.0 update

- Fixed text alignment for flex-based presets and normalized CSS keyword values.
- Added typography, sizing, borders, spacing, flex/grid, pointer and visibility properties.
- Implemented object properties, state, positioning, dynamic children, styles, animations,
  external events, reactive bindings, groups, and geometry queries in the shared browser runtime.
- Added an executable object API example, compiler checks, and a browser regression fixture.
- Prepared extension/playground rebuilds while retaining release version 26.40.0.
