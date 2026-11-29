'use strict';

const { test, expect } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { parse } = require('../../src/parser');
const { createPreview } = require('../../src/preview');
const { presets, properties, POSITIONS } = require('../../src/presets');

async function render(page, source) {
  await page.setContent(createPreview(parse(source)));
  await expect(page.locator('#error')).toHaveText('');
}

test('offline playground compiles, displays errors and recovers', async ({
  page,
}) => {
  await page.goto(
    pathToFileURL(path.resolve('dist/playground/index.html')).href,
  );
  const editor = page.locator('.CodeMirror');
  await editor.evaluate((e) => e.CodeMirror.setValue('Var = 1:'));
  await page.getByRole('button', { name: 'Compile', exact: true }).click();
  await expect(page.locator('#Status')).toHaveAttribute('data-error', 'true');
  await editor.evaluate((e) =>
    e.CodeMirror.setValue(
      'View; FSA; V: (Object; Text-Box; Label: (!Text = "Recovered":):)::',
    ),
  );
  await page.getByRole('button', { name: 'Compile', exact: true }).click();
  await expect(
    page
      .frameLocator('iframe[title="Compiled StuLang preview"]')
      .locator('#Label'),
  ).toHaveText('Recovered');
  await page
    .getByRole('button', { name: 'Documentation', exact: true })
    .click();
  await expect(
    page.locator('iframe[title="StuLang documentation"]'),
  ).toBeVisible();
});

test('object commands, properties, bindings, events, animations and geometry', async ({
  page,
}) => {
  await page.goto(
    pathToFileURL(path.resolve('dist/object-api-test.html')).href,
  );
  await expect(page.locator('body')).toHaveAttribute(
    'data-test-status',
    'passed',
  );
  await expect(page.locator('#error')).toHaveText('');
  expect(
    await page.evaluate(() => window.objectTestResults.length),
  ).toBeGreaterThan(120);
});

test('every preset supports explicit and reactive size/color in a real DOM', async ({
  page,
}) => {
  const cases = Object.entries(presets).flatMap(([name, preset]) =>
    (preset.types || ['Container']).map((type) => ({ name, type })),
  );
  await render(
    page,
    `Var width = "240px": Var height = "80px": Var ink = "red": View; FSA; V: (
    ${cases.map(({ name, type }, i) => `Object; ${type}; ${name}; Item${i}: (!Width = "**width**": !Height = "**height**": !Color = "**ink**": !Padding = 0px: !Min-Width = 0px: !Min-Height = 0px: !Max-Width = None: !Max-Height = None:):`).join('\n')}
    Object; Button; Change: (?Clicked > width = "160px": height = "48px": ink = "green": <):
  )::`,
  );
  for (const [width, height, color] of [
    [240, 80, 'rgb(255, 0, 0)'],
    [160, 48, 'rgb(0, 128, 0)'],
  ]) {
    if (width === 160) await page.locator('#Change').dispatchEvent('click');
    const results = await page.evaluate(
      (count) =>
        Array.from({ length: count }, (_, i) => {
          const e = document.getElementById('Item' + i),
            s = getComputedStyle(e);
          return { width: s.width, height: s.height, color: s.color };
        }),
      cases.length,
    );
    results.forEach((result, i) =>
      expect(result, `${cases[i].name} on ${cases[i].type}`).toEqual({
        width: width + 'px',
        height: height + 'px',
        color,
      }),
    );
  }
});

test('all anchors preserve their coordinates during animation', async ({
  page,
}) => {
  await render(
    page,
    `View; FSA; V: (${Object.keys(POSITIONS)
      .map(
        (p, i) =>
          `Object; Container; ${p}; Spin; Item${i}: (!Width = 20px: !Height = 20px:):`,
      )
      .join('')})::`,
  );
  const actual = await page
    .locator('[data-kind="Container"]')
    .evaluateAll((elements) =>
      elements.map((e) => ({
        left: e.style.left,
        top: e.style.top,
        transform: e.style.transform,
      })),
    );
  Object.values(POSITIONS).forEach(({ x, y }, i) =>
    expect(actual[i]).toEqual({
      left: `${x}%`,
      top: `${y}%`,
      transform: `translate(${x ? -x : 0}%, ${y ? -y : 0}%)`,
    }),
  );
});

