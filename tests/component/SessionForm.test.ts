import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import SessionForm from '@/components/SessionForm.svelte';
import type { Space } from '@/lib/tree';

const spaces: Space[] = [
  { id: 's1', name: 'Work', emoji: '💼', unsorted: [], categories: [] },
  { id: 's2', name: 'Home', emoji: null, unsorted: [], categories: [] },
];
// Types into the Space box and picks the first match.
const pickSpace = async (text: string) => {
  const space = screen.getByRole('combobox', { name: 'Space' });
  await fireEvent.focus(space);
  await fireEvent.input(space, { target: { value: text } });
  await fireEvent.keyDown(space, { key: 'Enter' });
};
const props = { spaces, count: null, onsave: () => {}, oncancel: () => {} };

describe('SessionForm', () => {
  it('fills in a name with the date and time, selected for retyping', () => {
    render(SessionForm, props);
    const name = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
    expect(name.value).toMatch(/^Session /);
    expect([name.selectionStart, name.selectionEnd]).toEqual([0, name.value.length]);
  });

  it('starts with a given name, as when Undo brings the form back', () => {
    render(SessionForm, { ...props, name: 'Release' });
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Release');
  });

  it('lists the spaces, with the full name in each tooltip, and cuts a long one in the taken-name message', async () => {
    const long = 'Recipes and cooking ideas for the weekend, with a long name';
    const category = { id: 'c3', title: 'Taken', links: [] };
    render(SessionForm, {
      ...props,
      spaces: [...spaces, { id: 's3', name: long, emoji: '🏠', unsorted: [], categories: [category] }],
      spaceId: 's3',
    });
    await fireEvent.focus(screen.getByRole('combobox', { name: 'Space' }));
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('title'))).toEqual(['💼 Work', 'Home', `🏠 ${long}`]);
    await fireEvent.input(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Taken' } });
    expect(screen.getByRole('alert')).toHaveTextContent(
      "There's already a category called “Taken” in 🏠 Recipes and cooking ideas for the wee…",
    );
  });

  it('starts on the given space, or the first one when it is gone', () => {
    const { unmount } = render(SessionForm, { ...props, spaceId: 's2' });
    expect(screen.getByRole('combobox', { name: 'Space' })).toHaveValue('Home');
    unmount();
    render(SessionForm, { ...props, spaceId: 'deleted' });
    expect(screen.getByRole('combobox', { name: 'Space' })).toHaveValue('💼 Work');
  });

  it('refuses the name of a category already in the picked space', async () => {
    const onsave = vi.fn();
    const withCategories: Space[] = [
      { ...spaces[0]!, categories: [{ id: 'c1', title: 'Reading', links: [] }] },
      { ...spaces[1]!, unsorted: [{ id: 'l1', title: 'Loose', url: 'https://example.com/', openable: true }] },
    ];
    render(SessionForm, { ...props, spaces: withCategories, onsave });
    const name = screen.getByRole('textbox', { name: 'Name' });
    await fireEvent.input(name, { target: { value: 'reading' } });
    expect(screen.getByRole('alert')).toHaveTextContent("There's already a category called “Reading” in 💼 Work");
    expect(screen.getByRole('button', { name: 'Save tabs' })).toBeDisabled();
    await fireEvent.submit(name);
    expect(onsave).not.toHaveBeenCalled();

    // Another space can have one called that, and Unsorted counts while the space has loose links.
    await pickSpace('home');
    expect(screen.queryByRole('alert')).toBeNull();
    await fireEvent.input(name, { target: { value: 'Unsorted' } });
    expect(screen.getByRole('alert')).toHaveTextContent("There's already a category called “Unsorted” in Home");
    await fireEvent.input(name, { target: { value: 'Reading' } });
    await fireEvent.submit(name);
    expect(onsave).toHaveBeenCalledWith('s2', 'Reading');
  });

  it('says how many tabs it saves once that is known', () => {
    const { unmount } = render(SessionForm, props);
    expect(screen.getByRole('button', { name: 'Save tabs' })).toBeInTheDocument();
    unmount();
    render(SessionForm, { ...props, count: 3 });
    expect(screen.getByText(/Saves the 3 web pages open in this window/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save 3 tabs' })).toBeInTheDocument();
  });

  it('saves to the chosen space with the typed name, or the default name when it is cleared', async () => {
    const onsave = vi.fn();
    render(SessionForm, { ...props, onsave });
    await pickSpace('home');
    await fireEvent.input(screen.getByRole('textbox', { name: 'Name' }), { target: { value: '  Taxes 2026 ' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Save tabs' }));
    expect(onsave).toHaveBeenLastCalledWith('s2', 'Taxes 2026');
    await fireEvent.input(screen.getByRole('textbox', { name: 'Name' }), { target: { value: ' ' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Save tabs' }));
    expect(onsave).toHaveBeenLastCalledWith('s2', expect.stringMatching(/^Session /));
  });

  it('shows a note just above the buttons, as after Undo', () => {
    render(SessionForm, { ...props, note: 'Action undone. The bookmark was removed.' });
    const note = screen.getByRole('status');
    expect(note).toHaveTextContent('Action undone. The bookmark was removed.');
    expect(note.nextElementSibling).toContainElement(screen.getByRole('button', { name: 'Cancel' }));
  });

  it('shows no note without one', () => {
    render(SessionForm, props);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
