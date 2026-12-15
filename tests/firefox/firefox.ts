import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Builder, By, until, WebElement, type WebDriver } from 'selenium-webdriver';
import { Context, Options, ServiceBuilder, type Driver } from 'selenium-webdriver/firefox';
import { test as base } from 'vitest';

// The Firefox end-to-end tests: a small set next to the Chromium ones in tests/e2e, for what
// Firefox does its own way. They cover the page loading, adding, editing and deleting bookmarks
// with Undo and Ctrl+Z, refusing an address that isn't a web page, the search and "/", the
// number keys, moving with the keyboard, where the focus goes after each action, big spaces,
// saved icons loading as they come into view, themes, Firefox's bookmark tags, and the popup:
// saving a page with its icon, and the first All tabs save, which goes through the background
// script.
//
// Left out, because they're outside the page, where Selenium can't reach: the toolbar button
// (the popup opens in a tab instead), the browser's permission prompt (a preference answers
// it) and the file pickers of Import and Export. Dragging with the pointer, the menus and
// the rest are tested in Chromium only, since the code is the same in both browsers.

const extensionPath = resolve('.output/firefox-mv3');

// Firefox gives each installed extension a random address. This preference fixes it for the
// extension's ID, so the tests can open its pages directly, as the Chromium tests do.
const { browser_specific_settings } = JSON.parse(readFileSync(join(extensionPath, 'manifest.json'), 'utf8')) as {
  browser_specific_settings: { gecko: { id: string } };
};
const UUID = '0d5c7a1e-3b1f-4c56-9a7e-2f6b8c9d0e11';
const origin = `moz-extension://${UUID}`;

// GitHub's runners say where geckodriver is. Elsewhere it's found on the PATH. Naming it also
// keeps Selenium from running its own driver finder, which downloads drivers and reports usage.
const geckodriver = process.env.GECKOWEBDRIVER ? join(process.env.GECKOWEBDRIVER, 'geckodriver') : 'geckodriver';

/** Where screenshots of failed tests go. */
const failures = resolve('test-results/firefox');

/** How long to wait for the page to catch up, in milliseconds. */
const WAIT = 10_000;

/** A bookmark to create: a folder when it has `children`, a link when it has a `url`. */
export interface Seed {
  title: string;
  url?: string;
  children?: Seed[];
}

/** A Firefox with the built extension installed, on a fresh profile. */
export class Firefox {
  constructor(readonly driver: WebDriver) {}

  static async start(): Promise<Firefox> {
    const options = new Options()
      .windowSize({ width: 1280, height: 800 })
      .setPreference('extensions.webextensions.uuids', JSON.stringify({ [browser_specific_settings.gecko.id]: UUID }))
      // Grants a permission the extension asks for without the browser's prompt, which is
      // outside the page, where the tests can't click.
      .setPreference('extensions.webextOptionalPermissionPrompts', false);
    // FIREFOX_HEADED=1 shows the browser, to watch a test.
    if (!process.env.FIREFOX_HEADED) options.addArguments('-headless');
    // Firefox only lets automation open extension pages with this flag.
    const service = new ServiceBuilder(geckodriver).addArguments('--allow-system-access');
    const driver = (await new Builder().forBrowser('firefox').setFirefoxOptions(options).setFirefoxService(service).build()) as Driver;
    // Temporary, as from about:debugging, so the build doesn't need to be signed.
    await driver.installAddon(extensionPath, true);
    return new Firefox(driver);
  }

  /** The address of one of the extension's pages, like "/popup.html". */
  url(path: string): string {
    return `${origin}${path}`;
  }

  /** Opens the new tab page in this tab, and waits for its top bar. */
  async openNewTab(): Promise<void> {
    await this.driver.get(`${origin}/newtab.html`);
    await this.find(By.css('header.bar'));
  }

  /** The first element matching, once it's on the page. */
  find(locator: By): Promise<WebElement> {
    return this.driver.wait(until.elementLocated(locator), WAIT, `Nothing matches ${String(locator)}`);
  }

