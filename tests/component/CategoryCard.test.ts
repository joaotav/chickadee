import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import CategoryCard from '@/components/CategoryCard.svelte';
import type { Link } from '@/lib/tree';

const links: Link[] = [
  { id: 'l1', title: 'GitHub', url: 'https://github.com', openable: true },
  { id: 'l2', title: 'GitLab', url: 'https://gitlab.com', openable: true },
];
const props = {
  id: 'c1',
  title: 'Repos',
  links,
  collapsed: false,
  ontoggle: () => {},
  onadd: () => {},
  onupdatelink: () => {},
  ondeletelink: () => {},
  onopenall: () => {},
  onmovelink: () => {},
};

describe('CategoryCard', () => {
  it('shows the category name, its link count and its links', () => {
    render(CategoryCard, props);
    expect(screen.getByRole('heading', { name: /Repos/ })).toHaveTextContent('2');
    expect(screen.getAllByRole('link')).toEqual([
      screen.getByRole('link', { name: 'GitHub' }),
      screen.getByRole('link', { name: 'GitLab' }),
    ]);
  });

  it('says so when the category has no links', () => {
    render(CategoryCard, { ...props, links: [] });
    expect(screen.getByText('No bookmarks yet')).toBeInTheDocument();
  });

  it('toggles when the header is clicked', async () => {
    const ontoggle = vi.fn();
    render(CategoryCard, { ...props, ontoggle });
    await fireEvent.click(screen.getByRole('button', { name: /^Repos/ }));
    expect(ontoggle).toHaveBeenCalledOnce();
  });

  it('tells screen readers whether it is expanded, and which element it controls', () => {
    render(CategoryCard, props);
    const header = screen.getByRole('button', { name: /^Repos/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(header.getAttribute('aria-controls')!)).toContainElement(screen.getAllByRole('link')[0]!);
  });

  it('hides its links when collapsed', () => {
    render(CategoryCard, { ...props, collapsed: true });
    expect(screen.getByRole('button', { name: /^Repos/ })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryAllByRole('link')).toEqual([]);
  });

  it('removes and restores its links when collapsed state changes', async () => {
    const { rerender } = render(CategoryCard, props);
    await rerender({ ...props, collapsed: true });
    await vi.waitFor(() => expect(screen.queryAllByRole('link')).toEqual([]));
    await rerender({ ...props, collapsed: false });
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('only offers Open all bookmarks when it cannot be renamed or deleted, like the Unsorted card', async () => {
    render(CategoryCard, props);
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for Repos' }));
    expect(screen.getAllByRole('button').map((button) => button.textContent?.trim())).toContain('Open all bookmarks');
    expect(screen.queryByRole('button', { name: 'Rename' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('lists Open all bookmarks first, then Rename, then Delete', async () => {
    render(CategoryCard, { ...props, onrename: () => {}, ondelete: () => {} });
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for Repos' }));
    const items = screen.getByRole('button', { name: 'Rename' }).parentElement!;
    expect([...items.children].map((item) => item.textContent)).toEqual(['Open all bookmarks', 'Rename', 'Delete']);
  });

  it('has no menu at all without links it could open', () => {
    render(CategoryCard, { ...props, links: [{ id: 'l3', title: 'Bookmarklet', url: 'javascript:void 0', openable: false }] });
    expect(screen.queryByRole('button', { name: 'Actions for Repos' })).toBeNull();
  });

  it('renames itself inline from its menu', async () => {
    const onrename = vi.fn();
    render(CategoryCard, { ...props, onrename, ondelete: () => {} });
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for Repos' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    const field = screen.getByRole('textbox', { name: 'Category name' });
    await fireEvent.input(field, { target: { value: 'Code' } });
    await fireEvent.keyDown(field, { key: 'Enter' });
    expect(onrename).toHaveBeenCalledWith('Code');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('refuses to be renamed to the name of another category in its space', async () => {
    const onrename = vi.fn();
    render(CategoryCard, { ...props, taken: ['Docs'], onrename, ondelete: () => {} });
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for Repos' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    const field = screen.getByRole('textbox', { name: 'Category name' });
    await fireEvent.input(field, { target: { value: 'DOCS' } });
    await fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.getByText("There's already a category called “Docs”")).toHaveRole('alert');
    expect(onrename).not.toHaveBeenCalled();
    await fireEvent.input(field, { target: { value: 'repos' } });
    await fireEvent.keyDown(field, { key: 'Enter' });
    expect(onrename).toHaveBeenCalledWith('repos');
  });

  it("passes link edits on with the link's ID", async () => {
    const onupdatelink = vi.fn();
    render(CategoryCard, { ...props, onupdatelink });
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for GitLab' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Edit bookmark' }));
    await fireEvent.input(screen.getByRole('textbox', { name: 'Title' }), { target: { value: 'Lab' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onupdatelink).toHaveBeenCalledWith('l2', { title: 'Lab' });
  });

  it('deletes itself, or one of its links, from their menus', async () => {
    const ondelete = vi.fn();
    const ondeletelink = vi.fn();
    render(CategoryCard, { ...props, onrename: () => {}, ondelete, ondeletelink });
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for Repos' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(ondelete).toHaveBeenCalledOnce();
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for GitLab' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(ondeletelink).toHaveBeenCalledWith(links[1]);
  });

  const many: Link[] = Array.from({ length: 11 }, (_, i) => ({
    id: `m${i}`,
    title: `Page ${i}`,
    url: `https://example.com/${i}`,
    openable: true,
  }));
  const openAll = () => fireEvent.click(screen.getByRole('button', { name: 'Open all bookmarks' }));
  const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Actions for Repos' }));

  it('opens up to 10 web links at once without asking, skipping the others', async () => {
    const onopenall = vi.fn();
    const bookmarklet: Link = { id: 'b', title: 'Bookmarklet', url: 'javascript:void 0', openable: false };
    render(CategoryCard, { ...props, links: [...many.slice(0, 10), bookmarklet], onopenall });
    await openMenu();
    await openAll();
    expect(onopenall).toHaveBeenCalledWith(many.slice(0, 10).map((link) => link.url));
    expect(screen.queryByRole('group', { name: 'Open all bookmarks' })).toBeNull();
  });

  it('asks first when there are more than 10, and opens them on confirm', async () => {
    const onopenall = vi.fn();
    render(CategoryCard, { ...props, links: many, onopenall });
    await openMenu();
    await openAll();
    expect(onopenall).not.toHaveBeenCalled();
    const confirm = screen.getByRole('group', { name: 'Open all bookmarks' });
    expect(confirm).toHaveTextContent('Open 11 tabs?');
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
    await fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(onopenall).toHaveBeenCalledWith(many.map((link) => link.url));
    expect(screen.queryByRole('group', { name: 'Open all bookmarks' })).toBeNull();
  });

  it('opens nothing when the question is cancelled, dismissed with Escape or by a press outside', async () => {
    const onopenall = vi.fn();
    render(CategoryCard, { ...props, links: many, onopenall });
    await openMenu();
    await openAll();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group', { name: 'Open all bookmarks' })).toBeNull();
    await openMenu();
    await openAll();
    await fireEvent.keyDown(screen.getByRole('button', { name: 'Open' }), { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Open all bookmarks' })).toBeNull();
    await openMenu();
    await openAll();
    await fireEvent.pointerDown(screen.getByText('Open 11 tabs?'));
    expect(screen.getByRole('group', { name: 'Open all bookmarks' })).toBeInTheDocument();
    await fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('group', { name: 'Open all bookmarks' })).toBeNull();
    expect(onopenall).not.toHaveBeenCalled();
  });

  it('moves itself to another space, from Move to… in its menu', async () => {
    const onmove = vi.fn();
    const spaces = [{ places: [{ id: 's2', label: '🏠 Home' }] }];
    render(CategoryCard, { ...props, onrename: () => {}, ondelete: () => {}, spaces, onmove });
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for Repos' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Move to…' }));
    await fireEvent.click(screen.getByRole('button', { name: '🏠 Home' }));
    expect(onmove).toHaveBeenCalledWith('s2');
  });

  it('asks before merging into a category of the same name in the space it moves to', async () => {
    const merge = vi.fn();
    const onmove = vi.fn(() => ({ question: 'Merge with 🏠 Home › Repos?', detail: 'Home already has a category with this name.', merge }));
    const spaces = [{ places: [{ id: 's2', label: '🏠 Home' }] }];
    render(CategoryCard, { ...props, onrename: () => {}, ondelete: () => {}, spaces, onmove });
    const pick = async () => {
      await fireEvent.click(screen.getByRole('button', { name: 'Actions for Repos' }));
      await fireEvent.click(screen.getByRole('button', { name: 'Move to…' }));
      await fireEvent.click(screen.getByRole('button', { name: '🏠 Home' }));
      return screen.getByRole('group', { name: 'Merge Repos' });
    };

    let question = await pick();
    expect(question).toHaveTextContent('Merge with 🏠 Home › Repos?');
    expect(question).toHaveTextContent('Home already has a category with this name.');
    expect(screen.getByRole('button', { name: 'Merge' })).toHaveFocus();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(question).not.toBeInTheDocument();
    question = await pick();
    await fireEvent.keyDown(question, { key: 'Escape' });
    expect(question).not.toBeInTheDocument();
    expect(merge).not.toHaveBeenCalled();

    question = await pick();
    await fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    expect(merge).toHaveBeenCalledOnce();
    expect(question).not.toBeInTheDocument();
  });

  it('offers Move to… only when there is another space', async () => {
    render(CategoryCard, { ...props, onrename: () => {}, ondelete: () => {}, spaces: [], onmove: () => {} });
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for Repos' }));
    expect(screen.queryByRole('button', { name: 'Move to…' })).toBeNull();
  });

  it('lets its links move to any category but this one', async () => {
    const onmovelinkto = vi.fn();
    const linkPlaces = [
      {
        label: '💼 Work',
        places: [
          { id: 'c1', label: 'Repos' },
          { id: 'c2', label: 'Docs' },
        ],
      },
      { label: '🏠 Home', places: [{ id: 'c3', label: 'Media' }] },
    ];
    render(CategoryCard, { ...props, linkPlaces, onmovelinkto });
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for GitHub' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Move to…' }));
    expect(screen.queryByRole('button', { name: 'Repos' })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Docs' }));
    expect(onmovelinkto).toHaveBeenCalledWith(links[0], 'c2');
  });
});
