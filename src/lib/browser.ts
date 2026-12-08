/** The brand names a Chromium browser reports, like "Google Chrome" or "Microsoft Edge". */
function brands(): string[] {
  const data = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData;
  return data?.brands.map((item) => item.brand) ?? [];
}

/**
 * The browser's own name for where it lists bookmarks, as help text says it: "Firefox's
 * bookmark manager", "Edge's favorites". Browsers that can't be told apart get a general name.
 */
export function bookmarkManagerName(): string {
  if (import.meta.env.BROWSER === 'firefox') return "Firefox's bookmark manager";
  const names = brands();
  if (names.includes('Microsoft Edge')) return "Edge's favorites";
  if (names.includes('Brave')) return "Brave's bookmark manager";
  if (names.includes('Google Chrome')) return "Chrome's bookmark manager";
  return "your browser's bookmark manager";
}
