import type { Page } from '@playwright/test';
import { addBookmarks, expect, test, type Seed } from './fixtures';

const sample: Seed[] = [
  {
    title: 'Work',
    children: [
      { title: 'Loose link', url: 'https://example.com/loose' },
      { title: 'Repos', children: [{ title: 'GitHub', url: 'https://github.com/' }] },
    ],
  },
];

/** The bookmark as the browser's bookmark manager sees it. */
const bookmark = (page: Page, id: string) => page.evaluate(async (id) => (await chrome.bookmarks.get(id))[0]!, id);

/** Titles of the folders and links directly in a folder, in order. */
const childTitles = (page: Page, id: string) =>
  page.evaluate(async (id) => (await chrome.bookmarks.getChildren(id)).map((node) => node.title), id);

const workspaceId = (page: Page) =>
  page.evaluate(async () => (await chrome.storage.local.get('workspaceRootId')).workspaceRootId as string);

test('creates a space with an icon from the + button', async ({ dashboard }) => {
  await dashboard.getByRole('button', { name: 'New space' }).click();
  const form = dashboard.getByRole('form', { name: 'New space' });
  await form.getByRole('textbox', { name: 'Space name' }).fill('Launch');
  await form.getByRole('button', { name: 'Icon' }).click();
  const picker = form.locator('emoji-picker');
  await picker.locator('input').fill('rocket');
  await picker
    .getByRole('option', { name: /rocket/ })
    .first()
    .click();
  await expect(form.getByRole('button', { name: 'Icon 🚀' })).toBeVisible();
  await form.getByRole('button', { name: 'Save' }).click();

  await expect(form).toBeHidden();
  await expect(dashboard.getByRole('tab', { name: /Launch/ })).toHaveAttribute('aria-selected', 'true');
  expect(await childTitles(dashboard, await workspaceId(dashboard))).toEqual(['🚀 Launch']);
});

test('offers the skin tones of an emoji that has them, using only the emoji shipped with the extension', async ({ context, dashboard }) => {
  const outsideRequests: string[] = [];
  context.on('request', (request) => {
    if (!request.url().startsWith('chrome-extension://')) outsideRequests.push(request.url());
  });
  await dashboard.getByRole('button', { name: 'New space' }).click();
  const form = dashboard.getByRole('form', { name: 'New space' });
  await form.getByRole('button', { name: 'Icon' }).click();
  const picker = form.locator('emoji-picker');
  await picker.locator('input').fill('waving hand');
  await picker
    .getByRole('option', { name: /waving hand/ })
    .first()
    .click();
  const tones = form.getByRole('group', { name: /Skin tone for waving hand/ });
  await expect(tones.getByRole('button')).toHaveText(['👋', '👋🏻', '👋🏼', '👋🏽', '👋🏾', '👋🏿']);
  await tones.getByRole('button', { name: '👋🏽' }).click();
  await expect(picker).toHaveCount(0);
  await form.getByRole('textbox', { name: 'Space name' }).fill('Hello');
  await form.getByRole('textbox', { name: 'Space name' }).press('Enter');
  await expect(dashboard.getByRole('tab', { name: /Hello/ })).toBeVisible();
  expect(await childTitles(dashboard, await workspaceId(dashboard))).toEqual(['👋🏽 Hello']);
  expect(outsideRequests).toEqual([]);
});

test('renames a space and changes its icon, or cancels with Escape', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, [
    { title: '💼 Work', children: [] },
    { title: 'Home', children: [] },
  ]);
  await expect(dashboard.getByRole('tab', { name: /Work/ })).toBeVisible();
  // Only the selected tab has the menu.
  await expect(dashboard.getByRole('button', { name: 'Actions for space Home' })).toHaveCount(0);

  await dashboard.getByRole('button', { name: 'Actions for space Work' }).click();
  await dashboard.getByRole('button', { name: 'Rename' }).click();
  const form = dashboard.getByRole('form', { name: 'Rename space' });
  await expect(form.getByRole('textbox', { name: 'Space name' })).toHaveValue('Work');
  await expect(form.getByRole('button', { name: 'Icon 💼' })).toBeVisible();
  await form.getByRole('textbox', { name: 'Space name' }).fill('Job');
  await dashboard.keyboard.press('Escape');
  await expect(form).toBeHidden();
  expect((await bookmark(dashboard, ids['💼 Work']!)).title).toBe('💼 Work');

  await dashboard.getByRole('button', { name: 'Actions for space Work' }).click();
  await dashboard.getByRole('button', { name: 'Rename' }).click();
  await form.getByRole('textbox', { name: 'Space name' }).fill('Job');
  await form.getByRole('button', { name: 'Icon 💼' }).click();
  await form.getByRole('button', { name: 'No icon' }).click();
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(dashboard.getByRole('tab', { name: 'Job' })).toBeVisible();
  expect((await bookmark(dashboard, ids['💼 Work']!)).title).toBe('Job');
});