  async click(locator: By): Promise<void> {
    await (await this.find(locator)).click();
  }

  /** Moves the pointer over an element, which shows a bookmark's or a category's ⋯ button. */
  async hover(locator: By): Promise<void> {
    await this.driver
      .actions()
      .move({ origin: await this.find(locator) })
      .perform();
  }

  /** Empties a field and types into it. */
  async fill(locator: By, text: string): Promise<void> {
    const field = await this.find(locator);
    await field.clear();
    await field.sendKeys(text);
  }

  /** Types wherever the focus is. With more than one key, the first ones are held: `press(Key.CONTROL, 'z')`. */
  async press(...keys: string[]): Promise<void> {
    const held = keys.slice(0, -1);
    let actions = this.driver.actions();
    for (const key of held) actions = actions.keyDown(key);
    actions = actions.sendKeys(keys.at(-1)!);
    for (const key of held.reverse()) actions = actions.keyUp(key);
    await actions.perform();
  }

  async text(locator: By): Promise<string> {
    return (await this.find(locator)).getText();
  }

  /** Waits for an element's text to be exactly this. */
  async expectText(locator: By, text: string): Promise<void> {
    let last = '';
    await this.until(async () => (last = await this.text(locator).catch(() => '')) === text, `Expected "${text}"`).catch((error: Error) => {
      throw new Error(`${error.message}, but it was "${last}"`);
    });
  }

  /** Waits until nothing matches. */
  async expectGone(locator: By): Promise<void> {
    await this.until(async () => !(await this.has(locator)), `Still there: ${String(locator)}`);
  }

  /** Waits until the first element matching has the keyboard focus. */
  async expectFocused(locator: By): Promise<void> {
    await this.until(
      async () => {
        const [element] = await this.driver.findElements(locator);
        // The page may redraw the element meanwhile, which only means looking again.
        return element !== undefined && WebElement.equals(element, await this.driver.switchTo().activeElement()).catch(() => false);
      },
      `Not focused: ${String(locator)}`,
    );
  }

  /** Whether anything matches right now. */
  async has(locator: By): Promise<boolean> {
    return (await this.driver.findElements(locator)).length > 0;
  }

  /** Waits until `check` returns something truthy, and returns it. */
  until<T>(check: () => Promise<T>, message: string): Promise<T> {
    return this.driver.wait(check, WAIT, message) as Promise<T>;
  }

  /** Runs a function inside the page, where the extension's `browser` API exists. */
  run<T>(script: (...args: never[]) => Promise<T> | T, ...args: unknown[]): Promise<T> {
    return this.driver.executeScript(`return (${script.toString()})(...arguments)`, ...args);
  }

  /**
   * Creates bookmarks inside the Chickadee folder through the real bookmarks API, the same as
   * adding them in the browser's bookmark manager. Returns the new IDs by title.
   */
  async addBookmarks(seeds: Seed[]): Promise<Record<string, string>> {
    const ids = await this.run(async (seeds: Seed[]) => {
      const ids: Record<string, string> = {};
      const create = async (seed: Seed, parentId: string) => {
        const node = await browser.bookmarks.create({ parentId, title: seed.title, url: seed.url });
        ids[seed.title] = node.id;
        for (const child of seed.children ?? []) await create(child, node.id);
      };
      const workspace = (await browser.storage.local.get('workspaceRootId')).workspaceRootId as string;
      for (const seed of seeds) await create(seed, workspace);
      return ids;
    }, seeds);
    await this.settled();
    return ids;
  }

