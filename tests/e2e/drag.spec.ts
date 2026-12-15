import type { Locator, Page } from '@playwright/test';
import { addBookmarks, expect, test, type Seed } from './fixtures';

const sample: Seed[] = [
  {
    title: 'Work',
    children: [
      {
        title: 'Repos',
        children: [
          { title: 'GitHub', url: 'https://github.com/' },
          { title: 'GitLab', url: 'https://gitlab.com/' },
          { title: 'Codeberg', url: 'https://codeberg.org/' },
        ],
      },
      { title: 'Docs', children: [{ title: 'MDN', url: 'https://developer.mozilla.org/' }] },
      { title: 'Empty', children: [] },
    ],
  },
];

/** Titles of the folders and links directly in a folder, as the browser's bookmark manager shows them. */
const childTitles = (page: Page, id: string) =>
  page.evaluate(async (id) => (await chrome.bookmarks.getChildren(id)).map((node) => node.title), id);

/** Expects a card to show these links, in order. A link's text starts with its title, then its hidden URL. */
const expectLinks = (page: Page, card: string, titles: string[]) =>
  expect(page.getByRole('list', { name: `Bookmarks in ${card}` }).getByRole('link')).toHaveText(
    titles.map((title) => new RegExp(`^\\s*${title}`)),
  );

/** Presses `handle` and moves the pointer in small steps to a point on `target`, then lets go. */
async function drag(page: Page, handle: Locator, target: Locator, { y = 0.5 } = {}) {
  await handle.hover();
  const from = (await handle.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  const x = to.x + to.width / 2;
  await page.mouse.move(x, to.y + to.height * y, { steps: 15 });
  // Other items slide aside while the drag goes on. A last small move once they've settled
  // makes the drop spot match what's under the pointer, as it does for a person.
  await page.waitForTimeout(200);
  await page.mouse.move(x, to.y + to.height * y + 1);
  await page.mouse.up();
}

const row = (page: Page, name: string) => page.getByRole('listitem', { name });
/** A link, which the pointer drags it by. Its grip is only for the keyboard. */
const link = (page: Page, name: string) => page.getByRole('link', { name: new RegExp(`^${name}`) });
const grip = (page: Page, name: string) => page.getByRole('button', { name: `Move ${name}` });
/** A category's header, which the pointer drags it by. Its grip is only for the keyboard. */
const header = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });

test('moves a link down and up within its category, then into another one', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);

  await drag(dashboard, link(dashboard, 'GitHub'), row(dashboard, 'Codeberg'));
  await expectLinks(dashboard, 'Repos', ['GitLab', 'Codeberg', 'GitHub']);
  await expect.poll(() => childTitles(dashboard, ids['Repos']!)).toEqual(['GitLab', 'Codeberg', 'GitHub']);

  await drag(dashboard, link(dashboard, 'GitHub'), row(dashboard, 'GitLab'));
  await expectLinks(dashboard, 'Repos', ['GitHub', 'GitLab', 'Codeberg']);
  await expect.poll(() => childTitles(dashboard, ids['Repos']!)).toEqual(['GitHub', 'GitLab', 'Codeberg']);

  await drag(dashboard, link(dashboard, 'GitLab'), row(dashboard, 'MDN'), { y: 0.25 });
  await expectLinks(dashboard, 'Repos', ['GitHub', 'Codeberg']);
  await expectLinks(dashboard, 'Docs', ['GitLab', 'MDN']);
  await expect.poll(() => childTitles(dashboard, ids['Docs']!)).toEqual(['GitLab', 'MDN']);
});

test('drops a link into an empty category', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  await drag(dashboard, link(dashboard, 'MDN'), dashboard.getByRole('list', { name: 'Bookmarks in Empty' }));
  await expectLinks(dashboard, 'Empty', ['MDN']);
  await expect(dashboard.getByText('No bookmarks yet')).toBeVisible();
  await expect.poll(() => childTitles(dashboard, ids['Empty']!)).toEqual(['MDN']);
  expect(await childTitles(dashboard, ids['Docs']!)).toEqual([]);
});

