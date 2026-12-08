import { afterEach, describe, expect, it, vi } from 'vitest';
import { bookmarkManagerName } from '@/lib/browser';

const withBrands = (...brands: string[]) => vi.stubGlobal('navigator', { userAgentData: { brands: brands.map((brand) => ({ brand })) } });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('bookmarkManagerName', () => {
  it('names Firefox in the Firefox build', () => {
    vi.stubEnv('BROWSER', 'firefox');
    expect(bookmarkManagerName()).toBe("Firefox's bookmark manager");
  });

  it.each([
    [['Not)A;Brand', 'Chromium', 'Google Chrome'], "Chrome's bookmark manager"],
    [['Chromium', 'Microsoft Edge'], "Edge's favorites"],
    [['Brave', 'Chromium'], "Brave's bookmark manager"],
    [['Chromium'], "your browser's bookmark manager"],
  ])('names the Chromium browser from its brands %j', (brands, name) => {
    vi.stubEnv('BROWSER', 'chrome');
    withBrands(...brands);
    expect(bookmarkManagerName()).toBe(name);
  });

  it('falls back to a general name when the browser reports no brands', () => {
    vi.stubEnv('BROWSER', 'chrome');
    vi.stubGlobal('navigator', {});
    expect(bookmarkManagerName()).toBe("your browser's bookmark manager");
  });
});
