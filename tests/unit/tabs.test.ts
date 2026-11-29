import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { arrivalCategory, openChickadee, openInBackground } from '@/lib/tabs';

describe('openInBackground', () => {
  beforeEach(() => fakeBrowser.reset());

  it('opens every URL in a background tab, in order', async () => {
    const create = vi.spyOn(fakeBrowser.tabs, 'create');
    await openInBackground(['https://github.com/', 'https://gitlab.com/']);
    expect(create.mock.calls).toEqual([[{ url: 'https://github.com/', active: false }], [{ url: 'https://gitlab.com/', active: false }]]);
  });
});

describe('openChickadee', () => {
  beforeEach(() => fakeBrowser.reset());

  it('opens the Chickadee page by its own address, in a new tab', async () => {
    const create = vi.spyOn(fakeBrowser.tabs, 'create');
    await openChickadee();
    expect(create.mock.calls).toEqual([[{ url: fakeBrowser.runtime.getURL('/newtab.html') }]]);
  });

  it('opens it at a category, which the page reads back from its address', async () => {
    const create = vi.spyOn(fakeBrowser.tabs, 'create');
    await openChickadee('42');
    const url = new URL(create.mock.calls[0]![0].url!);
    expect(url.pathname).toBe('/newtab.html');
    expect(arrivalCategory(url.hash)).toBe('42');
  });
});

describe('arrivalCategory', () => {
  it('is undefined for an address without a category', () => {
    expect(arrivalCategory('')).toBeUndefined();
    expect(arrivalCategory('#other=1')).toBeUndefined();
  });
});