  /**
   * Waits until the page has stopped changing: nothing added, removed or sliding into place
   * for a moment. The bookmarks reach the page one by one, and a menu opened meanwhile gains
   * items, or is covered by a row that's still moving, so a click lands on something else.
   * Selenium, unlike Playwright, doesn't wait for what it clicks to hold still.
   */
  settled(): Promise<void> {
    return this.run(
      () =>
        new Promise<void>((done) => {
          const QUIET_MS = 250;
          const observer = new MutationObserver(() => wait());
          let timer: ReturnType<typeof setTimeout>;
          const wait = () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
              if (document.getAnimations().length > 0) return wait();
              observer.disconnect();
              done();
            }, QUIET_MS);
          };
          observer.observe(document.body, { subtree: true, childList: true, characterData: true });
          wait();
        }),
    );
  }

  /**
   * Runs a script in the browser itself rather than the page, where Firefox's own code can be
   * used, such as the bookmark tags that extensions can't reach.
   */
  async runInBrowser<T>(script: string, ...args: unknown[]): Promise<T> {
    const driver = this.driver as Driver;
    await driver.setContext(Context.CHROME);
    try {
      return (await driver.executeScript(script, ...args)) as T;
    } finally {
      await driver.setContext(Context.CONTENT);
    }
  }

  /** Tags an address, as the Library's Tags field does. */
  async tag(url: string, tags: string[]): Promise<void> {
    await this.runInBrowser('PlacesUtils.tagging.tagURI(Services.io.newURI(arguments[0]), arguments[1])', url, tags);
  }

  /** An address's tags, in alphabetical order. */
  tags(url: string): Promise<string[]> {
    return this.runInBrowser('return PlacesUtils.tagging.getTagsForURI(Services.io.newURI(arguments[0]))', url);
  }

  /** Titles of the folders and links directly in a folder, as the bookmark manager shows them. */
  childTitles(id: string): Promise<string[]> {
    return this.run(async (id: string) => (await browser.bookmarks.getChildren(id)).map((node) => node.title), id);
  }
}

/** XPath has no escapes inside a string, so a name with both kinds of quotes is put together. */
const quote = (text: string) =>
  text.includes('"')
    ? `concat(${text
        .split('"')
        .map((part) => `"${part}"`)
        .join(`, '"', `)})`
    : `"${text}"`;

/** Locators by what's on screen: an accessible name or the visible text. */
export const by = {
  css: (selector: string) => By.css(selector),
  button: (name: string) => By.xpath(`//button[@aria-label=${quote(name)} or normalize-space(.)=${quote(name)}]`),
  /** A text field, by its label. */
  field: (name: string) => By.xpath(`//input[@aria-label=${quote(name)}] | //label[*[normalize-space(.)=${quote(name)}]]//input`),
  /** A bookmark's link, by its title. */
  link: (title: string) => By.xpath(`//li[@aria-label=${quote(title)}]//a`),
  /** A space's tab. Its name comes after its icon. */
  tab: (name: string) => By.xpath(`//*[@role="tab"][.//*[normalize-space(.)=${quote(name)}]]`),
  selectedTab: By.css('[role="tab"][aria-selected="true"]'),
  heading: (name: string) => By.xpath(`//h2[.//*[normalize-space(.)=${quote(name)}]]`),
  text: (text: string) => By.xpath(`//*[text()[contains(normalize-space(.), ${quote(text)})]]`),
  /** Anything with this accessible name, like the grip that moves a bookmark with the keyboard. */
  label: (name: string) => By.css(`[aria-label="${name}"]`),
  /** The message at the bottom of the page, next to Undo or Dismiss. */
  toast: By.css('.toast .message'),
};

/** `test` with `firefox`: a fresh Firefox on the new tab page, with an empty Chickadee folder. */
export const test = base.extend<{ firefox: Firefox }>({
  firefox: async ({ task }, use) => {
    const firefox = await Firefox.start();
    try {
      await firefox.openNewTab();
      // The empty state appears once the Chickadee folder exists.
      await firefox.find(by.text('Your workspace is empty.'));
      await use(firefox);
    } finally {
      // A picture of the page as a failed test left it.
      if (task.result?.state === 'fail') {
        mkdirSync(failures, { recursive: true });
        writeFileSync(join(failures, `${task.name.replace(/[^\w]+/g, '-')}.png`), await firefox.driver.takeScreenshot(), 'base64');
      }
      await firefox.driver.quit();
    }
  },
});
