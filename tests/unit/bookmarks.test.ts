import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { create, ensureRoot, getWorkspace, move, position, rootNames, subscribe, update } from '@/lib/bookmarks';
import { installFakeBookmarks } from '../fixtures/fake-bookmarks';
import { chromeRoot, firefoxRoot, folder, link, separator } from '../fixtures/trees';

const storedRootId = async () => (await fakeBrowser.storage.local.get('workspaceRootId')).workspaceRootId;

beforeEach(() => fakeBrowser.reset());
afterEach(() => vi.unstubAllEnvs());

describe('ensureRoot', () => {
  it('creates the Chickadee folder in Firefox\'s Other Bookmarks and remembers it', async () => {
    const { find } = installFakeBookmarks(firefoxRoot());
    const id = await ensureRoot();
    expect(find('unfiled_____')!.children!.map((node) => [node.id, node.title])).toEqual([[id, 'Chickadee']]);
    expect(await storedRootId()).toBe(id);
  });

  it('creates the Chickadee folder in the synced account copy of Chrome\'s Other bookmarks', async () => {
    const { find } = installFakeBookmarks(chromeRoot({ account: true }));
    const id = await ensureRoot();
    expect(find('5')!.children!.map((node) => node.id)).toEqual([id]);
    expect(find('2')!.children).toEqual([]);
  });

  it('returns the same folder on later calls instead of creating another', async () => {
    const { find } = installFakeBookmarks(firefoxRoot());
    const id = await ensureRoot();
    expect(await ensureRoot()).toBe(id);
    expect(find('unfiled_____')!.children).toHaveLength(1);
  });

  it('adopts a Chickadee folder already in Other Bookmarks, like one that arrived through sync', async () => {
    const root = firefoxRoot();
    root.children![2]!.children!.push(folder('synced', 'Chickadee'));
    const { find } = installFakeBookmarks(root);
    expect(await ensureRoot()).toBe('synced');
    expect(find('unfiled_____')!.children!.map((node) => node.id)).toEqual(['synced']);
    expect(await storedRootId()).toBe('synced');
  });

  it('never adopts a folder of someone else\'s: a Chickadee folder elsewhere, or a Workspace folder', async () => {
    const root = firefoxRoot();
    root.children![1]!.children!.push(folder('toolbar-own', 'Chickadee'));
    root.children![2]!.children!.push(folder('own', 'Workspace'), folder('nested', 'Projects', [folder('deep', 'Chickadee')]));
    const { find } = installFakeBookmarks(root);
    const id = await ensureRoot();
    expect(['toolbar-own', 'own', 'deep']).not.toContain(id);
    expect(find('unfiled_____')!.children!.map((node) => node.title)).toEqual(['Workspace', 'Projects', 'Chickadee']);
  });

  it('looks again when the remembered folder was deleted', async () => {
    const root = firefoxRoot();
    root.children![2]!.children!.push(folder('c2', 'Chickadee'));
    installFakeBookmarks(root);
    await fakeBrowser.storage.local.set({ workspaceRootId: 'deleted' });
    expect(await ensureRoot()).toBe('c2');
  });

  it('keeps using a remembered folder after it was renamed or moved by hand', async () => {
    const root = firefoxRoot();
    root.children![1]!.children!.push(folder('w', 'Workspace'));
    installFakeBookmarks(root);
    await fakeBrowser.storage.local.set({ workspaceRootId: 'w' });
    expect(await ensureRoot()).toBe('w');
  });

  it('ignores links and separators titled Chickadee', async () => {
    const root = firefoxRoot();
    root.children![2]!.children!.push(link('l1', 'Chickadee', 'https://chickadee.example'), { ...separator('x1'), title: 'Chickadee' });
    installFakeBookmarks(root);
    await fakeBrowser.storage.local.set({ workspaceRootId: 'l1' });
    const id = await ensureRoot();
    expect(id).not.toBe('l1');
    expect(id).not.toBe('x1');
  });
});

describe('rootNames', () => {
  it('names the folder and its parent as Firefox does', async () => {
    installFakeBookmarks(firefoxRoot());
    expect(await rootNames()).toEqual({ parent: 'Other Bookmarks', root: 'Chickadee' });
  });

  it('names the folder and its parent as Chrome does', async () => {
    installFakeBookmarks(chromeRoot({ account: true }));
    expect(await rootNames()).toEqual({ parent: 'Other bookmarks', root: 'Chickadee' });
  });

  it('uses the names the browser gives, like a translated parent or a folder renamed by hand', async () => {
    const root = chromeRoot();
    root.children![1]!.title = 'Outros favoritos';
    root.children![1]!.children!.push(folder('w', 'Workspace'));
    installFakeBookmarks(root);
    await fakeBrowser.storage.local.set({ workspaceRootId: 'w' });
    expect(await rootNames()).toEqual({ parent: 'Outros favoritos', root: 'Workspace' });
  });

  it('falls back to "Other Bookmarks" for a parent the browser gives no name', async () => {
    const root = firefoxRoot();
    root.children![2]!.title = '';
    installFakeBookmarks(root);
    expect(await rootNames()).toEqual({ parent: 'Other Bookmarks', root: 'Chickadee' });
  });
});

describe('getWorkspace', () => {
  it('returns the Chickadee folder with its whole subtree', async () => {
    const root = firefoxRoot();
    root.children![2]!.children!.push(folder('w', 'Chickadee', [folder('s1', 'Work', [link('l1', 'A', 'https://a.example')])]));
    installFakeBookmarks(root);
    const workspace = await getWorkspace();
    expect(workspace.id).toBe('w');
    expect(workspace.children![0]!.children![0]!.url).toBe('https://a.example');
  });
});