test('a click still opens a link, and its ⋯ button opens the menu instead of dragging', async ({ context, dashboard }) => {
  await context.route(/^https?:/, (route) => route.fulfill({ body: 'ok', contentType: 'text/plain' }));
  await addBookmarks(dashboard, sample);
  await link(dashboard, 'GitHub').hover();
  await dashboard.getByRole('button', { name: 'Actions for GitHub' }).click();
  await expect(dashboard.getByRole('button', { name: 'Edit bookmark' })).toBeVisible();
  await dashboard.keyboard.press('Escape');

  await link(dashboard, 'GitLab').click();
  await expect(dashboard).toHaveURL('https://gitlab.com/');
});

test('Ctrl+Click or a middle click opens a link in a new tab, and Chickadee stays', async ({ context, dashboard }) => {
  await context.route(/^https?:/, (route) => route.fulfill({ body: 'ok', contentType: 'text/plain' }));
  await addBookmarks(dashboard, sample);
  // Counted rather than read: a tab the browser opens itself can load before the route above
  // reaches it, and then shows wherever the real site redirects.
  const tabs = () => context.pages().length;
  const before = tabs();

  await link(dashboard, 'GitHub').click({ modifiers: ['ControlOrMeta'] });
  await expect.poll(tabs).toBe(before + 1);
  await link(dashboard, 'GitLab').click({ button: 'middle' });
  await expect.poll(tabs).toBe(before + 2);
  expect(new URL(dashboard.url()).pathname).toBe('/newtab.html');
});

test('moves a link with the keyboard', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  // The bookmarks are added one by one, so wait until the page has all of them.
  await expectLinks(dashboard, 'Repos', ['GitHub', 'GitLab', 'Codeberg']);
  await grip(dashboard, 'GitHub').focus();
  await dashboard.keyboard.press('Space');
  await dashboard.keyboard.press('ArrowDown');
  await dashboard.keyboard.press('ArrowDown');
  await dashboard.keyboard.press('Space');
  await expectLinks(dashboard, 'Repos', ['GitLab', 'Codeberg', 'GitHub']);
  await expect.poll(() => childTitles(dashboard, ids['Repos']!)).toEqual(['GitLab', 'Codeberg', 'GitHub']);
});

/** Expects the active space to show these cards, in order. */
const expectCards = (page: Page, titles: string[]) =>
  expect(page.getByRole('heading', { level: 2 })).toHaveText(titles.map((title) => new RegExp(`^\\s*${title}`)));

test('moves a category, and Unsorted stays first', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  await addBookmarks(dashboard, [{ title: 'Loose', url: 'https://example.com/' }], ids['Work']);
  await expectCards(dashboard, ['Unsorted', 'Repos', 'Docs', 'Empty']);

  await drag(dashboard, header(dashboard, 'Repos'), dashboard.getByRole('heading', { name: /^Empty/ }));
  await expectCards(dashboard, ['Unsorted', 'Docs', 'Empty', 'Repos']);
  // Dragging by the header doesn't count as a click, so the card stays open.
  await expect(header(dashboard, 'Repos')).toHaveAttribute('aria-expanded', 'true');
  // The last category goes to the end of the space's folder, after the loose links.
  await expect.poll(() => childTitles(dashboard, ids['Work']!)).toEqual(['Docs', 'Empty', 'Loose', 'Repos']);

  // Dropped before Unsorted, it becomes the first category.
  await drag(dashboard, header(dashboard, 'Empty'), dashboard.getByRole('heading', { name: /^Unsorted/ }));
  await expectCards(dashboard, ['Unsorted', 'Empty', 'Docs', 'Repos']);
  await expect.poll(() => childTitles(dashboard, ids['Work']!)).toEqual(['Empty', 'Docs', 'Loose', 'Repos']);
});

test('moves a category with the keyboard', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  await expectCards(dashboard, ['Repos', 'Docs', 'Empty']);
  await grip(dashboard, 'Docs').focus();
  await dashboard.keyboard.press('Space');
  await dashboard.keyboard.press('ArrowLeft');
  await dashboard.keyboard.press('Space');
  await expectCards(dashboard, ['Docs', 'Repos', 'Empty']);
  await expect.poll(() => childTitles(dashboard, ids['Work']!)).toEqual(['Docs', 'Repos', 'Empty']);
});

