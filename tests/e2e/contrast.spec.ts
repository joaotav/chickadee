import type { Locator, Page } from '@playwright/test';
import { addBookmarks, expect, test } from './fixtures';

// WCAG's relative luminance and contrast ratio, for colors like "rgb(250, 244, 237)".
const channels = (color: string) => color.match(/\d+/g)!.slice(0, 3).map(Number);
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: number[], b: number[]) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
};
// Hovering brightens a filled button by 10%, its text included.
const brighten = (rgb: number[]) => rgb.map((value) => Math.min(255, Math.round(value * 1.1)));

async function colors(button: Locator) {
  const style = await button.evaluate((element) => getComputedStyle(element));
  return { text: channels(style.color), fill: channels(style.backgroundColor) };
}

test('filled buttons have readable text in every theme, also while hovered', async ({ dashboard }) => {
  await addBookmarks(dashboard, [
    { title: 'Work', children: [{ title: 'Repos', children: [{ title: 'GitHub', url: 'https://github.com/' }] }] },
  ]);
  // Theme changes fade, and the colors are read straight after each one.
  await dashboard.addStyleTag({ content: '* { transition: none !important; }' });

  await dashboard.getByRole('button', { name: 'Settings' }).click();
  const themes = await dashboard
    .locator('input[name="theme"]')
    .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
  await dashboard.keyboard.press('Escape');
  expect(themes).toContain('rose-pine-dawn');

  // Typing keeps the form open while the question opens.
  await dashboard.getByRole('button', { name: '+ Add bookmark' }).click();
  await dashboard.getByRole('textbox', { name: 'URL' }).fill('example.com');
  await dashboard.getByRole('button', { name: 'Actions for space Work' }).click();
  await dashboard.getByRole('button', { name: 'Delete' }).click();
  const buttons = [
    dashboard.getByRole('button', { name: 'Add', exact: true }),
    dashboard.getByRole('button', { name: 'Delete', exact: true }),
  ];

  for (const theme of themes) {
    await dashboard.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
    for (const button of buttons) {
      const { text, fill } = await colors(button);
      const name = `${await button.textContent()} in ${theme}`;
      expect(contrast(text, fill), name).toBeGreaterThanOrEqual(4.5);
      expect(contrast(brighten(text), brighten(fill)), `${name}, hovered`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

// Each theme's colors as the browser resolves them, mixes included, as [r, g, b] from 0 to 255.
async function themeColors(page: Page, theme: string, names: string[]): Promise<Record<string, number[]>> {
  return page.evaluate(
    ({ theme, names }) => {
      document.documentElement.dataset.theme = theme;
      const probe = document.body.appendChild(document.createElement('span'));
      const read = (name: string) => {
        probe.style.color = `var(--${name})`;
        const color = getComputedStyle(probe).color;
        // Mixed colors come back as "color(srgb 0.1 0.2 0.3)", others as "rgb(25, 51, 76)".
        const numbers = color.match(/[\d.]+/g)!.map(Number);
        return color.startsWith('color(') ? numbers.slice(0, 3).map((value) => Math.round(value * 255)) : numbers.slice(0, 3);
      };
      const colors = Object.fromEntries(names.map((name) => [name, read(name)]));
      probe.remove();
      return colors;
    },
    { theme, names },
  );
}

test('text is readable in every theme, also on highlighted rows', async ({ dashboard }) => {
  await addBookmarks(dashboard, [{ title: 'Work', children: [{ title: 'Repos', children: [] }] }]);
  await dashboard.getByRole('button', { name: 'Settings' }).click();
  const themes = await dashboard
    .locator('input[name="theme"]')
    .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
  await dashboard.keyboard.press('Escape');

  const backgrounds = ['bg', 'bar', 'card', 'row'];
  // Text and the backgrounds it sits on: 4.5:1 for text, 3:1 for icons like the duplicate mark.
  const pairs: [string, string[], number][] = [
    ['fg', [...backgrounds, 'row-hover'], 4.5],
    ['muted', backgrounds, 4.5],
    ['muted-hover', ['row-hover'], 4.5],
    ['accent-text', [...backgrounds, 'row-hover'], 4.5],
    ['danger', ['bg', 'card', 'row', 'danger-tint'], 4.5],
    ['danger', ['row-hover'], 3],
  ];
  const names = [...new Set(pairs.flatMap(([text, on]) => [text, ...on]))];
  for (const theme of themes) {
    const colors = await themeColors(dashboard, theme, names);
    for (const [text, on, minimum] of pairs) {
      for (const background of on) {
        expect(contrast(colors[text]!, colors[background]!), `${text} on ${background} in ${theme}`).toBeGreaterThanOrEqual(minimum);
      }
    }
  }
});

test('a hovered Delete and the selected search result are readable in every theme', async ({ dashboard }) => {
  await addBookmarks(dashboard, [
    { title: 'Work', children: [{ title: 'Repos', children: [{ title: 'GitHub', url: 'https://github.com/' }] }] },
  ]);
  await dashboard.addStyleTag({ content: '* { transition: none !important; }' });
  await dashboard.getByRole('button', { name: 'Settings' }).click();
  const themes = await dashboard
    .locator('input[name="theme"]')
    .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
  await dashboard.keyboard.press('Escape');

  // The text's color, and the nearest background behind it that isn't transparent.
  const pair = (locator: Locator) =>
    locator.evaluate((element) => {
      const parse = (color: string) => {
        const numbers = color.match(/[\d.]+/g)!.map(Number);
        return {
          rgb: color.startsWith('color(') ? numbers.slice(0, 3).map((value) => Math.round(value * 255)) : numbers.slice(0, 3),
          alpha: numbers[3] ?? 1,
        };
      };
      let behind: Element | null = element;
      while (behind && parse(getComputedStyle(behind).backgroundColor).alpha === 0) behind = behind.parentElement;
      return { text: parse(getComputedStyle(element).color).rgb, fill: parse(getComputedStyle(behind!).backgroundColor).rgb };
    });

  await dashboard.getByRole('link', { name: 'GitHub' }).hover();
  await dashboard.getByRole('button', { name: 'Actions for GitHub' }).click();
  const remove = dashboard.getByRole('button', { name: 'Delete' });
  await remove.hover();
  for (const theme of themes) {
    await dashboard.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
    const { text, fill } = await pair(remove);
    expect(contrast(text, fill), `hovered Delete in ${theme}`).toBeGreaterThanOrEqual(4.5);
  }
  await dashboard.keyboard.press('Escape');

  await dashboard.getByRole('combobox', { name: 'Search all spaces' }).fill('git');
  const selected = dashboard.getByRole('option', { selected: true });
  for (const theme of themes) {
    await dashboard.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
    for (const [part, locator] of [
      ['second line', selected.locator('.where')],
      ['match', selected.locator('mark').first()],
    ] as const) {
      const { text, fill } = await pair(locator);
      expect(contrast(text, fill), `selected search result's ${part} in ${theme}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test('text fields stand out in every theme, with a focus ring over their border', async ({ dashboard, popup }) => {
  await addBookmarks(dashboard, [{ title: 'Work', children: [{ title: 'Repos', children: [] }] }]);
  await dashboard.addStyleTag({ content: '* { transition: none !important; }' });
  await dashboard.getByRole('button', { name: 'Settings' }).click();
  const themes = await dashboard
    .locator('input[name="theme"]')
    .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
  await dashboard.keyboard.press('Escape');

  // A field's border and ring, and the nearest background behind the field that isn't transparent.
  const look = (field: Locator) =>
    field.evaluate((element) => {
      const parse = (color: string) => {
        const numbers = color.match(/[\d.]+/g)!.map(Number);
        return {
          rgb: color.startsWith('color(') ? numbers.slice(0, 3).map((value) => Math.round(value * 255)) : numbers.slice(0, 3),
          alpha: numbers[3] ?? 1,
        };
      };
      let behind = element.parentElement;
      while (behind && parse(getComputedStyle(behind).backgroundColor).alpha === 0) behind = behind.parentElement;
      const style = getComputedStyle(element);
      return {
        border: parse(style.borderTopColor).rgb,
        ring:
          style.outlineStyle === 'none'
            ? null
            : { color: parse(style.outlineColor).rgb, width: style.outlineWidth, offset: style.outlineOffset },
        behind: parse(getComputedStyle(behind ?? document.body).backgroundColor).rgb,
      };
    });

  /** Checks each field in every theme, then focuses it and checks its ring. */
  const check = async (page: Page, fields: [string, Locator][]) => {
    for (const theme of themes) {
      await page.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
      for (const [name, field] of fields) {
        const { border, behind } = await look(field);
        expect(contrast(border, behind), `${name}'s border in ${theme}`).toBeGreaterThanOrEqual(3);
      }
    }
    for (const [name, field] of fields) {
      await field.focus();
      const { ring, behind } = await look(field);
      expect(ring && { width: ring.width, offset: ring.offset }, `${name}'s focus ring`).toEqual({ width: '2px', offset: '-1px' });
      expect(contrast(ring!.color, behind), `${name}'s focus ring`).toBeGreaterThanOrEqual(3);
    }
  };

  await dashboard.getByRole('button', { name: '+ Add bookmark' }).click();
  await check(dashboard, [
    ['Search', dashboard.getByRole('combobox', { name: 'Search all spaces' })],
    ['URL', dashboard.getByRole('textbox', { name: 'URL' })],
    ['Title', dashboard.getByRole('textbox', { name: 'Title' })],
  ]);
  await dashboard.keyboard.press('Escape');

  // The space name and its emoji button share one border, which gets the ring while the name
  // field, focused as the form opens, has the focus.
  await dashboard.getByRole('button', { name: 'New space' }).click();
  await check(dashboard, [['Space name', dashboard.getByRole('textbox', { name: 'Space name' }).locator('..')]]);

  const page = await popup({ url: 'https://example.com/', title: 'Example Domain' });
  await page.addStyleTag({ content: '* { transition: none !important; }' });
  await check(page, [
    ['Popup title', page.getByRole('textbox', { name: 'Title' })],
    ['Popup URL', page.getByRole('textbox', { name: 'URL' })],
    ['Popup category', page.getByRole('combobox', { name: 'Category' })],
  ]);
});
