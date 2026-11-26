# StuLang 1.0 language reference

Examples below use the format **feature = code**. All `stu` blocks demonstrate accepted parser syntax. Only the preview subset documented in the [README](../README.md) can execute in VS Code. Imports, Print, control flow, and async examples are syntax examples, not implemented preview features.

## Basic syntax

Names are case-sensitive. Statements end with `:` (or `;`). Arguments and array entries use `;`. Function and object blocks end with `):`; views end with `)::`. Actions use `>` and `<`. Hyphens are allowed in names, so put spaces around subtraction (`a - b`). Parenthesize comparisons using `<` or `>` inside actions.

Print func =

```stu
Print("Hello, StuLang!"):
```

`Print` parses as a function call but has no built-in implementation in the preview.

Comments =

```stu
# A single-line comment
#* A multiline
comment *#
```

Variables and declaration kinds =

```stu
Var Int score = 10:
Var Flo price = 2.5:
Var Str message = "Hello":
Var Bool ready = True:
Con limit = 100:
Set other = score:
Var empty = Null:
```

The parser records `Var`, `Con`, and `Set`; it does not enforce their semantics or types. Type labels are `Int`, `Flo`, `Str`, `Chr`, `Bool`, `Ary`, `Map`, and `Auto`. Omitting the type records `Auto`. Do not rely on constant enforcement in the preview.

Strings and interpolation =

```stu
Var name = "StuLang":
Var greeting = "Hello, **name**!":
Var escaped = "First line\nSecond line":
```

The parser preserves interpolation text; the preview interpolates named variables.

Arrays and maps =

```stu
Var items = [1; 2; 3]:
Var settings = Map("theme" = "dark"; "size" = 12):
Var first = items[0]:
```

Arrays run in the preview; maps and indexed access do not.

Operators =

```stu
Var total = (2 + 3) * 4:
Var power = 2 ** 3:
Var remainder = 10 % 3:
Var allowed = True && Not False:
Var either = True Or False:
score += 1:
score++:
```

Supported parser operators include `+ - * / % **`, `== != < > <= >=`, `&& || Or Not`, assignment `= += -= *= /=`, and postfix `++ --`. Exponentiation and assignment associate right to left. The preview supports only a subset.

## Functions

Function with return =

```stu
Func Add(a; b): (
    Return(a + b):
):
Var result = Add(10; 20):
```

Default parameter =

```stu
Func AddOne(value = 0): (
    Return(value + 1):
):
Var result = AddOne():
```

Import =

```stu
Imp(Random):
```

Imports are parsed but not resolved. The preview's `Random.Choice` special case needs no import.

Async function =

```stu
Async Func Load(): (
    Return(Await Fetch()):
):
```

## Conditions and loops (parser only)

If / Elif / Else =

```stu
If(score > 10) >
    Print("High"):
<
Elif(score == 10) >
    Print("Equal"):
<
Else >
    Print("Low"):
<
```

Repeat =

```stu
Repeat(3) >
    Print("Hello"):
<
```

While =

```stu
While(score < 10) >
    score += 1:
<
```

For =

```stu
For(i; 0; 10; 1) >
    Print(i):
<
```

The parser accepts three or four arguments and requires an identifier first; runtime range behavior is not implemented.

ForEach =

```stu
ForEach(item; items) >
    Print(item):
<
```

Break and Continue =

```stu
Repeat(10) >
    If(score == 5) >
        Break:
    <
    Continue:
<
```

Try / Catch / Finally / Throw =

```stu
Try >
    Throw("Something went wrong"):
<
Catch(error) >
    Print(error):
<
Finally >
    Print("Finished"):
<
```

## Views, objects, and events

Text view (preview supported) =

```stu
View; FSA; Home: (
    Object; Text-Box; MS(70%); Default; Greeting: (
        !Text = "Hello, StuLang!":
    ):
)::
```

Headers contain a layout or object type, optional styling expressions, and a final identifier. `!Text` is a property reference. The preview also supports `Editable-Text-Box`, `SideBar`, `Container`, `NavBar`, `CheckBox`, `Table`, `Table-Row`, `Table-Cell`, `Table-Header`, and `Progress`.

Button and Clicked event (preview supported) =

```stu
Var count = 0:
View; FSA; Counter: (
    Object; Text-Box; Default; Label: (
        !Text = "Count: **count**":
    ):
    Object; Button; BMS(30%); Rounded; Increment: (
        !Text = "Add one":
        ?Clicked >
            count = count + 1:
        <
    ):
)::
```

Named-variable text bindings refresh after a click handler.

Editable text and object properties (preview supported) =

```stu
View; FSA; Home: (
    Object; Editable-Text-Box; ML(20%); Default; Input: (
        !Text = "Type here":
        Set text = User-Text:
        ?Clicked >Set-Var(message; Input; User-Text)<
    ):
    Object; SideBar; Right(10%); Color(grey); Default; Output: (
        !Text = "You Typed **message**":
    ):
)::
```

`!Text` supplies the input's initial value; `Set text = User-Text` keeps `text` updated as the user types. `Set-Var(message; Input; User-Text)` copies the named input's current value into `message` when the event runs. If `message` has no declaration, the preview initializes it to an empty string. In this example, click the input after typing to copy the value. See [interactive.stu](../examples/interactive.stu) for the full example.

## Presets

Object headers accept case-sensitive, built-in presets without imports. Presets stack from left to right; later presets override earlier ones, header modifiers override presets, and explicit properties override both.