describe('subscribe', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('calls back once after a burst of changes', () => {
    const { events } = installFakeBookmarks(chromeRoot());
    const onChange = vi.fn();
    subscribe(onChange);
    events.onCreated.fire();
    events.onMoved.fire();
    events.onChanged.fire();
    vi.advanceTimersByTime(49);
    expect(onChange).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('listens to every kind of change', () => {
    const { events } = installFakeBookmarks(chromeRoot());
    const onChange = vi.fn();
    subscribe(onChange);
    for (const event of Object.values(events)) {
      event!.fire();
      vi.advanceTimersByTime(50);
    }
    expect(onChange).toHaveBeenCalledTimes(5);
  });

  it('works without onChildrenReordered, which Firefox lacks', () => {
    const { events } = installFakeBookmarks(firefoxRoot(), { childrenReordered: false });
    const onChange = vi.fn();
    subscribe(onChange);
    events.onRemoved.fire();
    vi.advanceTimersByTime(50);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('stops listening and drops a pending call when unsubscribed', () => {
    const { events } = installFakeBookmarks(chromeRoot());
    const onChange = vi.fn();
    const unsubscribe = subscribe(onChange);
    events.onCreated.fire();
    unsubscribe();
    vi.advanceTimersByTime(50);
    expect(onChange).not.toHaveBeenCalled();
    expect(Object.values(events).some((event) => event!.hasListeners())).toBe(false);
  });
});

describe('create and update', () => {
  it('creates folders and links at the end of their parent', async () => {
    const root = firefoxRoot();
    root.children![1]!.children!.push(folder('w', 'Chickadee', [folder('s1', 'Work')]));
    const { find } = installFakeBookmarks(root);
    const space = await create('w', '🏠 Home');
    const linkId = await create(space, 'GitHub', 'https://github.com/');
    expect(find('w')!.children!.map((node) => node.title)).toEqual(['Work', '🏠 Home']);
    expect(find(space)!.children).toEqual([{ id: linkId, title: 'GitHub', url: 'https://github.com/' }]);
    expect(find(space)!.url).toBeUndefined();
  });

  it('renames a folder and changes a link\'s URL', async () => {
    const root = firefoxRoot();
    root.children![1]!.children!.push(folder('w', 'Chickadee', [folder('c1', 'Repos', [link('l1', 'GitHub', 'https://github.com/')])]));
    const { find } = installFakeBookmarks(root);
    await update('c1', { title: 'Code' });
    await update('l1', { url: 'https://github.com/sveltejs' });
    expect(find('c1')!.title).toBe('Code');
    expect(find('l1')).toMatchObject({ title: 'GitHub', url: 'https://github.com/sveltejs' });
  });
});

describe.each([
  { browser: 'chrome', indexAfterRemoval: false },
  { browser: 'firefox', indexAfterRemoval: true },
])('move in $browser', ({ browser, indexAfterRemoval }) => {
  const setup = () => {
    vi.stubEnv('BROWSER', browser);
    const root = firefoxRoot();
    root.children![1]!.children!.push(
      folder('w', 'Chickadee', [
        folder('c1', 'Repos', [
          link('a', 'A', 'https://a.example'),
          link('b', 'B', 'https://b.example'),
          link('c', 'C', 'https://c.example'),
        ]),
        folder('c2', 'Docs', [link('d', 'D', 'https://d.example')]),
        folder('c3', 'Empty'),
      ]),
    );
    const { find } = installFakeBookmarks(root, { indexAfterRemoval });
    return (id: string) => find(id)!.children!.map((node) => node.title);
  };

  it('moves down within the same folder', async () => {
    const titles = setup();
    await move('a', { parentId: 'c1', before: 'c' });
    expect(titles('c1')).toEqual(['B', 'A', 'C']);
  });

  it('moves up within the same folder', async () => {
    const titles = setup();
    await move('c', { parentId: 'c1', before: 'a' });
    expect(titles('c1')).toEqual(['C', 'A', 'B']);
  });

  it('moves to the end of the same folder', async () => {
    const titles = setup();
    await move('a', { parentId: 'c1' });
    expect(titles('c1')).toEqual(['B', 'C', 'A']);
  });

  it('moves into another folder, before a link or into an empty folder', async () => {
    const titles = setup();
    await move('b', { parentId: 'c2', before: 'd' });
    await move('c', { parentId: 'c3' });
    expect(titles('c1')).toEqual(['A']);
    expect(titles('c2')).toEqual(['B', 'D']);
    expect(titles('c3')).toEqual(['C']);
  });

  it('moves folders the same way', async () => {
    const titles = setup();
    await move('c1', { parentId: 'w', before: 'c3' });
    expect(titles('w')).toEqual(['Docs', 'Repos', 'Empty']);
  });

  it('gives where an item is, so moving it back there undoes a move', async () => {
    const titles = setup();
    const middle = await position('b');
    const last = await position('c');
    expect(middle).toEqual({ parentId: 'c1', before: 'c' });
    expect(last).toEqual({ parentId: 'c1' });
    await move('b', { parentId: 'c3' });
    await move('c', { parentId: 'c2' });
    // Undone in reverse, as Undo does: B goes back before C, so C has to be back first.
    await move('c', last);
    await move('b', middle);
    expect(titles('c1')).toEqual(['A', 'B', 'C']);
    expect(titles('c3')).toEqual([]);
  });
});
