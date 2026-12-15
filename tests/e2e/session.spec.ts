import type { BrowserContext, Page } from '@playwright/test';
import { addBookmarks, expect, pick, test, type Seed } from './fixtures';

const sample: Seed[] = [
  { title: '💼 Work', children: [{ title: 'Repos', children: [{ title: 'GitHub', url: 'https://github.com/' }] }] },
  { title: '🏠 Home', children: [] },
];

const tabs = [
  { url: 'https://mail.example/', title: 'Mail', pinned: true },
  { url: 'https://gitlab.com/', title: 'GitLab', pinned: false, active: true },
  { url: 'chrome://settings/', title: 'Settings', pinned: false },
  { url: 'https://svelte.dev/', title: 'Svelte', pinned: false },
];

/**
 * Opens the popup on a window with `tabs`, as the `popup` fixture does for one tab. Browsers
 * only show their permission prompt to a person, so `allow` stands in for the answer.
 */
async function popupWithTabs(context: BrowserContext, dashboard: Page, { allow, granted = false }: { allow: boolean; granted?: boolean }) {
  const page = await context.newPage();
  await page.addInitScript(
    ({ tabs, allow, granted }) => {
      chrome.tabs.query = (async ({ active }: { active?: boolean }) => (active ? tabs.filter((tab) => tab.active) : tabs)) as never;
      chrome.permissions.contains = (async () => granted) as never;
      chrome.permissions.request = (async () => allow) as never;
    },
    { tabs, allow, granted },
  );
  await page.goto(dashboard.url().replace('newtab.html', 'popup.html'));
  return page;
}

/** Titles of the items directly in a folder, as the browser's bookmark manager shows them. */
const childTitles = (page: Page, id: string) =>
  page.evaluate(async (id) => (await chrome.bookmarks.getChildren(id)).map((node) => node.title), id);

test("saves the window's web pages as a category in the chosen space, and the new tab shows it", async ({ context, dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  const page = await popupWithTabs(context, dashboard, { allow: true });
  await page.getByRole('button', { name: 'All tabs' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Release');
  await pick(page, 'Space', 'Home');
  await page.getByRole('button', { name: 'Save tabs' }).click();

  await expect(page.getByRole('status')).toHaveText('Saved Release 2 bookmarks in 🏠 Home');
  const [session] = await dashboard.evaluate(
    async (id) => (await chrome.bookmarks.getChildren(id)).map((node) => node.id),
    ids['🏠 Home']!,
  );
  expect(await childTitles(dashboard, ids['🏠 Home']!)).toEqual(['Release']);
  expect(await childTitles(dashboard, session!)).toEqual(['GitLab', 'Svelte']);
  await dashboard.getByRole('tab', { name: /Home/ }).click();
  await expect(dashboard.getByRole('list', { name: 'Bookmarks in Release' }).getByRole('link')).toHaveText([/GitLab/, /Svelte/]);
});

test('says how many tabs it saves once the permission is granted', async ({ context, dashboard }) => {
  await addBookmarks(dashboard, sample);
  const page = await popupWithTabs(context, dashboard, { allow: true, granted: true });
  await page.getByRole('button', { name: 'All tabs' }).click();
  await expect(page.getByRole('button', { name: 'Save 2 tabs' })).toBeVisible();
});

test('saves nothing when the permission is declined, and says so', async ({ context, dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  const page = await popupWithTabs(context, dashboard, { allow: false });
  await page.getByRole('button', { name: 'All tabs' }).click();
  await page.getByRole('button', { name: 'Save tabs' }).click();
  await expect(page.getByText('Saving all tabs needs permission to read them. Nothing was saved.')).toBeVisible();
  expect(await childTitles(dashboard, ids['💼 Work']!)).toEqual(['Repos']);
  expect(await childTitles(dashboard, ids['🏠 Home']!)).toEqual([]);
});

test('after saving tabs, Go to category opens Chickadee at the new category', async ({ context, dashboard }) => {
  await addBookmarks(dashboard, sample);
  const page = await popupWithTabs(context, dashboard, { allow: true });
  await page.getByRole('button', { name: 'All tabs' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Release');
  await pick(page, 'Space', 'Home');
  await page.getByRole('button', { name: 'Save tabs' }).click();

  const opened = context.waitForEvent('page');
  // A real click can fail when the page closes before Playwright's checks after it finish.
  await page.getByRole('button', { name: 'Go to category' }).dispatchEvent('click');
  const chickadee = await opened;
  await expect(chickadee.getByRole('tab', { name: '🏠 Home' })).toHaveAttribute('aria-selected', 'true');
  await expect(chickadee.locator('.slot[aria-label="Release"]')).toHaveClass(/arrived/);
});

test('opens on Saved after the background script saved the tabs, the first time in Firefox', async ({ context, dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  // What the background script leaves once the browser's permission prompt is allowed.
  await dashboard.evaluate(
    (categoryId) =>
      chrome.storage.session.set({ savedSession: { name: 'Release', place: '🏠 Home', count: 2, categoryId, at: Date.now() } }),
    ids['Repos']!,
  );
  const page = await popupWithTabs(context, dashboard, { allow: true, granted: true });
  await expect(page.getByRole('status')).toHaveText('Saved Release 2 bookmarks in 🏠 Home');
  await expect(page.getByRole('button', { name: 'Go to category' })).toBeVisible();

  // Only once: the next popup shows the form again.
  const again = await popupWithTabs(context, dashboard, { allow: true, granted: true });
  await expect(again.getByRole('button', { name: 'This page' })).toBeVisible();
});

test('Undo removes the saved tabs and shows the form as it was', async ({ context, dashboard }) => {
  const ids = await addBookmarks(dashboard, sample);
  const page = await popupWithTabs(context, dashboard, { allow: true });
  await page.getByRole('button', { name: 'All tabs' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Release');
  await pick(page, 'Space', 'Home');
  await page.getByRole('button', { name: 'Save tabs' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved Release 2 bookmarks in 🏠 Home');
  expect(await childTitles(dashboard, ids['🏠 Home']!)).toEqual(['Release']);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('status')).toHaveText('Action undone. The saved tabs were removed.');
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Release');
  await expect(page.getByRole('combobox', { name: 'Space' })).toHaveValue('🏠 Home');
  await expect(page.getByRole('button', { name: 'All tabs' })).toHaveAttribute('aria-pressed', 'true');
  expect(await childTitles(dashboard, ids['🏠 Home']!)).toEqual([]);
  // The name is free again, so it saves without a taken-name message.
  await page.getByRole('button', { name: 'Save tabs' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved Release 2 bookmarks in 🏠 Home');
  expect(await childTitles(dashboard, ids['🏠 Home']!)).toEqual(['Release']);
});

test('Undo works after the background script saved the tabs, the first time in Firefox', async ({ context, dashboard }) => {
  const ids = await addBookmarks(dashboard, [
    ...sample.slice(0, 1),
    { title: '🏠 Home', children: [{ title: 'Release', children: [{ title: 'GitLab', url: 'https://gitlab.com/' }] }] },
  ]);
  await dashboard.evaluate(
    (categoryId) =>
      chrome.storage.session.set({ savedSession: { name: 'Release', place: '🏠 Home', count: 1, categoryId, at: Date.now() } }),
    ids['Release']!,
  );
  const page = await popupWithTabs(context, dashboard, { allow: true, granted: true });
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Release');
  await expect(page.getByRole('combobox', { name: 'Space' })).toHaveValue('🏠 Home');
  expect(await childTitles(dashboard, ids['🏠 Home']!)).toEqual([]);
});
