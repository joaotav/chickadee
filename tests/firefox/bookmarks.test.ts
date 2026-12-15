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
];

test('shows the bookmarks in the Chickadee folder as spaces, categories and links', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  expect(await firefox.text(by.selectedTab)).toContain('Work');
  await firefox.find(by.heading('Repos'));
  expect(await (await firefox.find(by.link('GitHub'))).getAttribute('href')).toBe('https://github.com/');
});

test('adds a bookmark from + Add bookmark', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(sample);
  await firefox.click(by.button('+ Add bookmark'));
  await firefox.fill(by.field('URL'), 'example.com');
  await firefox.fill(by.field('Title'), 'Example');
  await firefox.click(by.button('Add'));

  expect(await (await firefox.find(by.link('Example'))).getAttribute('href')).toBe('https://example.com/');
  expect(await firefox.childTitles(ids['Repos']!)).toEqual(['GitHub', 'GitLab', 'Codeberg', 'Example']);
});

test('edits a bookmark from its ⋯ menu', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(sample);
  await firefox.hover(by.link('GitLab'));
  await firefox.click(by.button('Actions for GitLab'));
  await firefox.click(by.button('Edit bookmark'));
  await firefox.fill(by.field('Title'), 'GitLab explore');
  await firefox.fill(by.field('URL'), 'https://gitlab.com/explore');
  await firefox.click(by.button('Save'));

  expect(await (await firefox.find(by.link('GitLab explore'))).getAttribute('href')).toBe('https://gitlab.com/explore');
  expect(await firefox.childTitles(ids['Repos']!)).toEqual(['GitHub', 'GitLab explore', 'Codeberg']);
});

test('deletes a bookmark, and Undo puts it back where it was', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(sample);
  await firefox.hover(by.link('GitLab'));
  await firefox.click(by.button('Actions for GitLab'));
  await firefox.click(by.button('Delete'));
  await firefox.expectText(by.toast, 'Deleted “GitLab”');
  await firefox.expectGone(by.link('GitLab'));
  expect(await firefox.childTitles(ids['Repos']!)).toEqual(['GitHub', 'Codeberg']);

  await firefox.click(by.button('Undo'));
  await firefox.expectText(by.toast, 'Restored “GitLab”');
  await firefox.find(by.link('GitLab'));
  expect(await firefox.childTitles(ids['Repos']!)).toEqual(['GitHub', 'GitLab', 'Codeberg']);
});

test('Ctrl+Z undoes a delete while the message offers Undo', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(sample);
  await firefox.hover(by.link('GitHub'));
  await firefox.click(by.button('Actions for GitHub'));
  await firefox.click(by.button('Delete'));
  await firefox.expectText(by.toast, 'Deleted “GitHub”');

  await firefox.press(Key.CONTROL, 'z');
  await firefox.expectText(by.toast, 'Restored “GitHub”');
  expect(await firefox.childTitles(ids['Repos']!)).toEqual(['GitHub', 'GitLab', 'Codeberg']);
});

test('refuses an address that is not a web page', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(sample);
  await firefox.click(by.button('+ Add bookmark'));
  for (const url of ['javascript:alert(1)', 'not a url']) {
    await firefox.fill(by.field('URL'), url);
    await firefox.press(Key.ENTER);
    expect(await (await firefox.find(by.text('Enter a web address, like example.com'))).getAttribute('role')).toBe('alert');
  }
  await firefox.press(Key.ESCAPE);
  await firefox.expectGone(by.field('URL'));
  expect(await firefox.childTitles(ids['Repos']!)).toEqual(['GitHub', 'GitLab', 'Codeberg']);
});

test("creates the Chickadee folder in Other Bookmarks, and the empty page's help names where it is, and Firefox's bookmark manager", async ({
  firefox,
}) => {
  const parent = await firefox.run(async () => {
    const id = (await browser.storage.local.get('workspaceRootId')).workspaceRootId as string;
    const [folder] = await browser.bookmarks.get(id);
    return { title: folder!.title, parentId: folder!.parentId };
  });
  expect(parent).toEqual({ title: 'Chickadee', parentId: 'unfiled_____' });
  await firefox.click(by.button('About your bookmarks and importing'));
  await firefox.find(by.text('Other Bookmarks › Chickadee'));
  await firefox.find(by.text("in Firefox's bookmark manager."));
});
