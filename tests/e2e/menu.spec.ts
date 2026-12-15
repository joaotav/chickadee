import type { Locator, Page } from '@playwright/test';
import { addBookmarks, expect, test, type Seed } from './fixtures';

const sample: Seed[] = [
  {
    title: 'Work',
    children: [
      {
        title: 'Repos',
        children: ['GitHub', 'GitLab', 'Codeberg', 'Sourcehut'].map((title) => ({ title, url: `https://${title.toLowerCase()}.com/` })),
      },
    ],
  },
];

test('a link menu shows above the rows below it from the moment it opens', async ({ dashboard }) => {
  await addBookmarks(dashboard, sample);
  await expect(dashboard.getByRole('link', { name: 'GitHub' })).toBeVisible();

  // Opened before the menu button has faded in, as by a quick click or from the keyboard.
  const covered = await dashboard.evaluate(async () => {
    document.querySelector<HTMLButtonElement>('[aria-label="Actions for GitHub"]')!.click();
    await new Promise(requestAnimationFrame);
    return [...document.querySelectorAll<HTMLElement>('.items button')].some((item) => {
      const box = item.getBoundingClientRect();
      return !item.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    });
  });
  expect(covered).toBe(false);
});

// A long category, so the page scrolls and a link can sit at the bottom of the window, and
// other spaces with enough categories to make Move to…'s list of places long.
const long: Seed[] = [
  {
    title: 'Work',
    children: [
      {
        title: 'Reading',
        children: Array.from({ length: 30 }, (_, i) => ({ title: `Article ${i + 1}`, url: `https://example.com/${i + 1}` })),
      },
    ],
  },
  ...['Home', 'Study', 'Trips'].map((space) => ({
    title: space,
    children: Array.from({ length: 10 }, (_, i) => ({ title: `${space} ${i + 1}`, children: [] })),
  })),
];

/** Opens a link's ⋯ menu, with the link scrolled to the bottom or middle of the window first. */
async function openMenu(page: Page, title: string, at: 'end' | 'center' = 'end'): Promise<{ button: Locator; menu: Locator }> {
  const link = page.getByRole('link', { name: title, exact: true });
  await link.evaluate((element, block) => element.scrollIntoView({ block }), at);
  await link.hover();
  const button = page.getByRole('button', { name: `Actions for ${title}`, exact: true });
  await button.click();
  return { button, menu: page.locator('.menu.open .items') };
}

async function insideWindow(page: Page, menu: Locator) {
  const box = (await menu.boundingBox())!;
  const height = page.viewportSize()!.height;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
}

test('a menu opens downwards when there is room, and upwards near the bottom of the window', async ({ dashboard }) => {
  await addBookmarks(dashboard, long);
  const first = await openMenu(dashboard, 'Article 1', 'center');
  expect((await first.menu.boundingBox())!.y).toBeGreaterThan((await first.button.boundingBox())!.y);
  await dashboard.keyboard.press('Escape');

  const last = await openMenu(dashboard, 'Article 30');
  const menu = (await last.menu.boundingBox())!;
  expect(menu.y + menu.height).toBeLessThanOrEqual((await last.button.boundingBox())!.y);
  await insideWindow(dashboard, last.menu);
});

test('Move to… near the bottom of the window stays on screen, and scrolls inside itself when the window is short', async ({
  dashboard,
}) => {
  await addBookmarks(dashboard, long);
  let { menu } = await openMenu(dashboard, 'Article 30');
  await dashboard.getByRole('button', { name: 'Move to…' }).click();
  await expect(dashboard.getByRole('textbox', { name: 'Search places' })).toBeFocused();
  await insideWindow(dashboard, menu);
  await dashboard.keyboard.press('Escape');

  // Too tall for the room above and below a link in the middle of a short window.
  await dashboard.setViewportSize({ width: 1280, height: 360 });
  ({ menu } = await openMenu(dashboard, 'Article 15', 'center'));
  await dashboard.getByRole('button', { name: 'Move to…' }).click();
  await insideWindow(dashboard, menu);
  const places = menu.locator('.places');
  expect(await places.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
});