```stu
Object; Button; MS(30%); Primary; Rounded; Elevated; Submit: (
    !Text = "Submit":
    !Background = Orange:
    !Radius = 20px:
):
```

The shared registry provides these presets:

- General: `Default`, `Minimal`, `Modern`, `Flat`, `Rounded`, `Pill`, `Outline`, `Glass`, `Soft`, `Custom`.
- Containers: `Card`, `Elevated`, `Bordered`, `Floating`, `Inset`, `Panel`, `Tile`, `Dashboard`, `Widget`, `Section`.
- Buttons: `Primary`, `Secondary`, `Success`, `Danger`, `Warning`, `Dark`, `Light`, `Ghost`, `LinkButton`, `IconButton`.
- Text: `Hero`, `Heading`, `Subheading`, `Paragraph`, `Caption`, `Label`, `Quote`, `Code`, `Highlight`, `Muted`.
- Navigation: `Bar`, `Nav`, `StickyNav`, `FloatingNav`, `SidebarNav`, `Tabs`, `Breadcrumb`, `Menu`, `DropdownMenu`, `Dock`.
- Forms: `StandardInput`, `FilledInput`, `OutlineInput`, `RoundedInput`, `UnderlineInput`, `SearchInput`, `PasswordInput`, `NumberInput`, `Toggle`, `FormGroup`.
- Feedback: `SuccessAlert`, `ErrorAlert`, `WarningAlert`, `InfoAlert`, `Toast`, `Badge`, `Chip`, `Tooltip`, `Skeleton`, `Loading`.
- Effects: `Gradient`, `Neon`, `Glassmorphism`, `Neumorphism`, `Retro`, `Brutalist`, `Cyberpunk`, `Material`, `Metallic`, `Transparent`.
- Data: `DataTable`, `StripedTable`, `CompactTable`, `BorderedTable`, `StatCard`, `Metric`, `ProgressBar`, `CircularProgress`, `Timeline`, `ListItem`.
- Sections: `HeroSection`, `Footer`, `Header`, `Banner`, `PricingCard`, `ProductCard`, `ProfileCard`, `Testimonial`, `Gallery`, `FeatureCard`.

`Custom(Bg="#FF6600"; Round=12px)` adds custom styles at its position in the preset stack. Alternatively, use `Custom` and explicit properties. Styling properties include `Background`, `Color`, `Radius`, `Padding`, `Margin`, `Gap`, `Border`, `Width`, `Height`, `Font-Family`, `Font-Size`, `Font-Weight`, and `Box-Shadow`; the same names can be used as single-argument header modifiers. `Bg` and `Round` are aliases.

Input presets require `Editable-Text-Box`; `Toggle` requires `CheckBox`; table presets require `Table`; progress presets require `Progress`; `IconButton` requires `Button`; and `DropdownMenu` requires `Container`, `SideBar`, or `NavBar`. Unknown or incompatible presets cause an error during preview or compilation. Syntax checking alone does not resolve presets.

`PasswordInput`, `NumberInput`, and `SearchInput` select input types. `DropdownMenu` uses an expandable native disclosure; `Toggle` is a checkbox switch. `Toast` hides after 5 seconds by default; `!Duration` specifies milliseconds. `Progress` accepts `!Value` and `!Max`. `Tooltip` uses the text as a native tooltip, or accepts `!Title`. Loading animations respect reduced-motion preferences.

Random choice (preview supported) =

```stu
Var result = Random.Choice(["Heads"; "Tails"]):
```

Custom condition event (parser only) =

```stu
?Custom_if(score > 10) >
    Print("High score"):
<
```

Async event (parser only) =

```stu
Async ?Clicked >
    Load():
<
```

Timed action (parser only) =

```stu
Time.Wait(1s) >
    Print("Later"):
<
```

Units (parser only outside supported percentage headers) =

```stu
Var width = 100px:
Var delay = 250ms:
Var angle = 90deg:
```

Recognized units are `rem`, `deg`, `px`, `em`, `vh`, `vw`, `ms`, and `s`. Percentage headers such as `MS(70%)` work in the preview.

Raw JavaScript =

```stu
Var message = "Hello":
JS.Run_JS {
    const greeting = message + " from JavaScript";
}:
View; FSA; Home: (
    Object; Text-Box; Label: ( !Text = "**greeting**": ):
)::
```

The preview, `run`, and `compile` execute JavaScript blocks in the browser. JavaScript can read and update visible StuLang variables whose names are valid JavaScript identifiers. Top-level JavaScript declarations in a block are available to subsequent StuLang statements and JavaScript blocks in the same scope; they cannot duplicate another declaration in that scope. JavaScript declarations inside nested blocks remain local; use a top-level declaration to share a value. JavaScript runs with browser APIs and the preview's content security policy, not Node.js APIs. Only run code you trust. A literal `</script` is rejected in JavaScript blocks to keep the generated HTML safe.

## JavaScript API

Parse source =

```js
const { tokenize } = require('./src/lexer');
const { parse } = require('./src/parser');

const source = 'Var score = 2 ** 3:';
const tokens = tokenize(source, { filename: 'example.stu' });
const ast = parse(source, { filename: 'example.stu' });
console.log(tokens, ast);
```

AST nodes have a `type`, location information in `loc`, and node-specific fields. Tokens include line, column, and source offsets. The parser separates syntax from runtime behavior.
