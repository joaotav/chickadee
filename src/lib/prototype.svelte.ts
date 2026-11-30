// PROTOTYPE for the space tab menu that makes the other tabs move (#114). Throwaway: it lives
// only on the prototype/space-tab-menu branch.

export const VARIANTS = {
  current: { name: 'Today', hint: 'The selected tab widens for its ⋯, so the tabs after it move.' },
  animated: { name: 'Today, animated (Safari)', hint: 'Same as today, but the tabs grow and shrink smoothly with the pill.' },
  reserved: { name: '⋯ room on every tab (VS Code)', hint: 'Every tab keeps room for the ⋯, shown only on the selected one.' },
  padding: { name: '⋮ in a little room', hint: 'Every tab has a little more room on the right. The ⋮ shows there on the selected tab.' },
  equal: { name: 'Equal widths (Chrome, Firefox)', hint: 'All tabs as wide as the widest, with room for the ⋯.' },
  hover: { name: '⋯ over the name on hover (Notion)', hint: 'No room kept. Hovering the selected tab shows the ⋯ over the end of its name.' },
  end: { name: 'One ⋮ next to +', hint: 'Tabs stay as they are. The ⋮ by the + button changes the selected space.' },
} as const;

export type Variant = keyof typeof VARIANTS;

const KEY = 'prototype:space-tab-menu';
let saved: string | null = null;
try {
  saved = localStorage.getItem(KEY);
} catch {
  // Storage blocked: start with today's.
}

export const proto = $state({
  variant: (saved && saved in VARIANTS ? saved : 'current') as Variant,
});

export function remember(variant: Variant) {
  try {
    localStorage.setItem(KEY, variant);
  } catch {
    // Not remembered.
  }
}
