import type { Locator, Page } from '@playwright/test';
import { addBookmarks, expect, test, type Seed } from './fixtures';

// The Masonry layout (#172): cards stack in columns, each right under the one above it.

const links = (name: string, count: number): Seed[] =>
  Array.from({ length: count }, (_, i) => ({ title: `${name} ${i + 1}`, url: `https://example.com/${name.toLowerCase()}/${i + 1}` }));

// Four columns at the test window's width: Alpha is tall, so Epsilon goes under Beta, the
// shortest of the others.
const sample: Seed[] = [
  {
    title: 'Work',
    children: [
      { title: 'Alpha', children: links('Alpha', 6) },
      { title: 'Beta', children: links('Beta', 1) },
      { title: 'Gamma', children: links('Gamma', 3) },
      { title: 'Delta', children: links('Delta', 4) },
      { title: 'Epsilon', children: links('Epsilon', 1) },
    ],
  },
];

const masonry = (page: Page) => page.evaluate(() => chrome.storage.sync.set({ settings: { layout: 'masonry' } }));
const card = (page: Page, name: string) => page.locator('.slot', { has: page.getByRole('heading', { name: new RegExp(`^${name}`) }) });
const box = async (locator: Locator) => (await locator.boundingBox())!;
const bottom = async (locator: Locator) => {
  const { y, height } = await box(locator);
  return y + height;
};

/** Expects `lower` to sit in the same column as `upper`, one gap below it. */
async function expectUnder(lower: Locator, upper: Locator) {
  await expect
    .poll(async () => {
      const [a, b] = [await box(upper), await box(lower)];
      return { x: b.x - a.x, gap: Math.round(b.y - (a.y + a.height)) };
    })
    .toEqual({ x: 0, gap: 16 });
}

test('places each card right under the one above it, also when one changes height', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  const [beta, epsilon] = [card(dashboard, 'Beta'), card(dashboard, 'Epsilon')];
  // In the grid, Epsilon starts a new row below the tallest card.
  await expect.poll(async () => (await box(epsilon)).y > (await bottom(card(dashboard, 'Alpha')))).toBe(true);

  await masonry(dashboard);
  await expect(dashboard.locator('html')).toHaveAttribute('data-layout', 'masonry');
  await expectUnder(epsilon, beta);

  // Collapsing the card above moves it up, and adding a bookmark to it moves it down.
  await dashboard.getByRole('button', { name: /^Beta/ }).click();
  await expectUnder(epsilon, beta);
  await dashboard.getByRole('button', { name: /^Beta/ }).click();
  await addBookmarks(dashboard, links('More', 2), ids['Beta']);
  await expect(beta.getByRole('link')).toHaveCount(3);
  await expectUnder(epsilon, beta);

  // Back to the grid, cards line up in rows again.
  await dashboard.evaluate(() => chrome.storage.sync.set({ settings: { layout: 'grid' } }));
  await expect.poll(async () => (await box(epsilon)).y > (await bottom(card(dashboard, 'Alpha')))).toBe(true);
});

test('Masonry hides Card sizing, which has nothing to change there', async ({ dashboard }) => {
  await dashboard.getByRole('button', { name: 'Settings' }).click();
  const panel = dashboard.getByRole('group', { name: 'Settings', exact: true });
  await expect(panel.getByRole('group', { name: 'Card sizing' })).toBeVisible();
  await panel.getByRole('radio', { name: 'Masonry' }).check();
  await expect(panel.getByRole('group', { name: 'Card sizing' })).toBeHidden();
  await panel.getByRole('radio', { name: 'Grid' }).check();
  await expect(panel.getByRole('group', { name: 'Card sizing' })).toBeVisible();
});

/** Counts cards starting to slide from now on. */
const countSlides = (page: Page) =>
  page.evaluate(() => {
    const counter = window as unknown as { slides: number; counting?: boolean };
    counter.slides = 0;
    if (counter.counting) return;
    counter.counting = true;
    document.addEventListener('transitionrun', (event) => {
      if ((event.target as Element).classList.contains('slot')) counter.slides++;
    });
  });
const slides = (page: Page) => page.evaluate(() => (window as unknown as { slides: number }).slides);
// Long enough for a slide to have started.
const settle = (page: Page) => page.waitForTimeout(300);

test('cards already shown slide to their new place, unless motion is reduced', async ({ dashboard }) => {
  await addBookmarks(dashboard, [...sample, { title: 'Home', children: [{ title: 'Recipes', children: links('Recipes', 2) }] }]);
  const [beta, epsilon] = [card(dashboard, 'Beta'), card(dashboard, 'Epsilon')];
  await expect(epsilon).toBeVisible();
  await countSlides(dashboard);
  // Switching to Masonry places the cards at once.
  await masonry(dashboard);
  await expectUnder(epsilon, beta);
  await settle(dashboard);
  expect(await slides(dashboard)).toBe(0);

  await dashboard.getByRole('button', { name: /^Beta/ }).click();
  await expect.poll(() => slides(dashboard)).toBeGreaterThan(0);
  await expectUnder(epsilon, beta);

  // Deleting a card slides the others into the room it leaves: Epsilon goes up to the top.
  await countSlides(dashboard);
  await card(dashboard, 'Beta').hover();
  await dashboard.getByRole('button', { name: 'Actions for Beta', exact: true }).click();
  await dashboard.getByRole('button', { name: 'Delete' }).click();
  await expect(beta).toHaveCount(0);
  await expect.poll(() => slides(dashboard)).toBeGreaterThan(0);
  await expect.poll(async () => (await box(epsilon)).y).toBe((await box(card(dashboard, 'Alpha'))).y);

  // Another space's cards appear in place.
  await countSlides(dashboard);
  await dashboard.getByRole('tab', { name: 'Home' }).click();
  await expect(card(dashboard, 'Recipes')).toBeVisible();
  await settle(dashboard);
  expect(await slides(dashboard)).toBe(0);

  await dashboard.getByRole('tab', { name: 'Work' }).click();
  await dashboard.emulateMedia({ reducedMotion: 'reduce' });
  await expect(epsilon).toBeVisible();
  await countSlides(dashboard);
  await dashboard.getByRole('button', { name: /^Alpha/ }).click();
  await settle(dashboard);
  expect(await slides(dashboard)).toBe(0);
});
