import { expect } from 'vitest';
import { by, test, type Seed } from './firefox';

// A space with more links than the first batch drawn, so its cards are drawn over a few frames,
// as tests/e2e/big-space.spec.ts checks in Chromium. In Firefox, icons are the ones the popup
// saved, and load lazily as their rows near the screen.
const CATEGORIES = 20;
const LINKS = 25;
const big: Seed[] = [
  { title: 'Small', children: [{ title: 'Inbox', children: [{ title: 'Example', url: 'https://example.com/' }] }] },
  {
    title: 'Big',
    children: Array.from({ length: CATEGORIES }, (_, c) => ({
      title: `Category ${c + 1}`,
      children: Array.from({ length: LINKS }, (_, l) => ({
        title: `Link ${c + 1}.${l + 1}`,
        url: `https://example.com/${c + 1}/${l + 1}`,
      })),
    })),
  },
];

/** A one-pixel PNG, like the data: URLs the popup keeps for icons. */
const ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const linkCount = (firefox: { run: <T>(script: () => T) => Promise<T> }) =>
  firefox.run(() => document.querySelectorAll('li a[href]').length);

test('a big space shows every card and link, and keeps them after a change elsewhere', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(big);
  await firefox.click(by.tab('Big'));
  await firefox.find(by.link('Link 1.1'));
  await firefox.until(async () => (await linkCount(firefox)) === CATEGORIES * LINKS, `${CATEGORIES * LINKS} links`);
  expect((await firefox.driver.findElements(by.css('.slot h2'))).length).toBe(CATEGORIES);

  // A bookmark changed in another space reads the bookmarks again.
  await firefox.run(async (id: string) => browser.bookmarks.update(id, { title: 'Example page' }), ids['Example']);
  await firefox.run(
    async (id: string) => browser.bookmarks.create({ parentId: id, title: 'New', url: 'https://example.org/' }),
    ids['Category 1'],
  );
  await firefox.until(async () => (await linkCount(firefox)) === CATEGORIES * LINKS + 1, `${CATEGORIES * LINKS + 1} links`);
});

test('saved icons are loaded by the time their rows come into view', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(big);
  const last = `Link ${CATEGORIES}.${LINKS}`;
  await firefox.run(
    async (entries: [string, string][]) => browser.storage.local.set(Object.fromEntries(entries)),
    [`Link 1.1`, last].map((title) => [`icon:${ids[title]}`, ICON]),
  );
  await firefox.click(by.tab('Big'));
  const icon = (title: string) => by.css(`li[aria-label="${title}"] img.icon`);
  const loaded = (title: string) =>
    firefox.run((selector: string) => {
      const img = document.querySelector<HTMLImageElement>(selector);
      return img !== null && img.complete && img.naturalWidth > 0;
    }, `li[aria-label="${title}"] img.icon`);

  await firefox.find(icon('Link 1.1'));
  await firefox.until(() => loaded('Link 1.1'), 'the first icon to load');

  await firefox.driver.executeScript('arguments[0].scrollIntoView({ block: "center" })', await firefox.find(by.link(last)));
  // A moment, not the usual wait: an icon that shows up seconds after its row would be a bug.
  await firefox.driver.wait(() => loaded(last), 1000, 'the last icon to load once in view');
});
