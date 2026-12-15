import { addBookmarks, expect, test, type Seed } from './fixtures';

const sample: Seed[] = [
  { title: '💼 Work', children: [{ title: 'Repos', children: [{ title: 'GitHub', url: 'https://github.com/' }] }] },
  { title: 'Home', children: [{ title: 'Media', children: [{ title: 'YouTube', url: 'https://www.youtube.com/' }] }] },
  { title: 'Reading', children: [{ title: 'Articles', children: [] }] },
];

test('"/" focuses the search after a click anywhere outside a text field', async ({ dashboard }) => {
  await addBookmarks(dashboard, sample);
  const box = dashboard.getByRole('combobox', { name: 'Search all spaces' });
  const slash = async () => {
    await dashboard.keyboard.press('/');
    await expect(box).toBeFocused();
    await dashboard.keyboard.press('Escape');
    await expect(box).not.toBeFocused();
  };

  // An empty part of the page, a card's empty part, a space tab, the bar.
  await expect(box).toBeVisible();
  await dashboard.mouse.click(5, (dashboard.viewportSize()?.height ?? 600) - 5);
  await slash();
  await dashboard
    .locator('.card')
    .first()
    .click({ position: { x: 5, y: 5 } });
  await slash();
  await dashboard.getByRole('tab', { name: 'Home' }).click();
  await slash();
  await dashboard.locator('header.bar').click({ position: { x: 600, y: 5 } });
  await slash();

  // After a menu was opened and closed.
  await dashboard.getByRole('button', { name: 'Actions for space Home' }).click();
  await dashboard.keyboard.press('Escape');
  await slash();
});

test('number keys switch spaces, except while typing', async ({ dashboard }) => {
  await addBookmarks(dashboard, sample);
  const selected = dashboard.getByRole('tab', { selected: true });
  await expect(selected).toHaveText(/Work/);

  await dashboard.locator('main').click();
  await dashboard.keyboard.press('3');
  await expect(selected).toHaveText('Reading');
  await dashboard.keyboard.press('2');
  await expect(selected).toHaveText('Home');
  await dashboard.keyboard.press('9');
  await expect(selected).toHaveText('Home');

  const box = dashboard.getByRole('combobox', { name: 'Search all spaces' });
  await box.click();
  await dashboard.keyboard.press('1');
  await expect(box).toHaveValue('1');
  await expect(selected).toHaveText('Home');
});

test('Settings shows the keyboard shortcuts in a window', async ({ dashboard }) => {
  await addBookmarks(dashboard, sample);
  await dashboard.getByRole('button', { name: 'Settings' }).click();
  const button = dashboard.getByRole('button', { name: 'Keyboard shortcuts' });
  await button.click();
  const shortcuts = dashboard.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(shortcuts).toBeVisible();

  // The keys don't reach the page behind it.
  await dashboard.keyboard.press('2');
  await expect(dashboard.getByRole('tab', { selected: true })).toHaveText(/Work/);

  // Esc closes only the window, and focus goes back to its button.
  await dashboard.keyboard.press('Escape');
  await expect(shortcuts).toBeHidden();
  await expect(dashboard.getByRole('group', { name: 'Settings' })).toBeVisible();
  await expect(button).toBeFocused();

  // So do a click outside it and its Close button.
  await button.click();
  await dashboard.mouse.click(5, 5);
  await expect(shortcuts).toBeHidden();
  await expect(dashboard.getByRole('group', { name: 'Settings' })).toBeVisible();
  await button.click();
  await shortcuts.getByRole('button', { name: 'Close' }).click();
  await expect(shortcuts).toBeHidden();
  await expect(button).toBeFocused();
});
