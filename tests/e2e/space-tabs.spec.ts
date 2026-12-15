import type { Page } from '@playwright/test';
import { addBookmarks, expect, test, type Seed } from './fixtures';

const spaces: Seed[] = ['💼 Work', 'Home', '📚 Reading list', 'Projects'].map((title) => ({
  title,
  children: [{ title: 'Links', children: [] }],
}));

// The tabs growing or shrinking to make room for the selected one's ⋯ menu.
const resizing = (page: Page) =>
  page.evaluate(
    () => document.getAnimations().filter((animation) => (animation as CSSTransition).transitionProperty === 'padding-right').length,
  );

test('switching spaces resizes the tabs smoothly, with the pill ending over the selected one', async ({ dashboard }) => {
  await addBookmarks(dashboard, spaces);
  const tabs = dashboard.getByRole('tab');
  await expect(tabs).toHaveCount(4);

  await tabs.nth(2).click();
  // The tab that was selected shrinks while the new one grows.
  expect(await resizing(dashboard)).toBe(2);

  await dashboard.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
  const pill = (await dashboard.locator('.indicator').boundingBox())!;
  const tab = (await tabs.nth(2).boundingBox())!;
  expect(Math.abs(pill.x - tab.x)).toBeLessThan(1);
  expect(Math.abs(pill.width - tab.width)).toBeLessThan(1);
});

// Animations that move or resize something. Fading colors aren't motion, so they stay.
const moving = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation) => !['color', 'background-color', 'border-color', 'opacity'].includes((animation as CSSTransition).transitionProperty),
      )
      .map((animation) => (animation as CSSTransition).transitionProperty ?? 'animation'),
  );

test('switching spaces and collapsing cards move nothing when reduced motion is on', async ({ dashboard }) => {
  await dashboard.emulateMedia({ reducedMotion: 'reduce' });
  await addBookmarks(dashboard, spaces);
  await dashboard.getByRole('tab').nth(2).click();
  expect(await moving(dashboard)).toEqual([]);

  await dashboard.getByRole('button', { name: /^Links/ }).click();
  expect(await moving(dashboard)).toEqual([]);
  await dashboard.getByRole('button', { name: /^Links/ }).click();
  expect(await moving(dashboard)).toEqual([]);
});
