# StuLang 1.0 language reference

Examples below use the format **feature = code**. All `stu` blocks demonstrate accepted parser syntax. Only the preview subset documented in the [README](../README.md) can execute in VS Code. Imports, Print, control flow, async, and raw JavaScript examples are syntax examples, not implemented preview features.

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

Headers contain a layout or object type, optional styling expressions, and a final identifier. `!Text` is a property reference. The preview supports Text-Box and Button objects.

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

Raw JavaScript (parser only) =

```stu
JS.Run_JS {
    console.log("Hello from JavaScript");
}:
```

Raw JavaScript is preserved in the AST and tokenized using Acorn. It is not executed or fully syntax-checked.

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
