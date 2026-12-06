import type { Page } from '@playwright/test';
import { addBookmarks, expect, test, type Seed } from './fixtures';

const sample: Seed[] = [
  {
    title: '💼 Work',
    children: [
      {
        title: 'Repos',
        children: [
          { title: 'GitHub', url: 'https://github.com/' },
          // A folder inside a category, made in the browser's bookmark manager.
          { title: 'Old', children: [{ title: 'GitLab', url: 'https://gitlab.com/' }] },
          { title: 'Codeberg', url: 'https://codeberg.org/' },
        ],
      },
      { title: 'Docs', children: [{ title: 'MDN', url: 'https://developer.mozilla.org/' }] },
    ],
  },
  { title: 'Home', children: [{ title: 'Media', children: [{ title: 'YouTube', url: 'https://www.youtube.com/' }] }] },
];

/** A folder's contents as nested titles, as the browser's bookmark manager sees them. */
const tree = (page: Page, id: string) =>
  page.evaluate(async (id) => {
    type Node = { title: string; children?: Node[] };
    const shape = (node: Node): unknown => (node.children ? [node.title, node.children.map(shape)] : node.title);
    return shape((await chrome.bookmarks.getSubTree(id))[0]!);
  }, id);

/**
 * Adds the sample and waits until the page shows all of it. The bookmarks reach the page one
 * by one, and a menu opened meanwhile gains items as they do, like "Open all bookmarks" with a
 * category's first bookmark, which moves Delete from under the click.
 */
async function addSample(page: Page): Promise<Record<string, string>> {
  const ids = await addBookmarks(page, sample);
  await expect(page.getByRole('tab')).toHaveText([/Work/, /Home/]);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([/Repos\s*3/, /Docs\s*1/]);
  return ids;
}

