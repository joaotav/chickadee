import { Key } from 'selenium-webdriver';
import { expect } from 'vitest';
import { by, test, type Seed } from './firefox';

const sample: Seed[] = [
  {
    title: '💼 Work',
    children: [
      {
        title: 'Repos',
        children: [
          { title: 'GitHub', url: 'https://github.com/' },
          { title: 'GitLab', url: 'https://gitlab.com/' },
          { title: 'Codeberg', url: 'https://codeberg.org/' },
        ],
      },
    ],
  },
  { title: 'Home', children: [{ title: 'Media', children: [{ title: 'YouTube', url: 'https://www.youtube.com/' }] }] },
  { title: 'Reading', children: [{ title: 'Articles', children: [] }] },
];

const search = by.field('Search all spaces');
const focused = (firefox: { run: <T>(script: () => T) => Promise<T> }) =>
  firefox.run(() => document.activeElement?.getAttribute('aria-label') ?? null);

test('"/" focuses the search, which finds bookmarks in every space', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await firefox.find(by.link('GitHub'));
  // Firefox has its own "/" shortcut, quick find, which the page has to keep from opening.
  await firefox.click(by.css('main'));
  await firefox.press('/');
  expect(await focused(firefox)).toBe('Search all spaces');

  await firefox.press('tube');
  await firefox.expectText(by.css('[role="option"] .title'), 'YouTube');
  await firefox.expectText(by.css('[role="option"] .where'), 'Home › Media · youtube.com');
  await firefox.press(Key.ESCAPE);
  expect(await (await firefox.find(search)).getAttribute('value')).toBe('');
});

test('number keys switch spaces, except while typing', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await firefox.find(by.link('GitHub'));
  await firefox.click(by.css('main'));
  await firefox.press('3');
  await firefox.expectText(by.selectedTab, 'Reading');
  await firefox.press('2');
  await firefox.expectText(by.selectedTab, 'Home');

  await firefox.click(search);
  await firefox.press('1');
  expect(await (await firefox.find(search)).getAttribute('value')).toBe('1');
  await firefox.expectText(by.selectedTab, 'Home');
});

test('moves a bookmark with the keyboard', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(sample);
  await firefox.find(by.link('Codeberg'));
  await (await firefox.find(by.label('Move GitHub'))).sendKeys(Key.SPACE);
  await firefox.press(Key.ARROW_DOWN);
  await firefox.press(Key.ARROW_DOWN);
  await firefox.press(Key.SPACE);
  await firefox.until(
    async () => (await firefox.childTitles(ids['Repos']!)).join() === 'GitLab,Codeberg,GitHub',
    'GitHub to be last in Repos',
  );
});
