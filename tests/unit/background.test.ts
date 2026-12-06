import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import {
  cacheBackground,
  FADE_DEFAULT,
  getBackground,
  getCachedBackground,
  setBackground,
  toBackground,
  watchBackground,
  type Background,
} from '@/lib/background';

const picture = 'data:image/jpeg;base64,AAAA';
const chosen: Background = { picture, place: 'bar', fade: 70 };

describe('toBackground', () => {
  it('is null without a picture', () => {
    expect(toBackground(undefined)).toBeNull();
    expect(toBackground('oops')).toBeNull();
    expect(toBackground({ place: 'bar', fade: 70 })).toBeNull();
  });

  it('only takes a picture kept as a data: URL of an image', () => {
    expect(toBackground({ ...chosen, picture: 'https://example.com/a.jpg' })).toBeNull();
    expect(toBackground({ ...chosen, picture: 'data:text/html,<p>' })).toBeNull();
    expect(toBackground(chosen)).toEqual(chosen);
  });

  it('shows a picture behind the whole page, half faded, until told otherwise', () => {
    expect(toBackground({ picture })).toEqual({ picture, place: 'page', fade: FADE_DEFAULT });
    expect(FADE_DEFAULT).toBe(50);
  });

  it('falls back for a place or a fade it does not know', () => {
    expect(toBackground({ picture, place: 'toString', fade: 500 })).toEqual({ picture, place: 'page', fade: FADE_DEFAULT });
    expect(toBackground({ picture, place: 'body', fade: -1 })).toEqual({ picture, place: 'body', fade: FADE_DEFAULT });
    expect(toBackground({ picture, place: 'body', fade: 0 })).toEqual({ picture, place: 'body', fade: 0 });
  });
});

describe('stored background', () => {
  beforeEach(() => fakeBrowser.reset());

  it('is null until a picture is chosen', async () => {
    expect(await getBackground()).toBeNull();
  });

  it('reads back what was stored, from this computer only', async () => {
    await setBackground(chosen);
    expect(await getBackground()).toEqual(chosen);
    expect(await fakeBrowser.storage.sync.get(null)).toEqual({});
  });

  it('keeps the picture apart, and only writes it again when it changes', async () => {
    await setBackground(chosen);
    const set = vi.spyOn(fakeBrowser.storage.local, 'set');
    await setBackground({ ...chosen, fade: 20 }, chosen);
    expect(set).toHaveBeenCalledWith({ background: { place: 'bar', fade: 20 } });
    expect(await getBackground()).toEqual({ ...chosen, fade: 20 });

    const other = 'data:image/jpeg;base64,BBBB';
    await setBackground({ ...chosen, picture: other }, chosen);
    expect(await getBackground()).toEqual({ ...chosen, picture: other });
    set.mockRestore();
  });

  it('removes all of it', async () => {
    await setBackground(chosen);
    await setBackground(null, chosen);
    expect(await getBackground()).toBeNull();
    expect(await fakeBrowser.storage.local.get(null)).toEqual({});
  });

  it('tells watchers the whole background when only a part changed, until they stop watching', async () => {
    let shown: Background | null = null;
    const onChange = vi.fn((next: Background | null) => (shown = next));
    const stop = watchBackground(() => shown, onChange);

    await setBackground(chosen);
    expect(shown).toEqual(chosen);
    await setBackground({ ...chosen, place: 'body' }, chosen);
    expect(shown).toEqual({ ...chosen, place: 'body' });
    await fakeBrowser.storage.local.set({ other: 1 });
    await setBackground(null);
    expect(shown).toBeNull();

    const calls = onChange.mock.calls.length;
    stop();
    await setBackground(chosen);
    expect(onChange).toHaveBeenCalledTimes(calls);
  });

  it('ignores keys with the same names in synced storage', async () => {
    const onChange = vi.fn();
    watchBackground(() => null, onChange);
    await fakeBrowser.storage.sync.set({ background: { place: 'bar', fade: 70 }, backgroundPicture: picture });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('cached background', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: store.set.bind(store),
      removeItem: store.delete.bind(store),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is null until something is cached', () => {
    expect(getCachedBackground()).toBeNull();
  });

  it('reads back what was cached, and forgets it when the picture is removed', () => {
    cacheBackground(chosen);
    expect(getCachedBackground()).toEqual(chosen);
    cacheBackground(null);
    expect(getCachedBackground()).toBeNull();
    expect(store.size).toBe(0);
  });

  it('is null when the copy is unreadable', () => {
    store.set('background', '{not json');
    store.set('backgroundPicture', picture);
    expect(getCachedBackground()).toBeNull();
  });

  it('is null, without failing, when the browser blocks storage or the picture is too big for it', () => {
    const blocked = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(() => cacheBackground(chosen)).not.toThrow();
    expect(() => cacheBackground(null)).not.toThrow();
    expect(getCachedBackground()).toBeNull();
  });
});
