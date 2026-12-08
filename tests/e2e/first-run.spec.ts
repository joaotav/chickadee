import { expect, test } from './fixtures';

// What someone sees before they have any spaces or categories (#138).

test('the empty page creates the first space, which then asks for a category', async ({ dashboard }) => {
  await expect(dashboard.getByText('Create a space, then add categories to it to organize your bookmarks.')).toBeVisible();
  await dashboard.getByRole('button', { name: 'Create your first space' }).click();
  await dashboard.getByRole('textbox', { name: 'Space name' }).fill('Work');
  await dashboard.keyboard.press('Enter');

  await expect(dashboard.getByRole('tab', { name: 'Work' })).toHaveAttribute('aria-selected', 'true');
  const hint = dashboard.getByText('This space is empty. Add a category to get started.');
  await expect(hint).toBeVisible();
  // The next step has the focus.
  await expect(dashboard.getByRole('button', { name: '+ New category' })).toBeFocused();

  await dashboard.keyboard.press('Enter');
  await dashboard.getByRole('textbox', { name: 'Category name' }).fill('Reading');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('heading', { name: /Reading/ })).toBeVisible();
  await expect(hint).toBeHidden();
});

test('a new space gets the hint and the focus on + New category, not only the first', async ({ dashboard }) => {
  await dashboard.getByRole('button', { name: 'Create your first space' }).click();
  await dashboard.getByRole('textbox', { name: 'Space name' }).fill('Work');
  await dashboard.keyboard.press('Enter');
  await dashboard.getByRole('button', { name: 'New space' }).click();
  await dashboard.getByRole('textbox', { name: 'Space name' }).fill('Home');
  await dashboard.keyboard.press('Enter');
  await expect(dashboard.getByRole('tab', { name: 'Home' })).toHaveAttribute('aria-selected', 'true');
  await expect(dashboard.getByText('This space is empty. Add a category to get started.')).toBeVisible();
  await expect(dashboard.getByRole('button', { name: '+ New category' })).toBeFocused();
});

test('the help window explains where bookmarks are kept, and imports from its button', async ({ dashboard }) => {
  const help = dashboard.getByRole('button', { name: 'About your bookmarks and importing' });
  await help.click();
  const window = dashboard.getByRole('dialog', { name: 'Importing bookmarks' });
  await expect(window).toBeVisible();
  // Chromium reports no brand that tells it apart, so the general name.
  await expect(window).toContainText('Chickadee keeps your bookmarks in Other bookmarks › Chickadee, in your browser\'s bookmark manager.');
  await expect(window.getByRole('heading')).toHaveText([
    'Importing bookmarks',
    'Where Chickadee keeps your bookmarks',
    'Moving existing bookmarks to Chickadee',
    'Importing from another browser or tool',
  ]);

  await dashboard.keyboard.press('Escape');
  await expect(window).toBeHidden();
  await expect(help).toBeFocused();

  await help.click();
  await window.getByRole('button', { name: 'Close' }).click();
  await expect(window).toBeHidden();

  await help.click();
  const chooser = dashboard.waitForEvent('filechooser');
  await window.getByRole('button', { name: 'Import bookmarks' }).click();
  await chooser;
  await expect(window).toBeHidden();
});
