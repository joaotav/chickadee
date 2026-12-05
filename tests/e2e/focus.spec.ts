import type { Page } from '@playwright/test';
import { addBookmarks, expect, test, type Seed } from './fixtures';

// Keyboard users carry on from near where they were after an action, instead of from the top
// of the page. Each action here is done with the keyboard.

const sample: Seed[] = [
  {
    title: 'Work',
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
  { title: 'Home', children: [{ title: 'Media', children: [{ title: 'YouTube', url: 'https://www.youtube.com/' }] }] },
];

const setup = async (page: Page) => {
  await addBookmarks(page, sample);
  await expect(page.getByRole('link', { name: 'GitHub' })).toBeVisible();
};

/** Opens a ⋯ menu and chooses an item, all with the keyboard. */
const choose = async (page: Page, menu: string, item: string) => {
  await page.getByRole('button', { name: menu }).press('Enter');
  await page.getByRole('button', { name: item, exact: true }).press('Enter');
};

test('deleting a link focuses the next one, or the one before the last', async ({ dashboard }) => {
  await setup(dashboard);
  await choose(dashboard, 'Actions for GitHub', 'Delete');
  await expect(dashboard.getByRole('link', { name: 'GitHub' })).toHaveCount(0);
  await expect(dashboard.getByRole('link', { name: 'GitLab' })).toBeFocused();

  await choose(dashboard, 'Actions for MDN', 'Delete');
  await expect(dashboard.getByRole('link', { name: 'MDN' })).toHaveCount(0);
  await expect(dashboard.getByRole('button', { name: '+ Add bookmark' }).nth(1)).toBeFocused();
});

test('undo focuses what it brought back', async ({ dashboard }) => {
  await setup(dashboard);
  await choose(dashboard, 'Actions for GitLab', 'Delete');
  await expect(dashboard.getByRole('link', { name: 'GitHub' })).toBeFocused();
  await dashboard.getByRole('button', { name: 'Undo' }).press('Enter');
  await expect(dashboard.getByRole('link', { name: 'GitLab' })).toBeFocused();

  await choose(dashboard, 'Actions for Repos', 'Delete');
  await expect(dashboard.getByRole('button', { name: /^Docs/ })).toBeFocused();
  await dashboard.getByRole('button', { name: 'Undo' }).press('Enter');
  await expect(dashboard.getByRole('button', { name: /^Repos/ })).toBeFocused();
});

test('moving a link to another category focuses the next one', async ({ dashboard }) => {
  await setup(dashboard);
  await choose(dashboard, 'Actions for GitHub', 'Move to…');
  await dashboard.getByRole('textbox', { name: 'Search places' }).fill('docs');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('status')).toHaveText(/Moved “GitHub”/);
  await expect(dashboard.getByRole('link', { name: 'GitLab' })).toBeFocused();
});

test('deleting a category focuses the next card, or the one before the last', async ({ dashboard }) => {
  await setup(dashboard);
  await choose(dashboard, 'Actions for Repos', 'Delete');
  await expect(dashboard.getByRole('heading', { level: 2 })).toHaveText([/Docs/]);
  await expect(dashboard.getByRole('button', { name: /^Docs/ })).toBeFocused();

  await choose(dashboard, 'Actions for Docs', 'Delete');
  await expect(dashboard.getByRole('heading', { level: 2 })).toHaveCount(0);
  await expect(dashboard.getByRole('button', { name: '+ New category' })).toBeFocused();
});

test('renaming a category returns focus to its header', async ({ dashboard }) => {
  await setup(dashboard);
  await choose(dashboard, 'Actions for Repos', 'Rename');
  await dashboard.getByRole('textbox', { name: 'Category name' }).fill('Code');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('button', { name: /^Code/ })).toBeFocused();

  await choose(dashboard, 'Actions for Code', 'Rename');
  await dashboard.keyboard.press('Escape');
  await expect(dashboard.getByRole('button', { name: /^Code/ })).toBeFocused();
});

test('adding and editing a bookmark return focus to what opened the form', async ({ dashboard }) => {
  await setup(dashboard);
  const add = dashboard.getByRole('button', { name: '+ Add bookmark' }).first();
  await add.press('Enter');
  await dashboard.getByRole('textbox', { name: 'URL' }).fill('codeberg.org');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('link', { name: 'codeberg.org' })).toBeVisible();
  await expect(add).toBeFocused();

  await choose(dashboard, 'Actions for GitHub', 'Edit bookmark');
  await dashboard.keyboard.press('Escape');
  await expect(dashboard.getByRole('button', { name: 'Actions for GitHub' })).toBeFocused();

  await choose(dashboard, 'Actions for GitHub', 'Edit bookmark');
  await dashboard.getByRole('textbox', { name: 'Title' }).fill('GitHub home');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('button', { name: 'Actions for GitHub home' })).toBeFocused();
});

test('the space forms return focus to the button that opened them', async ({ dashboard }) => {
  await setup(dashboard);
  await dashboard.getByRole('button', { name: 'New space' }).press('Enter');
  await dashboard.keyboard.press('Escape');
  await expect(dashboard.getByRole('button', { name: 'New space' })).toBeFocused();

  await choose(dashboard, 'Actions for space Work', 'Rename');
  await dashboard.getByRole('textbox', { name: 'Space name' }).fill('Job');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('tab', { name: 'Job' })).toBeVisible();
  await expect(dashboard.getByRole('button', { name: 'Actions for space Job' })).toBeFocused();

  await choose(dashboard, 'Actions for space Job', 'Delete');
  await dashboard.keyboard.press('Escape');
  await expect(dashboard.getByRole('button', { name: 'Actions for space Job' })).toBeFocused();

  await choose(dashboard, 'Actions for space Job', 'Delete');
  await dashboard.getByRole('button', { name: 'Delete', exact: true }).press('Enter');
  await expect(dashboard.getByRole('tab', { name: 'Home' })).toHaveAttribute('aria-selected', 'true');
  await expect(dashboard.getByRole('tab', { name: 'Home' })).toBeFocused();
});

test('a menu closes when focus leaves it', async ({ dashboard }) => {
  await setup(dashboard);
  await dashboard.getByRole('button', { name: 'Actions for MDN' }).press('Enter');
  await expect(dashboard.getByRole('button', { name: 'Edit bookmark' })).toBeVisible();
  // Past Edit bookmark, Move to… and Delete, to the next card's + Add bookmark.
  for (let i = 0; i < 4; i++) await dashboard.keyboard.press('Tab');
  await expect(dashboard.getByRole('button', { name: 'Edit bookmark' })).toBeHidden();
});