test('moves a category in the Masonry layout, by pointer and keyboard', async ({ dashboard }) => {
  // Repos is tall, so Notes sits under Docs in the second column.
  const ids = await addBookmarks(dashboard, [
    {
      title: 'Work',
      children: [
        ...sample[0]!.children!.slice(0, 2),
        {
          title: 'Tools',
          children: [
            { title: 'Regex', url: 'https://regex101.com/' },
            { title: 'JSON', url: 'https://jsonlint.com/' },
          ],
        },
        {
          title: 'Mail',
          children: [
            { title: 'Inbox', url: 'https://mail.example.com/' },
            { title: 'Sent', url: 'https://mail.example.com/sent' },
          ],
        },
        { title: 'Notes', children: [{ title: 'Ideas', url: 'https://notes.example.com/' }] },
      ],
    },
  ]);
  await dashboard.evaluate(() => chrome.storage.sync.set({ settings: { layout: 'masonry' } }));
  await expect(dashboard.locator('html')).toHaveAttribute('data-layout', 'masonry');
  await expectCards(dashboard, ['Repos', 'Docs', 'Tools', 'Mail', 'Notes']);

  await drag(dashboard, header(dashboard, 'Notes'), dashboard.getByRole('heading', { name: /^Repos/ }));
  await expectCards(dashboard, ['Notes', 'Repos', 'Docs', 'Tools', 'Mail']);
  await expect.poll(() => childTitles(dashboard, ids['Work']!)).toEqual(['Notes', 'Repos', 'Docs', 'Tools', 'Mail']);

  await grip(dashboard, 'Notes').focus();
  await dashboard.keyboard.press('Space');
  await dashboard.keyboard.press('ArrowRight');
  await dashboard.keyboard.press('Space');
  await expectCards(dashboard, ['Repos', 'Notes', 'Docs', 'Tools', 'Mail']);
  await expect.poll(() => childTitles(dashboard, ids['Work']!)).toEqual(['Repos', 'Notes', 'Docs', 'Tools', 'Mail']);
});

const spaces: Seed[] = [
  { title: 'Work', children: [] },
  { title: 'Home', children: [] },
  { title: 'Study', children: [] },
  { title: 'Loose', url: 'https://example.com/' },
];

const workspaceTitles = async (page: Page) =>
  childTitles(page, await page.evaluate(async () => (await chrome.storage.local.get('workspaceRootId')).workspaceRootId as string));

test('moves a space tab, and Unsorted stays last', async ({ dashboard }) => {
  await addBookmarks(dashboard, spaces);
  const tab = (name: string) => dashboard.getByRole('tab', { name });
  await expect(dashboard.getByRole('tab')).toHaveText([/Work/, /Home/, /Study/, /Unsorted/]);

  await drag(dashboard, tab('Study'), tab('Work'));
  await expect(dashboard.getByRole('tab')).toHaveText([/Study/, /Work/, /Home/, /Unsorted/]);
  await expect.poll(() => workspaceTitles(dashboard)).toEqual(['Study', 'Work', 'Home', 'Loose']);

  await drag(dashboard, tab('Study'), tab('Home'));
  await expect(dashboard.getByRole('tab')).toHaveText([/Work/, /Home/, /Study/, /Unsorted/]);
  await expect.poll(() => workspaceTitles(dashboard)).toEqual(['Work', 'Home', 'Loose', 'Study']);
});

test('moves a space tab with the keyboard, while Enter still selects', async ({ dashboard }) => {
  await addBookmarks(dashboard, spaces);
  const tab = (name: string) => dashboard.getByRole('tab', { name });
  await expect(dashboard.getByRole('tab')).toHaveText([/Work/, /Home/, /Study/, /Unsorted/]);
  await tab('Home').focus();
  await dashboard.keyboard.press('Enter');
  await expect(tab('Home')).toHaveAttribute('aria-selected', 'true');

  await dashboard.keyboard.press('Space');
  await dashboard.keyboard.press('ArrowRight');
  await dashboard.keyboard.press('Space');
  await expect(dashboard.getByRole('tab')).toHaveText([/Work/, /Study/, /Home/, /Unsorted/]);
  await expect.poll(() => workspaceTitles(dashboard)).toEqual(['Work', 'Study', 'Loose', 'Home']);
  await expect(tab('Home')).toHaveAttribute('aria-selected', 'true');
});
