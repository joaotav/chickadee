import { Key } from 'selenium-webdriver';
import { expect } from 'vitest';
import { by, test, type Firefox, type Seed } from './firefox';

// Firefox keeps tags per address, and extensions can't read or set them, so Chickadee must
// leave them alone. Changing a bookmark's URL leaves the tags on the old address, and Undo after
// a delete brings the bookmark back without them; the README says so.

const sample: Seed[] = [
  {
    title: '💼 Work',
    children: [
      {
        title: 'Repos',
        children: [
          { title: 'GitHub', url: 'https://github.com/' },
          { title: 'GitLab', url: 'https://gitlab.com/' },
        ],
      },
      { title: 'Docs', children: [{ title: 'MDN', url: 'https://developer.mozilla.org/' }] },
    ],
  },
  { title: '🏠 Home', children: [{ title: 'Media', children: [{ title: 'YouTube', url: 'https://www.youtube.com/' }] }] },
];

const url = 'https://github.com/';

/** Moves a bookmark with its ⋯ menu's Move to…, to a category, like "🏠 Home › Media". */
async function moveTo(firefox: Firefox, title: string, place: string): Promise<void> {
  // The cards slide into place after the move before, and a click could land on one moving.
  await firefox.settled();
  await firefox.hover(by.link(title));
  await firefox.click(by.button(`Actions for ${title}`));
  await firefox.click(by.button('Move to…'));
  await firefox.fill(by.field('Search places'), place.split(' › ')[1]!);
  await firefox.press(Key.ENTER);
  await firefox.expectText(by.toast, `Moved “${title}” to ${place}`);
}

test("keeps a bookmark's tags when it's renamed or moved", async ({ firefox }) => {
  const ids = await firefox.addBookmarks(sample);
  await firefox.tag(url, ['work', 'code']);

  await firefox.hover(by.link('GitHub'));
  await firefox.click(by.button('Actions for GitHub'));
  await firefox.click(by.button('Edit bookmark'));
  await firefox.fill(by.field('Title'), 'GitHub home');
  await firefox.click(by.button('Save'));
  await firefox.find(by.link('GitHub home'));
  expect(await firefox.tags(url)).toEqual(['code', 'work']);

  await (await firefox.find(by.label('Move GitHub home'))).sendKeys(Key.SPACE);
  await firefox.press(Key.ARROW_DOWN);
  await firefox.press(Key.SPACE);
  await firefox.until(
    async () => (await firefox.childTitles(ids['Repos']!)).join() === 'GitLab,GitHub home',
    'GitHub home to be last in Repos',
  );
  expect(await firefox.tags(url)).toEqual(['code', 'work']);

  await moveTo(firefox, 'GitHub home', '💼 Work › Docs');
  expect(await firefox.childTitles(ids['Docs']!)).toEqual(['MDN', 'GitHub home']);
  expect(await firefox.tags(url)).toEqual(['code', 'work']);

  await moveTo(firefox, 'GitHub home', '🏠 Home › Media');
  expect(await firefox.childTitles(ids['Media']!)).toEqual(['YouTube', 'GitHub home']);
  expect(await firefox.tags(url)).toEqual(['code', 'work']);
});
