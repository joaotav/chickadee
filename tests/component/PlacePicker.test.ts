import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import PlacePicker from '@/components/PlacePicker.svelte';
import type { PickerGroup } from '@/components/PlacePicker.svelte';

const groups: PickerGroup[] = [
  {
    label: '💼 Work',
    options: [
      { id: 'c1', label: 'Repos', place: '💼 Work › Repos' },
      { id: 'c2', label: 'Docs', place: '💼 Work › Docs' },
    ],
  },
  { label: 'Home', options: [{ id: 'c3', label: 'Mídia', place: 'Home › Mídia' }] },
];

const setup = (value = 'c1') => {
  render(PlacePicker, { label: 'Category', groups, value });
  return screen.getByRole('combobox', { name: 'Category' }) as HTMLInputElement;
};
const options = () => screen.queryAllByRole('option').map((option) => option.textContent!.replace(/\s+/g, ' ').trim());

describe('PlacePicker', () => {
  it('shows the chosen place in the box, with the list closed', () => {
    const box = setup('c2');
    expect(box).toHaveValue('💼 Work › Docs');
    expect(box).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('opens the whole list, grouped, when the box gets focus, with the chosen place marked', async () => {
    const box = setup();
    await fireEvent.focus(box);
    expect(box).toHaveAttribute('aria-expanded', 'true');
    expect(box).toHaveValue('');
    expect(box).toHaveAttribute('placeholder', '💼 Work › Repos');
    expect(screen.getAllByRole('group').map((group) => group.getAttribute('aria-label'))).toEqual(['💼 Work', 'Home']);
    expect(options()).toEqual(['Repos ✓', 'Docs', 'Mídia']);
    expect(screen.getByRole('option', { name: /Repos/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('narrows the list by category or space name, ignoring case and accents', async () => {
    const box = setup();
    await fireEvent.focus(box);
    await fireEvent.input(box, { target: { value: 'midia' } });
    expect(options()).toEqual(['Mídia']);
    await fireEvent.input(box, { target: { value: 'WORK' } });
    expect(options()).toEqual(['Repos ✓', 'Docs']);
    await fireEvent.input(box, { target: { value: 'work docs' } });
    expect(options()).toEqual(['Docs']);
    await fireEvent.input(box, { target: { value: 'nothing' } });
    expect(screen.getByText('No matches')).toBeInTheDocument();
  });

  it('highlights the place under the pointer, so Enter then picks it', async () => {
    const box = setup();
    await fireEvent.focus(box);
    await fireEvent.mouseMove(screen.getByRole('option', { name: /Mídia/ }));
    expect(box).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: /Mídia/ }).id);
    await fireEvent.keyDown(box, { key: 'Enter' });
    expect(box).toHaveValue('Home › Mídia');
  });

  it('picks with the arrow keys and Enter, then closes and shows the new place', async () => {
    const box = setup();
    await fireEvent.focus(box);
    await fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(box).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: /Docs/ }).id);
    await fireEvent.keyDown(box, { key: 'Enter' });
    expect(box).toHaveAttribute('aria-expanded', 'false');
    expect(box).toHaveValue('💼 Work › Docs');
  });

  it('picks the first match when Enter follows typing', async () => {
    const box = setup();
    await fireEvent.focus(box);
    await fireEvent.input(box, { target: { value: 'home' } });
    await fireEvent.keyDown(box, { key: 'Enter' });
    expect(box).toHaveValue('Home › Mídia');
  });

  it('picks with a click', async () => {
    const box = setup();
    await fireEvent.focus(box);
    await fireEvent.click(screen.getByRole('option', { name: /Mídia/ }));
    expect(box).toHaveValue('Home › Mídia');
  });

  it('closes on Escape without changing the place', async () => {
    const box = setup();
    await fireEvent.focus(box);
    await fireEvent.input(box, { target: { value: 'docs' } });
    await fireEvent.keyDown(box, { key: 'Escape' });
    expect(box).toHaveAttribute('aria-expanded', 'false');
    expect(box).toHaveValue('💼 Work › Repos');
  });

  it('leaves Enter alone while the list is closed, so it can submit the form', async () => {
    const box = setup();
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    box.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
  });
});