test('loading preset, progress values, colors and reduced motion', async ({
  page,
}) => {
  await render(
    page,
    `View; FSA; V: (
    Object; Container; Loading; Loader: (!Font-Size = 64px: !Color = Red:):
    Object; Progress; ProgressBar; Bar: (!Value = 50: !Color = Red: !Width = 240px: !Height = 24px:):
    Object; Progress; CircularProgress; Ring: (!Value = 25: !Color = Green:):
  )::`,
  );
  const spinner = await page.locator('#Loader').evaluate((e) => {
    const s = getComputedStyle(e, '::before');
    return {
      width: s.width,
      color: s.borderTopColor,
      animation: s.animationName,
    };
  });
  expect(spinner).toEqual({
    width: '64px',
    color: 'rgb(255, 0, 0)',
    animation: 'stu-spin',
  });
  expect(await page.locator('#Bar').evaluate((e) => e.position)).toBe(0.5);
  await expect(page.locator('#Ring')).toHaveCSS(
    'background-image',
    /rgb\(0, 128, 0\) 25%/,
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(
    await page
      .locator('#Loader')
      .evaluate((e) => getComputedStyle(e, '::before').animationName),
  ).toBe('none');
});

test('circular progress supports Value getters, setters, bindings and Reset', async ({
  page,
}) => {
  await render(
    page,
    `Var progress = 100: View; FSA; V: (
    Object; Progress; CircularProgress; Ring: (!Value = 25: !Max = 200:):
    Object; Button; Change: (?Clicked > Value(Ring; 75): Var current = Value(Ring): Text(Result; current): <):
    Object; Button; Restore: (?Clicked > Reset(Ring): Var current = Value(Ring): Text(Result; current): <):
    Object; Button; BindProgress: (?Clicked > Bind-Value(Ring; progress): Var current = Value(Ring): Text(Result; current): <):
    Object; Text-Box; Result: ():
  )::`,
  );
  await page.locator('#Change').click();
  await expect(page.locator('#Result')).toHaveText('75');
  await expect(page.locator('#Ring')).toHaveAttribute('aria-valuenow', '75');
  await page.locator('#Restore').click();
  await expect(page.locator('#Result')).toHaveText('25');
  await expect(page.locator('#Ring')).toHaveAttribute('aria-valuenow', '25');
  await page.locator('#BindProgress').click();
  await expect(page.locator('#Result')).toHaveText('100');
  await expect(page.locator('#Ring')).toHaveAttribute('aria-valuenow', '100');
});

test('Hide and Show work on flex/grid presets', async ({ page }) => {
  await render(
    page,
    `View; FSA; V: (Object; Container; Bar; Flex: (!Text = "Flex":): Object; Container; Gallery; Grid: (!Text = "Grid":): Object; Button; Reveal: (?Clicked > Show(Flex): Show(Grid): <):):: Hide(Flex): Hide(Grid):`,
  );
  await expect(page.locator('#Flex')).toBeHidden();
  await expect(page.locator('#Grid')).toBeHidden();
  await page.locator('#Reveal').click();
  await expect(page.locator('#Flex')).toBeVisible();
  await expect(page.locator('#Grid')).toBeVisible();
});

test('all hover presets activate and restore on pointer and keyboard focus', async ({
  page,
}) => {
  const hoverPresets = Object.entries(presets).filter(([, p]) => p.hover);
  await render(
    page,
    `View; FSA; V: (${hoverPresets.map(([name], i) => `Object; Button; ${name}; Item${i}: (!Text = "Hover":):`).join('')})::`,
  );
  for (const [i, [, preset]] of hoverPresets.entries()) {
    const element = page.locator('#Item' + i);
    for (const [start, end] of [
      ['mouseenter', 'mouseleave'],
      ['focusin', 'focusout'],
    ]) {
      const before = await element.getAttribute('style');
      await element.dispatchEvent(start);
      const matches = await element.evaluate((e, expected) => {
        const probe = document.createElement('div');
        Object.assign(probe.style, expected);
        return Object.keys(expected).every(
          (key) => e.style[key] === probe.style[key],
        );
      }, preset.hover);
      expect(matches).toBe(true);
      await element.dispatchEvent(end);
      expect(await element.getAttribute('style')).toBe(before);
    }
  }
});

test('all animation presets create animations and honor reduced motion', async ({
  page,
}) => {
  const names = Object.keys(presets).filter(
    (name) => presets[name].style.animation,
  );
  await render(
    page,
    `View; FSA; V: (${names.map((name, i) => `Object; Container; ${name}; Item${i}: (!Text = "Animate":):`).join('')})::`,
  );
  for (let i = 0; i < names.length; i++)
    expect(
      await page
        .locator('#Item' + i)
        .evaluate((e) => getComputedStyle(e).animationName),
      names[i],
    ).not.toBe('none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (let i = 0; i < names.length; i++)
    await expect(page.locator('#Item' + i)).toHaveCSS('animation-name', 'none');
});

test('async events, timed actions, condition edges and native input events refresh bindings', async ({
  page,
}) => {
  await render(
    page,
    `Var count = 0: Var hits = 0: Var message = "waiting":
    ?Custom_if(count > 0) > hits += 1: <
    Async Func Load(): (Await Time.Wait(20ms): Return("done"):):
    View; FSA; V: (
      Object; Button; Go: (Async ?Clicked > message = Await Load(): count += 1: <):
      Object; Text-Box; Result: (!Text = "**message** **hits**":):
      Object; Editable-Text-Box; Input: (?Input > message = "typed": < ?Changed > message = "changed": <):
    )::
    Time.Wait(10ms) > message = "timer": <`,
  );
  await expect(page.locator('#Result')).toHaveText('timer 0');
  await page.locator('#Go').click();
  await expect(page.locator('#Result')).toHaveText('done 1');
  await page.locator('#Go').click();
  await expect(page.locator('#Result')).toHaveText('done 1');
  await page.locator('#Input').fill('hello');
  await expect(page.locator('#Result')).toHaveText('typed 1');
  await page.locator('#Input').dispatchEvent('change');
  await expect(page.locator('#Result')).toHaveText('changed 1');
  await expect(page.locator('#error')).toHaveText('');
});

test('runtime errors are visible for invalid durations, loops, constants and object references', async ({
  page,
}) => {
  for (const [source, error] of [
    ['Time.Wait(-1) > Print("bad"): <', /duration/],
    ['For(i; 0; 2; 0) > Print(i): <', /step/],
    ['Con value = 1: value = 2:', /constant|const/i],
    ['Show(Missing):', /Unknown object/],
    ['Time.Wait(1ms) > Throw("timer failure"): <', /timer failure/],
  ]) {
    await page.goto('about:blank');
    await page.setContent(createPreview(parse(source)));
    await expect(page.locator('#error')).toHaveText(error);
  }
});

for (const file of fs
  .readdirSync(path.resolve('examples'))
  .filter((name) => name.endsWith('.stu'))) {
  test(`example ${file} executes without startup or timed errors`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.install();
    await render(page, fs.readFileSync(path.resolve('examples', file), 'utf8'));
    await page.clock.runFor(8000);
    await expect(page.locator('#error')).toHaveText('');
    expect(errors).toEqual([]);
  });
}

test('every style property is represented in the registry and accepted by headers', async ({
  page,
}) => {
  // The CSS-wide initial keyword is valid for every CSS property, including aliases.
  await render(
    page,
    `View; FSA; V: (${Object.keys(properties)
      .map((p, i) => `Object; Container; ${p}(initial); Item${i}: ():`)
      .join('')})::`,
  );
  const missing = await page.evaluate(
    (registry) =>
      Object.entries(registry)
        .filter(
          ([p, css], i) =>
            document.getElementById('Item' + i).style[css] !== 'initial',
        )
        .map(([p]) => p),
    properties,
  );
  expect(missing).toEqual([]);
});

test('all style properties support body assignments and runtime setters/getters', async ({
  page,
}) => {
  const entries = Object.entries(properties);
  const value = (p) => (p === 'Background-Image' ? 'none' : 'initial');
  await render(
    page,
    `View; FSA; V: (
    ${entries.map(([p], i) => `Object; Container; Body${i}: (!${p} = "${value(p)}":): Object; Container; Command${i}: ():`).join('')}
  )::
  ${entries.map(([p], i) => `${p}(Command${i}; "${value(p)}"): Var result${i} = ${p}(Command${i}): Print(result${i}):`).join('')}`,
  );
  const missing = await page.evaluate(
    (registry) =>
      Object.entries(registry).flatMap(([p, css], i) => {
        const expected = p === 'Background-Image' ? 'none' : 'initial';
        return ['Body', 'Command']
          .filter(
            (prefix) =>
              document.getElementById(prefix + i).style[css] !== expected,
          )
          .map((prefix) => prefix + ': ' + p);
      }),
    properties,
  );
  expect(missing).toEqual([]);
  await expect(page.locator('#app > pre')).toHaveText(
    entries.map(([p]) => value(p)),
  );
});
