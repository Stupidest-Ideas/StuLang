'use strict';
const { test, expect } = require('@playwright/test');
const { parse } = require('../../src/parser');
const { createPreview } = require('../../src/preview');

const profiles = {
  phone_auto: 480,
  ipad_auto: 820,
  small_auto: 1100,
  medium_auto: 1440,
  large_auto: 1920,
};
test('nested profiles fit narrow parents and retain touch-sized controls', async ({
  page,
}) => {
  await page.setContent(
    createPreview(
      parse(`View; FSA; V: (
    Object; Container; Parent: (!Width = 260px:
      Object; Container; tablet_auto; Nested: (!Width = 900px:
        Object; Button; Tap: (!Text = "Tap me":):
        Object; Editable-Text-Box; Entry: ():
      ):
    ):
  )::`),
    ),
  );
  expect(
    (await page.locator('#Nested').boundingBox()).width,
  ).toBeLessThanOrEqual(260);
  for (const id of ['Tap', 'Entry']) {
    const box = await page.locator('#' + id).boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeLessThanOrEqual(260);
  }
});
for (const [profile, cap] of Object.entries(profiles)) {
  test(`${profile} reflows through all five screen sizes`, async ({ page }) => {
    await page.setContent(
      createPreview(
        parse(`View; FSA; ${profile}; V: (
      ${Array.from({ length: 10 }, (_, i) => `Object; Container; Auto; Card; Item${i}: (!Text = "${'longword'.repeat(40)}": !Width = 600px:):`).join('')}
    )::`),
      ),
    );
    for (const width of [375, 768, 1024, 1366, 2560, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.locator('#error')).toHaveText('');
      const result = await page.evaluate(() => {
        const parent = document.getElementById('V').getBoundingClientRect();
        const children = [...document.querySelectorAll('#V > div')].map((e) =>
          e.getBoundingClientRect(),
        );
        return {
          width: parent.width,
          overflow: document.documentElement.scrollWidth > innerWidth,
          inside: children.every(
            (r) => r.left >= parent.left - 1 && r.right <= parent.right + 1,
          ),
          overlaps: children.some((a, i) =>
            children
              .slice(i + 1)
              .some(
                (b) =>
                  a.left < b.right - 1 &&
                  a.right > b.left + 1 &&
                  a.top < b.bottom - 1 &&
                  a.bottom > b.top + 1,
              ),
          ),
          columns: children.filter((r) => Math.abs(r.top - children[0].top) < 1)
            .length,
        };
      });
      expect(result.width).toBeLessThanOrEqual(cap);
      expect(result.overflow).toBe(false);
      expect(result.inside).toBe(true);
      expect(result.overlaps).toBe(false);
      if (width <= 600 || profile === 'phone_auto')
        expect(result.columns).toBe(1);
      if (width === 2560)
        expect(result.columns).toBe(Object.keys(profiles).indexOf(profile) + 1);
    }
  });
}

test('Auto wraps fixed-width children as its parent shrinks', async ({
  page,
}) => {
  await page.setContent(
    createPreview(
      parse(`View; FSA; V: (
    Object; Container; Auto; Row: (!Width = 100%:
      Object; Button; A: (!Text = "First": !Width = 300px:):
      Object; Button; B: (!Text = "Second": !Width = 300px:):
    ):
  )::`),
    ),
  );
  await page.setViewportSize({ width: 1000, height: 800 });
  const first = await page.locator('#A').boundingBox();
  expect((await page.locator('#B').boundingBox()).y).toBe(first.y);
  await page.setViewportSize({ width: 375, height: 800 });
  expect((await page.locator('#B').boundingBox()).y).toBeGreaterThan(
    (await page.locator('#A').boundingBox()).y,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

for (const preset of ['Scroll', 'Scroll-Y', 'Scroll-X']) {
  test(`${preset} supports keyboard and wheel scrolling`, async ({ page }) => {
    const horizontal = preset === 'Scroll-X';
    await page.setContent(
      createPreview(
        parse(`View; FSA; V: (
      Object; Container; ${preset}; Scroller: (!Width = 240px: !Height = 150px:
        ${Array.from({ length: 12 }, (_, i) => `Object; Container; Child${i}: (!Text = "Item ${i}": !Width = 200px: !Height = 80px:):`).join('')}
      ):
    )::`),
      ),
    );
    const scroller = page.locator('#Scroller');
    await scroller.focus();
    await page.keyboard.press(horizontal ? 'ArrowRight' : 'ArrowDown');
    await expect
      .poll(() =>
        scroller.evaluate(
          (e, x) => (x ? e.scrollLeft : e.scrollTop),
          horizontal,
        ),
      )
      .toBeGreaterThan(0);
    await scroller.evaluate((e) => {
      e.scrollTop = 0;
      e.scrollLeft = 0;
    });
    await scroller.hover();
    await page.mouse.wheel(horizontal ? 200 : 0, horizontal ? 0 : 200);
    await expect
      .poll(() =>
        scroller.evaluate(
          (e, x) => (x ? e.scrollLeft : e.scrollTop),
          horizontal,
        ),
      )
      .toBeGreaterThan(0);
  });
}
