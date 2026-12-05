import { addBookmarks, expect, test, type Seed } from './fixtures';

const sample: Seed[] = [
  {
    title: 'Work',
    children: [
      {
        title: 'Repos',
        children: ['GitHub', 'GitLab', 'Codeberg', 'Sourcehut'].map((title) => ({ title, url: `https://${title.toLowerCase()}.com/` })),
      },
    ],
  },
];

test('a link menu shows above the rows below it from the moment it opens', async ({ dashboard }) => {
  await addBookmarks(dashboard, sample);
  await expect(dashboard.getByRole('link', { name: 'GitHub' })).toBeVisible();

  // Opened before the menu button has faded in, as by a quick click or from the keyboard.
  const covered = await dashboard.evaluate(async () => {
    document.querySelector<HTMLButtonElement>('[aria-label="Actions for GitHub"]')!.click();
    await new Promise(requestAnimationFrame);
    return [...document.querySelectorAll<HTMLElement>('.items button')].some((item) => {
      const box = item.getBoundingClientRect();
      return !item.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    });
  });
  expect(covered).toBe(false);
});
