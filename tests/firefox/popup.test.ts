import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect } from 'vitest';
import { by, test, type Firefox, type Seed } from './firefox';

const sample: Seed[] = [{ title: '💼 Work', children: [{ title: 'Repos', children: [{ title: 'GitHub', url: 'https://github.com/' }] }] }];

// A web page to save, served from this computer. Its icon is a one-pixel image in a data: URL,
// one of the two kinds of icon the popup keeps in Firefox.
const ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
let server: Server;
let pageUrl: string;
beforeAll(async () => {
  server = createServer((_, response) => {
    response.setHeader('content-type', 'text/html');
    response.end(`<!doctype html><title>Local page</title><link rel="icon" href="${ICON}"><p>A page to save.</p>`);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  pageUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
afterAll(() => void server.close());

/**
 * Stands in for clicking the toolbar button, which is outside the page: opens the web page in
 * a tab, in front, and the popup in a tab behind it, where it sees that page as the current
 * one. Then moves the test to the popup. Returns the new tab page's tab, to come back to.
 */
async function openPopupOn(firefox: Firefox, url: string): Promise<string> {
  const newTab = await firefox.driver.getWindowHandle();
  await firefox.run(async (url: string) => {
    const tab = await browser.tabs.create({ url, active: true });
    // The popup reads the page's title and icon once, when it opens.
    while ((await browser.tabs.get(tab.id!)).status !== 'complete') await new Promise((done) => setTimeout(done, 50));
    await browser.tabs.create({ url: '/popup.html', active: false });
    // Its form shows once it has read the page in front, so the test can bring the popup forward.
    const views = () => browser.extension.getViews() as unknown as (typeof window)[];
    const form = () =>
      views()
        .find((view) => view.location.pathname === '/popup.html')
        ?.document.querySelector('form');
    while (!form()) await new Promise((done) => setTimeout(done, 50));
  }, url);
  const popup = await firefox.until(async () => {
    for (const handle of await firefox.driver.getAllWindowHandles()) {
      await firefox.driver.switchTo().window(handle);
      if ((await firefox.driver.getCurrentUrl()) === firefox.url('/popup.html')) return handle;
    }
    return null;
  }, 'the popup to open in a tab');
  await firefox.driver.switchTo().window(popup!);
  return newTab;
}

test('the first All tabs save asks for permission, and the background script saves the tabs with their icons', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(sample);
  const newTab = await openPopupOn(firefox, pageUrl);
  // Without the permission, the popup can't read the page in front, so it starts on All tabs.
  await firefox.fill(by.field('Name'), 'Morning tabs');
  await firefox.click(by.button('Save tabs'));

  // The popup closes for the browser's prompt, and the background script saves once it's allowed.
  await firefox.driver.switchTo().window(newTab);
  await firefox.until(async () => (await firefox.childTitles(ids['💼 Work']!)).includes('Morning tabs'), 'the session to be saved');
  await firefox.openNewTab();
  // Firefox hands the icon over as a data: URL of its own.
  const icon = await firefox.find(by.css('li[aria-label="Local page"] img.icon'));
  expect(await icon.getAttribute('src')).toMatch(/^data:image\//);
});

test('saves the current page from the popup, with its icon', async ({ firefox }) => {
  const ids = await firefox.addBookmarks(sample);
  // Clicking the toolbar button lets the popup read the current page. A popup in a tab needs
  // the permission to read tabs instead, which the browser only gives from a click.
  await firefox.run(() => {
    const button = document.body.appendChild(document.createElement('button'));
    button.id = 'allow-tabs';
    button.style.cssText = 'position: fixed; top: 0; left: 0; z-index: 100';
    button.textContent = 'Allow tabs';
    button.onclick = async () => (button.dataset.allowed = String(await browser.permissions.request({ permissions: ['tabs'] })));
  });
  await firefox.click(by.css('#allow-tabs'));
  await firefox.find(by.css('#allow-tabs[data-allowed="true"]'));

  const newTab = await openPopupOn(firefox, pageUrl);
  expect(await (await firefox.find(by.field('Title'))).getAttribute('value')).toBe('Local page');
  expect(await (await firefox.find(by.field('URL'))).getAttribute('value')).toBe(pageUrl);
  await firefox.click(by.button('Save'));
  await firefox.expectText(by.css('[role="status"] .title'), 'Local page');
  await firefox.expectText(by.css('[role="status"] .place'), 'in 💼 Work › Repos');

  expect(await firefox.childTitles(ids['Repos']!)).toEqual(['GitHub', 'Local page']);
  await firefox.driver.switchTo().window(newTab);
  const icon = await firefox.find(by.css('li[aria-label="Local page"] img.icon'));
  expect(await icon.getAttribute('src')).toMatch(/^data:image\//);
});
