import { By, Key } from 'selenium-webdriver';
import { expect } from 'vitest';
import { by, test, type Firefox, type Seed } from './firefox';

// Keyboard users carry on from near where they were after an action, instead of from the top
// of the page, as tests/e2e/focus.spec.ts checks in Chromium. Each action here is done with
// the keyboard.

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

/** A category's header button, which folds the card. */
const header = (name: string) => By.xpath(`//h2[.//*[normalize-space(.)="${name}"]]//button`);
/** The nth + Add bookmark on the page, counting from 1. */
const addBookmark = (nth: number) => By.xpath(`(//button[normalize-space(.)="+ Add bookmark"])[${nth}]`);

/** Waits until an element has the focus, and checks it shows the focus ring. */
async function expectFocused(firefox: Firefox, locator: By): Promise<void> {
  await firefox.expectFocused(locator);
  expect(await firefox.run(() => document.activeElement?.matches(':focus-visible'))).toBe(true);
}

/** Presses a key on an element, which focuses it first. */
async function pressOn(firefox: Firefox, locator: By, key: string): Promise<void> {
  await (await firefox.find(locator)).sendKeys(key);
}

/** Opens a ⋯ menu and chooses an item, all with the keyboard. */
async function choose(firefox: Firefox, menu: string, item: string): Promise<void> {
  await pressOn(firefox, by.button(menu), Key.ENTER);
  await pressOn(firefox, by.button(item), Key.ENTER);
}

test('deleting a link focuses the next one, or the one before the last', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await choose(firefox, 'Actions for GitHub', 'Delete');
  await firefox.expectGone(by.link('GitHub'));
  await expectFocused(firefox, by.link('GitLab'));

  await choose(firefox, 'Actions for MDN', 'Delete');
  await firefox.expectGone(by.link('MDN'));
  await expectFocused(firefox, addBookmark(2));
});

test('undo focuses what it brought back', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await choose(firefox, 'Actions for GitLab', 'Delete');
  await expectFocused(firefox, by.link('GitHub'));
  await pressOn(firefox, by.button('Undo'), Key.ENTER);
  await expectFocused(firefox, by.link('GitLab'));

  await choose(firefox, 'Actions for Repos', 'Delete');
  await expectFocused(firefox, header('Docs'));
  await pressOn(firefox, by.button('Undo'), Key.ENTER);
  await expectFocused(firefox, header('Repos'));
});

test('moving a link to another category focuses the next one, and Enter opens nothing', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await choose(firefox, 'Actions for GitHub', 'Move to…');
  await firefox.fill(by.field('Search places'), 'docs');
  await firefox.press(Key.ENTER);
  await firefox.expectText(by.toast, 'Moved “GitHub” to Work › Docs');
  await expectFocused(firefox, by.link('GitLab'));
  await firefox.find(by.css('header.bar'));
});

test('deleting a category focuses the next card, or + New category after the last', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await choose(firefox, 'Actions for Repos', 'Delete');
  await firefox.expectGone(by.heading('Repos'));
  await expectFocused(firefox, header('Docs'));

  await choose(firefox, 'Actions for Docs', 'Delete');
  await firefox.expectGone(by.heading('Docs'));
  await expectFocused(firefox, by.button('+ New category'));
});

test('renaming a category returns focus to its header', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await choose(firefox, 'Actions for Repos', 'Rename');
  // Typed over the name rather than with fill, whose clearing takes the focus away, which saves the name.
  await expectFocused(firefox, by.field('Category name'));
  await firefox.press(Key.CONTROL, 'a');
  await firefox.press('Code');
  await firefox.press(Key.ENTER);
  await expectFocused(firefox, header('Code'));

  await choose(firefox, 'Actions for Code', 'Rename');
  await firefox.press(Key.ESCAPE);
  await expectFocused(firefox, header('Code'));
});

test('adding and editing a bookmark return focus to what opened the form', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await pressOn(firefox, addBookmark(1), Key.ENTER);
  await firefox.fill(by.field('URL'), 'codeberg.org');
  await firefox.press(Key.ENTER);
  await firefox.find(by.link('codeberg.org'));
  await expectFocused(firefox, addBookmark(1));

  await choose(firefox, 'Actions for GitHub', 'Edit bookmark');
  await firefox.press(Key.ESCAPE);
  await expectFocused(firefox, by.button('Actions for GitHub'));

  await choose(firefox, 'Actions for GitHub', 'Edit bookmark');
  await firefox.fill(by.field('Title'), 'GitHub home');
  await firefox.press(Key.ENTER);
  await expectFocused(firefox, by.button('Actions for GitHub home'));
});

test('the space forms return focus to the button that opened them', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await pressOn(firefox, by.button('New space'), Key.ENTER);
  await firefox.press(Key.ESCAPE);
  await expectFocused(firefox, by.button('New space'));

  await choose(firefox, 'Actions for space Work', 'Rename');
  await firefox.fill(by.field('Space name'), 'Job');
  await firefox.press(Key.ENTER);
  await firefox.find(by.tab('Job'));
  await expectFocused(firefox, by.button('Actions for space Job'));

  await choose(firefox, 'Actions for space Job', 'Delete');
  await firefox.press(Key.ESCAPE);
  await expectFocused(firefox, by.button('Actions for space Job'));

  await choose(firefox, 'Actions for space Job', 'Delete');
  await pressOn(firefox, by.css('.question button.danger'), Key.ENTER);
  await firefox.expectText(by.selectedTab, 'Home');
  await expectFocused(firefox, by.tab('Home'));
});

test('a menu closes when focus leaves it', async ({ firefox }) => {
  await firefox.addBookmarks(sample);
  await pressOn(firefox, by.button('Actions for MDN'), Key.ENTER);
  await firefox.find(by.button('Edit bookmark'));
  // Past Edit bookmark, Move to… and Delete, to the next card's + Add bookmark.
  for (let i = 0; i < 4; i++) await firefox.press(Key.TAB);
  await firefox.expectGone(by.button('Edit bookmark'));
});