test('creates a category and adds links to it', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, [{ title: 'Work', children: [] }]);
  await dashboard.getByRole('button', { name: '+ New category' }).click();
  await dashboard.getByRole('textbox', { name: 'Category name' }).fill('Reading');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('heading', { level: 2 })).toHaveText([/Reading\s*0/]);
  expect(await childTitles(dashboard, ids['Work']!)).toEqual(['Reading']);

  // Without a title, the link is named after its hostname.
  await dashboard.getByRole('button', { name: '+ Add bookmark' }).click();
  await dashboard.getByRole('textbox', { name: 'URL' }).fill('www.example.com/article');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('link', { name: 'example.com' })).toHaveAttribute('href', 'https://www.example.com/article');

  await dashboard.getByRole('button', { name: '+ Add bookmark' }).click();
  await dashboard.getByRole('textbox', { name: 'URL' }).fill('https://svelte.dev/docs');
  await dashboard.getByRole('textbox', { name: 'Title' }).fill('Svelte docs');
  await dashboard.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dashboard.getByRole('link').nth(0)).toHaveAccessibleName('example.com');
  await expect(dashboard.getByRole('link').nth(1)).toHaveAccessibleName('Svelte docs');
});

test('refuses to add an address that is not a web page', async ({ dashboard }) => {
  await addBookmarks(dashboard, [{ title: 'Work', children: [{ title: 'Repos', children: [] }] }]);
  await dashboard.getByRole('button', { name: '+ Add bookmark' }).click();
  // Chrome's address parser escapes spaces in a host name, where the standard refuses it.
  for (const url of ['javascript:alert(1)', 'not a url']) {
    await dashboard.getByRole('textbox', { name: 'URL' }).fill(url);
    await dashboard.keyboard.press('Enter');
    await expect(dashboard.getByText('Enter a web address, like example.com')).toHaveRole('alert');
  }
  await dashboard.keyboard.press('Escape');
  await expect(dashboard.getByRole('textbox', { name: 'URL' })).toBeHidden();
  await expect(dashboard.getByRole('link')).toHaveCount(0);
});

test('renames a category inline, and the bookmark manager shows it', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  await dashboard.getByRole('button', { name: 'Actions for Repos' }).click();
  await dashboard.getByRole('button', { name: 'Rename' }).click();
  await dashboard.getByRole('textbox', { name: 'Category name' }).fill('Code');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('heading', { name: /^Code/ })).toBeVisible();
  expect((await bookmark(dashboard, ids['Repos']!)).title).toBe('Code');
});

/** Opens a link's Edit bookmark form from its ⋯ menu. */
async function editBookmark(page: Page, title: string) {
  await page.getByRole('button', { name: `Actions for ${title}` }).click();
  await page.getByRole('button', { name: 'Edit bookmark' }).click();
}

test("edits a link's title and URL in one go, and the bookmark manager shows it", async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  await editBookmark(dashboard, 'GitHub');
  await expect(dashboard.getByRole('textbox', { name: 'URL' })).toHaveValue('https://github.com/');
  await expect(dashboard.getByRole('textbox', { name: 'Title' })).toHaveValue('GitHub');
  await dashboard.getByRole('textbox', { name: 'URL' }).fill('github.com/sveltejs');
  await dashboard.getByRole('textbox', { name: 'Title' }).fill('Svelte on GitHub');
  await dashboard.getByRole('button', { name: 'Save' }).click();
  await expect(dashboard.getByRole('link', { name: 'Svelte on GitHub' })).toHaveAttribute('href', 'https://github.com/sveltejs');
  expect(await bookmark(dashboard, ids['GitHub']!)).toMatchObject({ title: 'Svelte on GitHub', url: 'https://github.com/sveltejs' });
});

test('a link whose title is cleared goes back to its default title', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  await editBookmark(dashboard, 'GitHub');
  await dashboard.getByRole('textbox', { name: 'Title' }).clear();
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('link', { name: 'github.com' })).toBeVisible();
  expect((await bookmark(dashboard, ids['GitHub']!)).title).toBe('github.com');
});

