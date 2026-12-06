import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SettingsPanel from '@/components/SettingsPanel.svelte';
import { shrinkPicture, type Background } from '@/lib/background';
import { pickFile, pickPicture } from '@/lib/files';
import { DEFAULTS } from '@/lib/settings';

// The file picker is the browser's own window, so the tests say what was picked.
vi.mock('@/lib/files', () => ({ pickFile: vi.fn(), pickPicture: vi.fn() }));
// Shrinking a picture needs a real browser's canvas.
vi.mock('@/lib/background', async (original) => ({ ...(await original<typeof import('@/lib/background')>()), shrinkPicture: vi.fn() }));

const props = {
  settings: DEFAULTS,
  onchange: () => {},
  background: null as Background | null,
  onbackground: () => {},
  onexport: () => {},
  onimport: () => undefined,
};

const open = async () => {
  await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('group', { name: 'Settings' });
};

describe('SettingsPanel', () => {
  it('starts closed', () => {
    render(SettingsPanel, props);
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Settings' })).toBeNull();
  });

  it('opens a group of choices for each setting, with the current ones selected', async () => {
    render(SettingsPanel, { ...props, settings: { ...DEFAULTS, theme: 'dracula' } });
    const panel = await open();
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute('aria-expanded', 'true');
    expect(within(panel).getAllByRole('group').map((group) => group.querySelector('legend')?.textContent)).toEqual([
      'Layout',
      'Theme',
      'Density',
      'Titles',
      'Card sizing',
      'Bookmarks saved more than once',
    ]);
    expect(screen.getByRole('radio', { name: 'Grid' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dracula' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Neutral dark' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Comfortable' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'One line' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Fit content' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Mark them' })).toBeChecked();
  });

  it('reports the whole settings object when a choice changes', async () => {
    const onchange = vi.fn();
    render(SettingsPanel, { ...props, onchange });
    await open();
    await fireEvent.click(screen.getByRole('radio', { name: 'Compact' }));
    expect(onchange).toHaveBeenCalledWith({ ...DEFAULTS, density: 'compact' });
  });

  it('stays open while choosing, and closes on a click outside', async () => {
    render(SettingsPanel, props);
    await open();
    await fireEvent.click(screen.getByRole('radio', { name: 'Fixed width' }));
    expect(screen.getByRole('group', { name: 'Settings' })).toBeInTheDocument();
    await fireEvent.click(document.body);
    expect(screen.queryByRole('group', { name: 'Settings' })).toBeNull();
  });

  it('closes on Escape and gives focus back to the settings button', async () => {
    render(SettingsPanel, props);
    await open();
    screen.getByRole('radio', { name: 'Nord' }).focus();
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Settings' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus();
  });

  it('closes when the settings button is clicked again', async () => {
    render(SettingsPanel, props);
    await open();
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.queryByRole('group', { name: 'Settings' })).toBeNull();
  });

  it('opens the keyboard shortcuts over it, and Escape there leaves it open', async () => {
    render(SettingsPanel, props);
    await open();
    await fireEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    const shortcuts = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await fireEvent.keyDown(within(shortcuts).getByRole('button', { name: 'Close' }), { key: 'Escape' });
    await fireEvent.click(shortcuts);
    expect(shortcuts).not.toHaveAttribute('open');
    expect(screen.getByRole('group', { name: 'Settings' })).toBeInTheDocument();
  });

  describe('Background picture', () => {
    const picture = 'data:image/jpeg;base64,AAAA';
    const shown: Background = { picture, place: 'page', fade: 50 };
    const file = new File(['made up'], 'hills.jpg', { type: 'image/jpeg' });
    beforeEach(() => {
      vi.mocked(pickPicture).mockReset();
      vi.mocked(shrinkPicture).mockReset();
    });

    it('offers to choose one, and says it stays on this computer', async () => {
      render(SettingsPanel, props);
      await open();
      const section = screen.getByRole('region', { name: 'Background picture' });
      expect(within(section).getByRole('button', { name: 'Choose…' })).toBeInTheDocument();
      expect(section).toHaveTextContent('It stays on this computer.');
      expect(within(section).queryByRole('button', { name: 'Remove' })).toBeNull();
      expect(within(section).queryByRole('slider')).toBeNull();
    });

    it('shows a chosen picture behind the whole page, half faded', async () => {
      const onbackground = vi.fn();
      render(SettingsPanel, { ...props, onbackground });
      await open();
      vi.mocked(pickPicture).mockResolvedValue(null);
      await fireEvent.click(screen.getByRole('button', { name: 'Choose…' }));
      expect(onbackground).not.toHaveBeenCalled();

      vi.mocked(pickPicture).mockResolvedValue(file);
      vi.mocked(shrinkPicture).mockResolvedValue(picture);
      await fireEvent.click(screen.getByRole('button', { name: 'Choose…' }));
      await vi.waitFor(() => expect(onbackground).toHaveBeenCalledWith(shown));
      expect(shrinkPicture).toHaveBeenCalledWith(file);
      expect(screen.getByRole('group', { name: 'Settings' })).toBeInTheDocument();
    });

    it('says so when the file is not a picture', async () => {
      const onbackground = vi.fn();
      render(SettingsPanel, { ...props, onbackground });
      await open();
      vi.mocked(pickPicture).mockResolvedValue(file);
      vi.mocked(shrinkPicture).mockRejectedValue(new Error('not a picture'));
      await fireEvent.click(screen.getByRole('button', { name: 'Choose…' }));
      expect(await screen.findByRole('alert')).toHaveTextContent("That file isn't a picture the browser can show.");
      expect(onbackground).not.toHaveBeenCalled();
    });

    it('with a picture, offers where to show it, how faded, another one, and removing it', async () => {
      const onbackground = vi.fn();
      render(SettingsPanel, { ...props, background: { ...shown, place: 'bar', fade: 70 }, onbackground });
      await open();
      const place = screen.getByRole('group', { name: 'Show it behind' });
      expect(within(place).getAllByRole('radio').map((radio) => radio.parentElement?.textContent?.trim())).toEqual([
        'Whole page',
        'Top bar only',
        'Below the top bar',
      ]);
      expect(screen.getByRole('radio', { name: 'Top bar only' })).toBeChecked();
      expect(screen.getByRole('slider', { name: 'Fade' })).toHaveValue('70');

      await fireEvent.click(screen.getByRole('radio', { name: 'Below the top bar' }));
      expect(onbackground).toHaveBeenLastCalledWith({ picture, place: 'body', fade: 70 });
      await fireEvent.input(screen.getByRole('slider', { name: 'Fade' }), { target: { value: '20' } });
      expect(onbackground).toHaveBeenLastCalledWith({ picture, place: 'bar', fade: 20 });

      const other = 'data:image/jpeg;base64,BBBB';
      vi.mocked(pickPicture).mockResolvedValue(file);
      vi.mocked(shrinkPicture).mockResolvedValue(other);
      await fireEvent.click(screen.getByRole('button', { name: 'Change…' }));
      await vi.waitFor(() => expect(onbackground).toHaveBeenLastCalledWith({ picture: other, place: 'bar', fade: 70 }));

      await fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
      expect(onbackground).toHaveBeenLastCalledWith(null);
    });
  });

  describe('Bookmarks', () => {
    beforeEach(() => vi.mocked(pickFile).mockReset());

    it('exports from the Export button', async () => {
      const onexport = vi.fn();
      render(SettingsPanel, { ...props, onexport });
      await open();
      expect(screen.getByRole('region', { name: 'Bookmarks' })).toHaveTextContent('as a bookmarks file');
      await fireEvent.click(screen.getByRole('button', { name: 'Export' }));
      expect(onexport).toHaveBeenCalledOnce();
    });

    it('imports the picked file and closes, or stays as it was when the picker is cancelled', async () => {
      const onimport = vi.fn(() => undefined);
      render(SettingsPanel, { ...props, onimport });
      await open();
      vi.mocked(pickFile).mockResolvedValue(null);
      await fireEvent.click(screen.getByRole('button', { name: 'Import…' }));
      expect(onimport).not.toHaveBeenCalled();
      expect(screen.getByRole('group', { name: 'Settings' })).toBeInTheDocument();

      vi.mocked(pickFile).mockResolvedValue('<dl></dl>');
      await fireEvent.click(screen.getByRole('button', { name: 'Import…' }));
      await vi.waitFor(() => expect(onimport).toHaveBeenCalledWith('<dl></dl>'));
      expect(screen.queryByRole('group', { name: 'Settings' })).toBeNull();
    });

    it('asks first when spaces in the file are already here', async () => {
      const run = vi.fn();
      render(SettingsPanel, { ...props, onimport: () => ({ taken: ['Work', 'Home', 'Media'], run }) });
      vi.mocked(pickFile).mockResolvedValue('<dl></dl>');
      const ask = async () => {
        await open();
        await fireEvent.click(screen.getByRole('button', { name: 'Import…' }));
        return vi.waitFor(() => screen.getByRole('group', { name: 'Import' }));
      };

      const question = await ask();
      expect(question).toHaveTextContent('Merge the file\'s spaces into yours?');
      expect(question).toHaveTextContent('“Work”, “Home” and 1 more are already here. Keep separate adds them with a number, like “Work (2)”.');
      expect(screen.getByRole('button', { name: 'Merge' })).toHaveFocus();
      await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(screen.getByRole('button', { name: 'Import…' })).toBeInTheDocument();
      expect(run).not.toHaveBeenCalled();

      await fireEvent.click(screen.getByRole('button', { name: 'Import…' }));
      await vi.waitFor(() => screen.getByRole('button', { name: 'Keep separate' }));
      await fireEvent.click(screen.getByRole('button', { name: 'Keep separate' }));
      expect(run).toHaveBeenLastCalledWith('separate');
      expect(screen.queryByRole('group', { name: 'Settings' })).toBeNull();

      await ask();
      await fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
      expect(run).toHaveBeenLastCalledWith('merge');
    });
  });
});
