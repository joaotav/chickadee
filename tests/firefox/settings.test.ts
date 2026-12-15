import { By, Key } from 'selenium-webdriver';
import { expect } from 'vitest';
import { by, test } from './firefox';

const theme = (firefox: { run: <T>(script: () => T) => Promise<T> }) => firefox.run(() => document.documentElement.dataset.theme);

test('a theme chosen in Settings applies at once, and new tabs open with it', async ({ firefox }) => {
  await firefox.click(by.button('Settings'));
  await firefox.click(By.xpath('//label[normalize-space(.)="Dracula"]'));
  await firefox.until(async () => (await theme(firefox)) === 'dracula', 'the Dracula theme');

  await firefox.openNewTab();
  expect(await theme(firefox)).toBe('dracula');
});

// Whatever the window's width: every card starts at the top, or one gap under another card in
// its column (#172).
const stacked = (firefox: { run: <T>(script: () => T) => Promise<T> }) =>
  firefox.run(() => {
    const boxes = [...document.querySelectorAll('.slot')].map((slot) => slot.getBoundingClientRect());
    const top = Math.min(...boxes.map((box) => box.top));
    return boxes.every(
      (box) =>
        Math.abs(box.top - top) < 1 ||
        boxes.some((above) => Math.abs(above.left - box.left) < 1 && Math.abs(above.bottom + 16 - box.top) < 1),
    );
  });

test('Masonry stacks each card under the one above it', async ({ firefox }) => {
  const sizes = [6, 1, 3, 4, 1, 2, 5];
  await firefox.addBookmarks([
    {
      title: 'Work',
      children: sizes.map((count, c) => ({
        title: `Category ${c + 1}`,
        children: Array.from({ length: count }, (_, l) => ({
          title: `Link ${c + 1}.${l + 1}`,
          url: `https://example.com/${c + 1}/${l + 1}`,
        })),
      })),
    },
  ]);
  await firefox.find(by.link('Link 7.5'));
  expect(await stacked(firefox)).toBe(false);

  await firefox.click(by.button('Settings'));
  await firefox.click(By.xpath('//label[normalize-space(.)="Masonry"]'));
  await firefox.press(Key.ESCAPE);
  await firefox.until(() => stacked(firefox), 'cards stacked in columns');
  // Collapsing a card moves the ones under it up.
  await firefox.click(By.xpath(`${by.heading('Category 2').value}//button`));
  await firefox.until(() => stacked(firefox), 'cards stacked after a collapse');
});

test('Masonry shows every card in a space taller than 10,000 pixels', async ({ firefox }) => {
  // One column, so the last card starts far down, where a grid of 1px rows ran out of lines.
  await firefox.driver.manage().window().setRect({ width: 500, height: 800 });
  await firefox.addBookmarks([
    {
      title: 'Work',
      children: [150, 150, 2].map((count, c) => ({
        title: `Category ${c + 1}`,
        children: Array.from({ length: count }, (_, l) => ({
          title: `Link ${c + 1}.${l + 1}`,
          url: `https://example.com/${c + 1}/${l + 1}`,
        })),
      })),
    },
  ]);
  await firefox.run(() => browser.storage.sync.set({ settings: { layout: 'masonry' } }));
  await firefox.find(by.link('Link 3.2'));
  await firefox.until(() => stacked(firefox), 'cards stacked in one column');
  expect(await firefox.run(() => document.querySelector('.slot:nth-child(3)')!.getBoundingClientRect().top + scrollY)).toBeGreaterThan(
    10_000,
  );
});