test('refuses an address that is not a web page, and Escape leaves the link unchanged', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  await editBookmark(dashboard, 'GitHub');
  await dashboard.getByRole('textbox', { name: 'URL' }).fill('mailto:me@example.com');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByText('Enter a web address, like example.com')).toHaveRole('alert');
  await dashboard.keyboard.press('Escape');
  await expect(dashboard.getByRole('textbox', { name: 'URL' })).toBeHidden();
  await expect(dashboard.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/');
  expect((await bookmark(dashboard, ids['GitHub']!)).url).toBe('https://github.com/');
});

test('refuses a space or category name that is already taken', async ({ dashboard }) => {
  const ids = await addBookmarks(dashboard, [
    {
      title: '💼 Work',
      children: [
        { title: 'Repos', children: [] },
        { title: 'Docs', children: [] },
      ],
    },
    { title: 'Home', children: [{ title: 'Repos', children: [] }] },
  ]);
  // A new space can't take another one's name, whatever its icon or letter case.
  await dashboard.getByRole('button', { name: 'New space' }).click();
  const form = dashboard.getByRole('form', { name: 'New space' });
  await form.getByRole('textbox', { name: 'Space name' }).fill('work');
  await expect(form.getByRole('alert')).toHaveText("There's already a space called “Work”");
  await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
  await dashboard.keyboard.press('Escape');

  // Nor can a new or renamed category take the name of another in its space.
  await dashboard.getByRole('button', { name: '+ New category' }).click();
  await dashboard.getByRole('textbox', { name: 'Category name' }).fill('repos');
  await expect(dashboard.getByText("There's already a category called “Repos”")).toHaveRole('alert');
  await expect(dashboard.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
  await dashboard.keyboard.press('Escape');
  await dashboard.getByRole('button', { name: 'Actions for Docs' }).click();
  await dashboard.getByRole('button', { name: 'Rename' }).click();
  await dashboard.getByRole('textbox', { name: 'Category name' }).fill('Repos');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByText("There's already a category called “Repos”")).toHaveRole('alert');
  await dashboard.keyboard.press('Escape');
  expect(await childTitles(dashboard, ids['💼 Work']!)).toEqual(['Repos', 'Docs']);

  // Another space can have a category with the same name.
  await dashboard.getByRole('tab', { name: /Home/ }).click();
  await dashboard.getByRole('button', { name: '+ New category' }).click();
  await dashboard.getByRole('textbox', { name: 'Category name' }).fill('Docs');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('heading', { name: /^Docs/ })).toBeVisible();
  expect(await childTitles(dashboard, ids['Home']!)).toEqual(['Repos', 'Docs']);
});

test('the Unsorted card and tab cannot be renamed', async ({ dashboard }) => {
  await addBookmarks(dashboard, sample);
  await expect(dashboard.getByRole('heading', { name: /^Unsorted/ })).toBeVisible();
  await dashboard.getByRole('button', { name: 'Actions for Unsorted' }).click();
  await expect(dashboard.getByRole('button', { name: 'Open all bookmarks' })).toBeVisible();
  await expect(dashboard.getByRole('button', { name: 'Rename' })).toHaveCount(0);
  await dashboard.keyboard.press('Escape');
  await expect(dashboard.getByRole('button', { name: 'Actions for Loose link' })).toHaveCount(1);

  await addBookmarks(dashboard, [{ title: 'Stray', url: 'https://example.com/stray' }]);
  await dashboard.getByRole('tab', { name: 'Unsorted' }).click();
  await expect(dashboard.getByRole('link', { name: 'Stray' })).toBeVisible();
  await expect(dashboard.getByRole('button', { name: /Actions for space/ })).toHaveCount(0);
  await expect(dashboard.getByRole('button', { name: '+ New category' })).toHaveCount(0);
});

test('the icon picker takes the light look in light themes', async ({ dashboard }) => {
  for (const [theme, look] of [
    ['neutral-dark', 'dark'],
    ['solarized-light', 'light'],
    ['neutral-light', 'light'],
  ]) {
    await dashboard.evaluate((theme) => chrome.storage.sync.set({ settings: { theme } }), theme);
    await expect(dashboard.locator('html')).toHaveAttribute('data-theme', theme!);
    await dashboard.getByRole('button', { name: 'New space' }).click();
    const form = dashboard.getByRole('form', { name: 'New space' });
    await form.getByRole('button', { name: 'Icon' }).click();
    await expect(form.locator('emoji-picker')).toContainClass(look!);
    // The picker covers the form's buttons, so a reload closes it.
    await dashboard.reload();
  }
});