const deleteFrom = async (page: Page, menu: string) => {
  await page.getByRole('button', { name: menu }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
};

test('deletes a category with nested links, and undo brings back its structure and collapse state', async ({ dashboard }) => {
  const ids = await addSample(dashboard);
  const before = await tree(dashboard, ids['💼 Work']!);
  await dashboard.getByRole('button', { name: /^Repos/ }).click();
  await expect(dashboard.getByRole('button', { name: /^Repos/ })).toHaveAttribute('aria-expanded', 'false');

  await deleteFrom(dashboard, 'Actions for Repos');
  await expect(dashboard.getByRole('heading', { level: 2 })).toHaveText([/Docs/]);
  await expect(dashboard.getByRole('status')).toHaveText(/Deleted “Repos”/);
  expect(await tree(dashboard, ids['💼 Work']!)).toEqual(['💼 Work', [['Docs', ['MDN']]]]);

  await dashboard.getByRole('button', { name: 'Undo' }).click();
  await expect(dashboard.getByRole('status')).toHaveText(/Restored “Repos”/);
  await expect(dashboard.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await expect(dashboard.getByRole('heading', { level: 2 })).toHaveText([/Repos\s*3/, /Docs/]);
  expect(await tree(dashboard, ids['💼 Work']!)).toEqual(before);
  await expect(dashboard.getByRole('button', { name: /^Repos/ })).toHaveAttribute('aria-expanded', 'false');

  // The restored folders are new bookmarks, so collapse state follows the new IDs.
  await dashboard.getByRole('button', { name: /^Repos/ }).click();
  await expect(dashboard.getByRole('link', { name: 'GitLab' })).toBeVisible();
});

test('deletes a link, and undo puts it back in its place', async ({ dashboard }) => {
  const ids = await addSample(dashboard);
  await deleteFrom(dashboard, 'Actions for GitHub');
  await expect(dashboard.getByRole('link', { name: 'GitHub' })).toHaveCount(0);
  expect(await tree(dashboard, ids['Repos']!)).toEqual(['Repos', [['Old', ['GitLab']], 'Codeberg']]);

  await dashboard.getByRole('button', { name: 'Undo' }).click();
  await expect(dashboard.getByRole('link', { name: 'GitHub' })).toBeVisible();
  await expect(dashboard.getByRole('status')).toHaveText(/Restored “GitHub”/);
  expect(await tree(dashboard, ids['Repos']!)).toEqual(['Repos', ['GitHub', ['Old', ['GitLab']], 'Codeberg']]);
});

test('Ctrl+Z undoes a delete, but not while typing in the search box', async ({ dashboard }) => {
  const ids = await addSample(dashboard);
  await deleteFrom(dashboard, 'Actions for GitHub');
  await expect(dashboard.getByRole('button', { name: 'Undo' })).toBeVisible();

  // There it undoes the typing.
  const search = dashboard.getByRole('combobox', { name: 'Search all spaces' });
  await search.fill('mdn');
  await search.press('ControlOrMeta+z');
  await expect(dashboard.getByRole('button', { name: 'Undo' })).toBeVisible();
  expect(await tree(dashboard, ids['Repos']!)).toEqual(['Repos', [['Old', ['GitLab']], 'Codeberg']]);

  await search.press('Escape');
  await search.press('Escape');
  await dashboard.keyboard.press('ControlOrMeta+z');
  await expect(dashboard.getByRole('link', { name: 'GitHub' })).toBeVisible();
  await expect(dashboard.getByRole('status')).toHaveText(/Restored “GitHub”/);
  expect(await tree(dashboard, ids['Repos']!)).toEqual(['Repos', ['GitHub', ['Old', ['GitLab']], 'Codeberg']]);
});

test("a slow undo's message doesn't take away the Undo of a delete made meanwhile", async ({ dashboard }) => {
  await addSample(dashboard);
  await deleteFrom(dashboard, 'Actions for Repos');
  // Restoring takes a while, as for a category with many bookmarks.
  await dashboard.evaluate(() => {
    const create = chrome.bookmarks.create.bind(chrome.bookmarks);
    chrome.bookmarks.create = (async (details: Parameters<typeof create>[0]) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return create(details);
    }) as never;
  });
  await dashboard.getByRole('button', { name: 'Undo' }).click();
  await deleteFrom(dashboard, 'Actions for MDN');
  await expect(dashboard.getByRole('status')).toHaveText(/Deleted “MDN”/);

  await expect(dashboard.getByRole('heading', { level: 2 })).toHaveText([/Repos\s*3/, /Docs/], { timeout: 10_000 });
  // The undo says it's done just after its last bookmark is back.
  await dashboard.waitForTimeout(300);
  await expect(dashboard.getByRole('status')).toHaveText(/Deleted “MDN”/);
  await expect(dashboard.getByRole('button', { name: 'Undo' })).toBeVisible();
});

test('asks before deleting a space with bookmarks, and undo opens it again', async ({ dashboard }) => {
  await addSample(dashboard);
  await deleteFrom(dashboard, 'Actions for space Work');
  const question = dashboard.getByRole('group', { name: 'Delete space “💼 Work” and its 2 categories (4 bookmarks)?' });
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(question).toBeHidden();
  await expect(dashboard.getByRole('tab')).toHaveText(['Home']);
  await expect(dashboard.getByRole('status')).toHaveText(/Deleted space “💼 Work”/);

  await dashboard.getByRole('button', { name: 'Undo' }).click();
  await expect(dashboard.getByRole('tab')).toHaveText([/💼\s*Work/, /Home/]);
  await expect(dashboard.getByRole('tab', { name: /Work/ })).toHaveAttribute('aria-selected', 'true');
  await expect(dashboard.getByRole('link', { name: 'GitHub' })).toBeVisible();
  await expect(dashboard.getByRole('status')).toHaveText(/Restored space “💼 Work”/);
});

test('keeps the space after Cancel, Escape or a click elsewhere', async ({ dashboard }) => {
  const ids = await addSample(dashboard);
  const before = await tree(dashboard, ids['💼 Work']!);
  const question = dashboard.getByRole('group', { name: /^Delete space “💼 Work”/ });

  await deleteFrom(dashboard, 'Actions for space Work');
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toBeHidden();

  await deleteFrom(dashboard, 'Actions for space Work');
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await dashboard.keyboard.press('Escape');
  await expect(question).toBeHidden();

  await deleteFrom(dashboard, 'Actions for space Work');
  // The page's padding, which nothing covers.
  await dashboard.locator('main').click({ position: { x: 10, y: 10 } });
  await expect(question).toBeHidden();

  await expect(dashboard.getByRole('tab')).toHaveText([/Work/, /Home/]);
  expect(await tree(dashboard, ids['💼 Work']!)).toEqual(before);
});

test('deletes an empty space without asking', async ({ dashboard }) => {
  await addBookmarks(dashboard, [...sample, { title: 'Empty', children: [] }]);
  await dashboard.getByRole('tab', { name: 'Empty' }).click();
  await deleteFrom(dashboard, 'Actions for space Empty');
  await expect(dashboard.getByRole('status')).toHaveText(/Deleted space “Empty”/);
  await expect(dashboard.getByRole('tab')).toHaveText([/Work/, /Home/]);
  await expect(dashboard.getByRole('group', { name: /^Delete space/ })).toHaveCount(0);
});

test('only the most recent delete can be undone', async ({ dashboard }) => {
  await addSample(dashboard);
  await deleteFrom(dashboard, 'Actions for MDN');
  await deleteFrom(dashboard, 'Actions for Codeberg');
  await expect(dashboard.getByRole('status')).toHaveText(/Deleted “Codeberg”/);
  await dashboard.getByRole('button', { name: 'Undo' }).click();
  await expect(dashboard.getByRole('link', { name: 'Codeberg' })).toBeVisible();
  await expect(dashboard.getByRole('link', { name: 'MDN' })).toHaveCount(0);
});

test('a message about a long name stays narrow, cutting the name short', async ({ dashboard }) => {
  const title = `A bookmark with a very long title ${'that keeps going '.repeat(8)}`.trim();
  await addBookmarks(dashboard, [{ title: 'Work', children: [{ title: 'Reading', children: [{ title, url: 'https://example.com/' }] }] }]);
  await dashboard.getByRole('link', { name: /^A bookmark/ }).hover();
  await deleteFrom(dashboard, `Actions for ${title}`);
  const toast = dashboard.getByRole('status');
  await expect(toast).toHaveText(new RegExp(`Deleted “${title}”`));
  expect((await toast.boundingBox())!.width).toBeLessThanOrEqual(480);
  // Hovering shows the whole message.
  await expect(toast.getByText(/^Deleted/)).toHaveAttribute('title', `Deleted “${title}”`);
});
