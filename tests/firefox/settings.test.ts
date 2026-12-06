import { By } from 'selenium-webdriver';
import { expect } from 'vitest';
import { by, test } from './firefox';

const theme = (firefox: { run: <T>(script: () => T) => Promise<T> }) => firefox.run(() => document.documentElement.dataset.theme);

test('a theme chosen in Settings applies at once, and new tabs open with it', async ({ firefox }) => {
  await firefox.click(by.button('Settings'));
  await firefox.click(By.xpath('//label[normalize-space(.)="Dracula"]'));
  await firefox.until(async () => (await theme(firefox)) === 'dracula', 'the Dracula theme');

  await firefox.openNewTab();
  expect(await theme(firefox)).toBe('dracula');
});
