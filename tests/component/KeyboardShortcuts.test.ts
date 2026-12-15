import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import KeyboardShortcuts from '@/components/KeyboardShortcuts.svelte';

const setup = () => {
  const { component } = render(KeyboardShortcuts);
  component.show();
  return screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
};

// Each shortcut's keys and what they do, as the window lists them.
const rows = (window: HTMLElement) =>
  [...window.querySelectorAll('dt')].map((dt) => `${dt.textContent?.replace(/\s+/g, ' ').trim()}: ${dt.nextElementSibling?.textContent}`);

describe('KeyboardShortcuts', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the shortcuts in groups', () => {
    const window = setup();
    expect(
      within(window)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['General navigation', 'Search box', 'Rearranging bookmarks, categories and spaces']);
    expect(rows(window)).toEqual([
      '/: Search across all spaces',
      '1–9: Switch to space 1–9',
      'Ctrl+Click: Open a bookmark in a new tab',
      'Ctrl+Z: Undo, while a message offers it',
      '↑ ↓: Select a bookmark',
      '↵: Open in the current tab',
      'Ctrl+↵: Open in a new tab',
      'Esc: Clear the search box',
      'Tab: Select the next item',
      'Shift+Tab: Select the previous item',
      'Space: Pick up or drop the selected item',
      '↑ ↓ ← →: Move the picked-up item',
    ]);
  });

  it('names Cmd on a Mac', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    expect(rows(setup())).toEqual(
      expect.arrayContaining(['⌘+Click: Open a bookmark in a new tab', '⌘+Z: Undo, while a message offers it', '⌘+↵: Open in a new tab']),
    );
  });

  it('closes with its Close button or a click outside it', async () => {
    const window = setup();
    await fireEvent.click(within(window).getByRole('button', { name: 'Close' }));
    expect(window).not.toHaveAttribute('open');
    (window as HTMLDialogElement).showModal();
    // Outside the window, a click lands on the dialog itself.
    await fireEvent.click(window);
    expect(window).not.toHaveAttribute('open');
    (window as HTMLDialogElement).showModal();
    await fireEvent.click(within(window).getByText('Search across all spaces'));
    expect(window).toHaveAttribute('open');
  });
});
