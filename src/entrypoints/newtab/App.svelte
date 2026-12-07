<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { dragHandleZone, setKeyboardDragTrigger, type DndEvent } from 'svelte-dnd-action';
  import { flip } from 'svelte/animate';
  import { prefersReducedMotion } from 'svelte/motion';
  import CategoryCard from '@/components/CategoryCard.svelte';
  import DeleteSpace from '@/components/DeleteSpace.svelte';
  import NewCategory from '@/components/NewCategory.svelte';
  import SearchBox from '@/components/SearchBox.svelte';
  import SettingsPanel from '@/components/SettingsPanel.svelte';
  import { readFile, toHtml, type BookmarksFile } from '@/lib/bookmarks-file';
  import SpaceForm from '@/components/SpaceForm.svelte';
  import SpaceTabs from '@/components/SpaceTabs.svelte';
  import Toast from '@/components/Toast.svelte';
  import type { PlaceGroup } from '@/components/Menu.svelte';
  import { create, getWorkspace, move, position, subscribe, update } from '@/lib/bookmarks';
  import { itemToFocus, refocus } from '@/lib/focus';
  import { isFolder, type BookmarkNode } from '@/lib/node';
  import { getActiveSpaceId, getCollapsed, getIcons, setActiveSpaceId, setCollapsed, watchCollapsed, watchIcons } from '@/lib/meta';
  import { cacheSettings, getCachedSettings, getSettings, setSettings, watchSettings, type Settings } from '@/lib/settings';
  import { defaultTitle, joinEmoji, keepUnchanged, otherCopies, sameName, toSpaces, UNSORTED, type Category, type Link, type Space } from '@/lib/tree';
  import { pickFile, saveFile } from '@/lib/files';
  import { importFile, takenSpaces, undoImport } from '@/lib/import';
  import { arrivalCategory, openInBackground } from '@/lib/tabs';
  import { merge, remove, restore, unmerge, type Merged } from '@/lib/undo';

  // Replaced on each read, never changed in place, so it needn't be deeply reactive.
  let spaces = $state.raw<Space[] | null>(null);
  let rootId = $state<string | undefined>();
  // The new space form shows under the + button. Rename and the delete question show under the
  // selected tab, `tabOffset` pixels to the left of the + button.
  let spaceForm = $state<'new' | 'rename' | 'delete' | null>(null);
  let tabOffset = $state(0);
  let spaceActions: HTMLElement;
  // The tabs get the room left of the search, less the + button and the gap before it.
  let spacesWidth = $state(0);
  let actionsWidth = $state(0);
  // The toast after a delete or a move holds how to undo it. Only the most recent can be.
  let toast = $state<{ message: string; undo?: () => void } | null>(null);
  let activeId = $state<string | undefined>();
  let error = $state<string | null>(null);
  let collapsed = $state<string[]>([]);
  let settings = $state<Settings>(getCachedSettings());

  // Space picks up a grip or a space tab for moving with the arrow keys. Enter is left alone,
  // so it still selects a space tab.
  setKeyboardDragTrigger('space');

  // The stylesheets pick the theme, density, titles and sizing from data-* attributes on <html>.
  // The first run happens before the page is drawn, so it starts with the cached settings.
  $effect(() => {
    Object.assign(document.documentElement.dataset, settings);
    cacheSettings(settings);
  });

  // The remembered space, or the first one if it no longer exists.
  const active = $derived(spaces?.find((space) => space.id === activeId) ?? spaces?.[0]);

  // The cards shown in the active space. The "Unsorted" card uses the space's own ID.
  const cardIds = $derived(
    active ? [...(active.unsorted.length > 0 ? [active.id] : []), ...active.categories.map((category) => category.id)] : [],
  );

  async function load() {
    try {
      const [workspace, icons] = await Promise.all([getWorkspace(), getIcons()]);
      rootId = workspace.id;
      spaces = keepUnchanged(toSpaces(workspace, icons), spaces);
      error = null;
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
  }

  function select(id: string) {
    if (spaceForm !== 'new') spaceForm = null;
    activeId = id;
    void setActiveSpaceId(id);
  }

  // The "Unsorted" tab holds links directly in Workspace. It isn't a folder of its own, so it
  // can't be renamed and has no categories.
  const isRealSpace = (space: Space) => space.id !== rootId;

  // The cards in the active space, in a list that dragging rearranges. Only categories can be
  // moved, the "Unsorted" card stays first and the new category button last.
  type Card = { id: string; category?: Category };
  const NEW_CATEGORY = 'new-category';
  // PROTOTYPE (#138): the bar at the bottom, or ?v=a|b|c and ?h=0|1|2, pick the empty page and
  // the empty space's hint. The choice is remembered in this browser.
  const proto = new URLSearchParams(location.search);
  const remembered = (key: string, fallback: string) => {
    try {
      return proto.get(key) ?? localStorage.getItem(`proto-${key}`) ?? fallback;
    } catch {
      return fallback;
    }
  };
  let v = $state(remembered('v', 'a'));
  let h = $state(remembered('h', '1'));
  $effect(() => {
    try {
      localStorage.setItem('proto-v', v);
      localStorage.setItem('proto-h', h);
    } catch {
      // Only a convenience.
    }
  });
  // With reduced motion, the cards jump to their new order instead of sliding.
  const flipMs = $derived(prefersReducedMotion.current ? 0 : 150);
  let cards = $derived<Card[]>(
    active
      ? [
          ...(active.unsorted.length > 0 ? [{ id: active.id }] : []),
          ...active.categories.map((category) => ({ id: category.id, category })),
          ...(isRealSpace(active) ? [{ id: NEW_CATEGORY }] : []),
        ]
      : [],
  );

  // A big space's cards are drawn a few hundred links at a time, a batch per frame, so the first
  // ones show at once instead of after all of them. Only showing another space starts over, not
  // reading the bookmarks again.
  const FIRST_BATCH = 150;
  const BATCH = 300;
  // How many links come before each card. A collapsed card shows none, and every card counts
  // as one more, so empty ones still take a turn.
  const linksBefore = $derived.by(() => {
    let sum = 0;
    return cards.map((card) => {
      const before = sum;
      const links = card.category?.links ?? (card.id === NEW_CATEGORY ? [] : (active?.unsorted ?? []));
      sum += (collapsed.includes(card.id) ? 0 : links.length) + 1;
      return before;
    });
  });
  let drawUpTo = $state(Infinity);
  const shownSpaceId = $derived(active?.id);
  $effect.pre(() => {
    void shownSpaceId;
    drawUpTo = FIRST_BATCH;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // After each frame is painted, the next batch.
    const next = () => {
      frame = requestAnimationFrame(() => {
        timer = setTimeout(() => {
          if (drawUpTo > (linksBefore.at(-1) ?? 0)) return;
          drawUpTo += BATCH;
          next();
        });
      });
    };
    next();
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  });

  function dropCard({ detail }: CustomEvent<DndEvent<Card>>) {
    // A category dropped before "Unsorted" or after the new category button goes back between them.
    const rank = (card: Card) => (card.category ? 1 : card.id === NEW_CATEGORY ? 2 : 0);
    cards = detail.items.toSorted((a, b) => rank(a) - rank(b));
    const ids = cards.filter((card) => card.category).map((card) => card.id);
    if (!active || ids.join() === active.categories.map((category) => category.id).join()) return;
    moveItem(detail.info.id, active.id, ids[ids.indexOf(detail.info.id) + 1]);
  }

  // Names a category in the open space can't take: the other categories', and Unsorted while its card shows.
  const categoryNames = (exceptId?: string) =>
    active
      ? [
          ...(active.unsorted.length > 0 ? [UNSORTED] : []),
          ...active.categories.filter((category) => category.id !== exceptId).map((category) => category.title),
        ]
      : [];

  async function saveSpace(emoji: string | null, name: string) {
    const title = joinEmoji(emoji, name);
    if (spaceForm === 'rename' && active) {
      await update(active.id, { title });
    } else if (rootId) {
      const id = await create(rootId, title);
      await load();
      select(id);
    }
    closeSpaceForm();
  }

  let bar: HTMLElement;
  let popover = $state<HTMLElement>();
  let newSpaceButton = $state<HTMLButtonElement>();
  const selectedTab = () => document.querySelector('[role="tab"][aria-selected="true"]');

  // Focus in the space form goes back to what opened it: + for a new space, and for the
  // others the selected tab's ⋯, or the tab itself when it has none.
  function closeSpaceForm() {
    const opener = spaceForm === 'new' ? () => newSpaceButton : () => document.querySelector('.tab-menu .toggle') ?? selectedTab();
    void refocus(popover, opener);
    spaceForm = null;
  }

  const addLink = (parentId: string) => (url: string, title: string) =>
    void create(parentId, title || defaultTitle(url), url);
  const updateLink = (id: string, changes: { title?: string; url?: string }) => void update(id, changes);

  // Moves are saved one after another, so quick keyboard moves can't overtake each other.
  // If one fails, reloading puts back the real order.
  let moving = Promise.resolve();
  function moveItem(id: string, parentId: string, before: string | undefined) {
    moving = moving.then(() => move(id, { parentId, before })).catch(load);
  }

  function openUnderTab(kind: 'rename' | 'delete', tab: HTMLElement) {
    // An empty space goes without asking, with Undo like everything else.
    if (kind === 'delete' && active && active.categories.length === 0 && active.unsorted.length === 0) {
      return deleteSpace(active);
    }
    tabOffset = tab.getBoundingClientRect().left - spaceActions.getBoundingClientRect().left;
    spaceForm = kind;
  }

  function deleteSpace(space: Space) {
    const deleting = deleteItem(space.id, `Deleted space “${joinEmoji(space.emoji, space.name)}”`);
    // Its tab goes away, so focus moves to the tab selected after it.
    void refocus(bar, selectedTab, deleting.then(load));
    spaceForm = null;
  }

  async function deleteItem(id: string, message: string) {
    const deleted = await remove(id);
    toast = { message, undo: () => void undoDelete(deleted) };
  }

  const deleteLink = (link: Link) => void deleteItem(link.id, `Deleted “${link.title}”`);

  // Says what an undo did, once it's done. Undoing takes a moment for a big category, space or
  // import, and a message that came up meanwhile, like one with Undo for another delete, stays.
  function confirmUndo(message: string) {
    if (toast === null) toast = { message };
  }

  async function undoDelete(deleted: BookmarkNode) {
    const leaving = document.querySelector('.toast');
    toast = null;
    const restoring = restore(deleted);
    // Focus on Undo moves to what came back, once it shows.
    void refocus(leaving, itemToFocus, restoring.then(async (id) => (await load(), id)));
    const space = deleted.parentId === rootId && isFolder(deleted);
    try {
      const id = await restoring;
      // A restored space opens again.
      if (space) {
        await load();
        select(id);
      }
    } catch {
      toast = { message: `Couldn't restore “${deleted.title}”` };
      return;
    }
    confirmUndo(`Restored ${space ? 'space ' : ''}“${deleted.title}”`);
  }

  // Where categories and links can move to: the spaces, not counting the "Unsorted" tab,
  // which holds links only, and their categories.
  const spaceLabel = (space: Space) => joinEmoji(space.emoji, space.name);
  const realSpaces = $derived((spaces ?? []).filter(isRealSpace));

  // Links saved more than once, marked unless the settings say not to.
  const alsoIn = $derived(settings.duplicates === 'mark' ? otherCopies(spaces ?? []) : new Map<string, string[]>());
  const otherSpaces = $derived<PlaceGroup[]>(
    realSpaces.length > 1
      ? [{ places: realSpaces.filter((space) => space.id !== active?.id).map((space) => ({ id: space.id, label: spaceLabel(space) })) }]
      : [],
  );
  const categories = $derived<PlaceGroup[]>(
    realSpaces
      .filter((space) => space.categories.length > 0)
      .map((space) => ({ label: spaceLabel(space), places: space.categories.map((category) => ({ id: category.id, label: category.title })) })),
  );

  // Moves to the end of `parentId`. Undo puts it back where it was, and says so with `undone`.
  async function moveTo(id: string, parentId: string, message: string, undone: string) {
    const from = await position(id);
    moveItem(id, parentId, undefined);
    toast = {
      message,
      undo: () => {
        const leaving = document.querySelector('.toast');
        toast = null;
        moveItem(id, from.parentId, from.before);
        void refocus(leaving, itemToFocus, moving.then(load).then(() => id));
        confirmUndo(undone);
      },
    };
  }

  // A space can't hold two categories with the same name, so moving into one that has it
  // returns a question for the card to ask, and merges them if the answer is Merge.
  function moveCategory(category: Category, spaceId: string) {
    const space = realSpaces.find((space) => space.id === spaceId)!;
    const same = space.categories.find((other) => sameName(other.title, category.title));
    if (same) {
      return {
        question: `Merge with ${spaceLabel(space)} › ${same.title}?`,
        detail: `${space.name} already has a category with this name.`,
        merge: () => void mergeCategory(category, same, space),
      };
    }
    void moveTo(category.id, spaceId, `Moved “${category.title}” to ${spaceLabel(space)}`, `Moved “${category.title}” back`);
  }

  async function mergeCategory(category: Category, into: Category, space: Space) {
    const merged = await merge(category.id, into.id);
    toast = { message: `Merged “${category.title}” into ${spaceLabel(space)} › ${into.title}`, undo: () => void undoMerge(merged) };
  }

  async function undoMerge(merged: Merged) {
    toast = null;
    try {
      await unmerge(merged);
    } catch {
      toast = { message: `Couldn't put back “${merged.folder.title}”` };
      return;
    }
    confirmUndo(`Put back “${merged.folder.title}”`);
  }

  function moveLink(link: Link, categoryId: string) {
    const space = realSpaces.find((space) => space.categories.some((category) => category.id === categoryId))!;
    const category = space.categories.find((category) => category.id === categoryId)!;
    void moveTo(link.id, categoryId, `Moved “${link.title}” to ${spaceLabel(space)} › ${category.title}`, `Moved “${link.title}” back`);
  }

  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

  // Named after the day, like chickadee-bookmarks-2026-11-22.html.
  async function exportFile() {
    saveFile(`chickadee-bookmarks-${new Date().toLocaleDateString('en-CA')}.html`, toHtml(await getWorkspace()));
  }

  // Imports a bookmarks file. When spaces in it are already here, returns the question to
  // ask first, and the import to run with the answer.
  function startImport(html: string) {
    const file = readFile(html);
    const taken = takenSpaces(file, realSpaces.map((space) => space.name));
    if (taken.length > 0) return { taken, run: (mode: 'merge' | 'separate') => void runImport(file, mode) };
    void runImport(file, 'merge');
  }

  async function importFromEmptyPage() {
    const html = await pickFile();
    if (html !== null) startImport(html)?.run('merge');
  }

  async function runImport(file: BookmarksFile, mode: 'merge' | 'separate') {
    if (file.spaces.length === 0 && file.loose.length === 0) {
      toast = { message: 'No bookmarks found in this file' };
      return;
    }
    const result = await importFile(file, await getWorkspace(), mode);
    if (result.created.length === 0) {
      toast = { message: result.refused > 0 ? "Couldn't add the bookmarks in this file" : 'Everything in this file is already here' };
      return;
    }
    await load();
    select(result.spaces[0]!);
    const refused = result.refused > 0 ? `. ${plural(result.refused, 'bookmark')} the browser didn't accept ${result.refused === 1 ? 'was' : 'were'} left out` : '';
    toast = {
      message: `Imported ${plural(result.links, 'bookmark')} in ${plural(result.spaces.length, 'space')}${refused}`,
      undo: async () => {
        toast = null;
        await undoImport(result.created);
        confirmUndo('Removed the imported bookmarks');
      },
    };
  }

  function saveCollapsed(ids: string[]) {
    collapsed = ids;
    void setCollapsed(ids);
  }

  function toggle(id: string) {
    saveCollapsed(collapsed.includes(id) ? collapsed.filter((other) => other !== id) : [...collapsed, id]);
  }

  function saveSettings(next: Settings) {
    settings = next;
    void setSettings(next);
  }

  // How long a card stays outlined after Chickadee was opened at its category.
  const ARRIVAL_MS = 4000;
  let arrivedId = $state<string | null>(null);

  // Opened at a category, from the popup's "Go to category": shows its space, opens its card,
  // scrolls to it and outlines it for a moment. The address is cleared, so a reload stays put.
  async function arrive(categoryId: string) {
    history.replaceState(null, '', location.pathname);
    const space = spaces?.find((space) => space.categories.some((category) => category.id === categoryId));
    if (!space) return;
    select(space.id);
    if (collapsed.includes(categoryId)) toggle(categoryId);
    arrivedId = categoryId;
    await tick();
    // Every card, so the ones before it have their height.
    drawUpTo = Infinity;
    await tick();
    document.querySelector('.slot.arrived')?.scrollIntoView({ block: 'nearest' });
    setTimeout(() => (arrivedId = null), ARRIVAL_MS);
  }

  // Both only touch the active space, so other spaces keep their own state.
  const collapseAll = () => saveCollapsed([...new Set([...collapsed, ...cardIds])]);
  const expandAll = () => saveCollapsed(collapsed.filter((id) => !cardIds.includes(id)));

  onMount(() => {
    const unsubscribe = subscribe(load);
    const stopWatchingCollapsed = watchCollapsed((ids) => (collapsed = ids));
    const stopWatchingSettings = watchSettings((next) => (settings = next));
    // The popup saves a page's icon just after the bookmark, so it can arrive after the reload.
    const stopWatchingIcons = watchIcons(load);
    void (async () => {
      [activeId, collapsed, settings] = await Promise.all([getActiveSpaceId(), getCollapsed(), getSettings()]);
      await load();
      const target = arrivalCategory(location.hash);
      if (target) await arrive(target);
    })();
    return () => {
      unsubscribe();
      stopWatchingCollapsed();
      stopWatchingSettings();
      stopWatchingIcons();
    };
  });
</script>

<header class="bar" bind:this={bar}>
  <div class="spaces" bind:clientWidth={spacesWidth}>
    {#if spaces && spaces.length > 0}
      <SpaceTabs
        {spaces}
        activeId={active?.id}
        unsortedId={rootId}
        room={spacesWidth - actionsWidth - 8}
        onselect={select}
        onmove={(id, before) => rootId && moveItem(id, rootId, before)}
        onrename={(tab) => openUnderTab('rename', tab)}
        ondelete={(tab) => openUnderTab('delete', tab)}
      />
    {/if}
    <div class="space-actions" bind:this={spaceActions} bind:clientWidth={actionsWidth}>
      {#if spaces}
        <button class="new-space" aria-label="New space" bind:this={newSpaceButton} onclick={() => (spaceForm = 'new')}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
        </button>
      {/if}
      {#if spaceForm}
        <div class="popover" style:left="{spaceForm === 'new' ? 0 : tabOffset}px" bind:this={popover}>
          {#if spaceForm === 'delete'}
            {#if active}
              {@const space = active}
              <DeleteSpace {space} ondelete={() => deleteSpace(space)} oncancel={closeSpaceForm} />
            {/if}
          {:else}
            {#key spaceForm}
              <SpaceForm
                heading={spaceForm === 'new' ? 'New space' : 'Rename space'}
                emoji={spaceForm === 'rename' ? active?.emoji : null}
                name={spaceForm === 'rename' ? active?.name : ''}
                taken={(spaces ?? []).filter((space) => spaceForm === 'new' || space.id !== active?.id).map((space) => space.name)}
                onsave={saveSpace}
                oncancel={closeSpaceForm}
              />
            {/key}
          {/if}
        </div>
      {/if}
    </div>
  </div>
  <div class="end">
    {#if cardIds.length > 0}
      <div class="actions">
        <button onclick={collapseAll}>Collapse all</button>
        <button onclick={expandAll}>Expand all</button>
      </div>
    {/if}
    {#if spaces && spaces.length > 0}
      <SearchBox {spaces} onopen={(url, background) => (background ? void openInBackground([url]) : location.assign(url))} />
    {/if}
    <SettingsPanel {settings} onchange={saveSettings} onexport={() => void exportFile()} onimport={startImport} />
  </div>
</header>

<main>
  {#if error}
    <p class="notice">Couldn't load your bookmarks: {error}</p>
  {:else if spaces === null}
    <!-- Still loading. Rendering nothing avoids flashing the empty state. -->
  {:else if spaces.length === 0}
    {#if v === 'a'}
      <div class="notice">
        <p class="lead">Your workspace is empty.</p>
        <p>Start with a space for each part of your life, like Work or Home. Spaces show as tabs at the top.</p>
        <div class="choices">
          <button class="main" onclick={() => (spaceForm = 'new')}>New space</button>
          <button class="second" onclick={() => void importFromEmptyPage()}>Import bookmarks…</button>
        </div>
        <p class="small">Spaces are folders inside <strong class="path">Other Bookmarks › Workspace</strong> in your browser's bookmarks.</p>
      </div>
    {:else if v === 'b'}
      <div class="notice">
        <p class="lead">Your workspace is empty.</p>
        <p>Start with a space for each part of your life, like Work or Home. Spaces show as tabs at the top.</p>
        <div class="choices">
          <button class="main" onclick={() => (spaceForm = 'new')}>Create your first space</button>
        </div>
        <p>Already have bookmarks? <button class="link" onclick={() => void importFromEmptyPage()}>Import them</button> from another browser or tool.</p>
        <p class="small">Spaces are folders inside <strong class="path">Other Bookmarks › Workspace</strong> in your browser's bookmarks.</p>
      </div>
    {:else}
      <div class="notice wide">
        <p class="lead">Your workspace is empty.</p>
        <div class="tiles">
          <div class="tile">
            <h3>Start fresh</h3>
            <p>Make a space for one part of your life, like Work or Home. It shows as a tab at the top.</p>
            <button class="main" onclick={() => (spaceForm = 'new')}>New space</button>
          </div>
          <div class="tile">
            <h3>Bring your bookmarks</h3>
            <p>From another browser, or a tool like Raindrop.io or Toby.</p>
            <button class="second" onclick={() => void importFromEmptyPage()}>Import bookmarks…</button>
          </div>
        </div>
        <p class="small">Spaces are folders inside <strong class="path">Other Bookmarks › Workspace</strong> in your browser's bookmarks.</p>
      </div>
    {/if}
  {:else if active}
    {#if h === '1' && isRealSpace(active) && active.categories.length === 0 && active.unsorted.length === 0}
      <p class="space-hint">This space is empty. Add a category to hold its bookmarks, like “Reading” or “Tools”.</p>
    {/if}
    <div
      class="cards"
      aria-label="Categories"
      use:dragHandleZone={{
        items: cards,
        type: 'category',
        flipDurationMs: flipMs,
        zoneTabIndex: -1,
        dropTargetStyle: {},
        useCursorForDetection: true,
      }}
      onconsider={({ detail }) => (cards = detail.items)}
      onfinalize={dropCard}
    >
      {#each cards as card, i (card.id)}
        <div class="slot" class:arrived={card.id === arrivedId} data-id={card.id} aria-label={card.category?.title ?? (card.id === NEW_CATEGORY ? 'New category' : UNSORTED)} animate:flip={{ duration: flipMs }}>
          {#if linksBefore[i]! >= drawUpTo}
            <!-- Drawn with a later batch. -->
          {:else if card.category}
            {@const category = card.category}
            <CategoryCard
              id={category.id}
              title={category.title}
              links={category.links}
              collapsed={collapsed.includes(category.id)}
              ontoggle={() => toggle(category.id)}
              onrename={(title) => void update(category.id, { title })}
              taken={categoryNames(category.id)}
              ondelete={() => void deleteItem(category.id, `Deleted “${category.title}”`)}
              onopenall={(urls) => void openInBackground(urls)}
              onadd={addLink(category.id)}
              onupdatelink={updateLink}
              ondeletelink={deleteLink}
              onmovelink={(id, before) => moveItem(id, category.id, before)}
              spaces={otherSpaces}
              onmove={(spaceId) => moveCategory(category, spaceId)}
              linkPlaces={categories}
              onmovelinkto={moveLink}
              {alsoIn}
            />
          {:else if card.id === NEW_CATEGORY}
            <NewCategory oncreate={(title) => void create(active.id, title)} taken={categoryNames()} hint={h === '2' && active.categories.length === 0 && active.unsorted.length === 0} />
          {:else}
            <CategoryCard
              id={active.id}
              title={UNSORTED}
              links={active.unsorted}
              collapsed={collapsed.includes(active.id)}
              ontoggle={() => toggle(active.id)}
              onopenall={(urls) => void openInBackground(urls)}
              onadd={addLink(active.id)}
              onupdatelink={updateLink}
              ondeletelink={deleteLink}
              onmovelink={(id, before) => moveItem(id, active.id, before)}
              linkPlaces={categories}
              onmovelinkto={moveLink}
              {alsoIn}
            />
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</main>

{#if toast}
  <!-- Keyed, so a new delete restarts the countdown. -->
  {#key toast}
    <Toast message={toast.message} onundo={toast.undo} ondismiss={() => (toast = null)} />
  {/key}
{/if}


<!-- PROTOTYPE (#138) -->
<div class="proto-bar">
  <span>Empty page</span>
  {#each [{ key: 'a', label: 'A. Two buttons' }, { key: 'b', label: 'B. One button' }, { key: 'c', label: 'C. Two choices' }] as option}
    <button class:on={v === option.key} onclick={() => (v = option.key)}>{option.label}</button>
  {/each}
  <span>Empty space</span>
  {#each [{ key: '0', label: 'No hint' }, { key: '1', label: 'Hint above' }, { key: '2', label: 'Hint in card' }] as option}
    <button class:on={h === option.key} onclick={() => (h = option.key)}>{option.label}</button>
  {/each}
</div>

<style>
  .bar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 52px;
    padding: 0 16px;
    border-bottom: 1px solid var(--border);
    background: var(--bar);
  }
  .spaces {
    display: flex;
    flex: 1 1 0;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .space-actions {
    position: relative;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .new-space {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    color: var(--muted);
  }
  .new-space:hover {
    background: var(--row-hover);
    color: var(--fg);
  }
  .new-space svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
  }
  .popover {
    position: absolute;
    top: calc(100% + 10px);
    left: 0;
    z-index: 20;
  }
  .end {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
  }
  .actions {
    display: flex;
    gap: 4px;
  }
  .actions button {
    height: 30px;
    padding: 0 10px;
    border-radius: 8px;
    color: var(--muted);
    font-size: 12px;
  }
  .actions button:hover {
    background: var(--row-hover);
    color: var(--fg);
  }
  main {
    padding: 20px;
  }
  .cards {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 16px;
  }
  /* Fixed sizing: columns of one card width, stretched to fill the row. */
  :global(:root[data-sizing='fixed']) .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--card-width), 1fr));
    align-items: start;
  }
  /* The card Chickadee was opened at: an accent outline that softly pulses three times, then
     fades out, over ARRIVAL_MS. With reduced motion, it stays still instead. */
  .arrived {
    border-radius: 10px;
    outline: 2px solid var(--accent);
    outline-offset: 3px;
    animation: arrived 4000ms ease-in-out forwards;
  }
  @keyframes arrived {
    from {
      outline-color: transparent;
    }
    12%,
    44%,
    76% {
      outline-color: var(--accent);
    }
    28%,
    60% {
      outline-color: color-mix(in srgb, var(--accent) 30%, transparent);
    }
    to {
      outline-color: transparent;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .arrived {
      animation: none;
    }
  }
  .notice {
    max-width: 520px;
    margin: 60px auto;
    color: var(--muted);
    text-align: center;
  }
  .notice strong {
    color: var(--fg);
  }
  .notice .lead {
    color: var(--fg);
    font-size: 1.25em;
    font-weight: 600;
  }
  .notice .path {
    white-space: nowrap;
  }
  .notice .small {
    margin-top: 28px;
    font-size: 0.92em;
  }
  .choices {
    display: flex;
    justify-content: center;
    gap: 10px;
    margin: 18px 0;
  }
  .notice .main,
  .notice .second {
    padding: 7px 16px;
    border-radius: 7px;
    font-weight: 600;
  }
  .notice .main {
    background: var(--accent-fill);
    color: var(--bg);
  }
  .notice .main:hover {
    filter: brightness(1.1);
  }
  .notice .second {
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--fg);
  }
  .notice .second:hover {
    background: var(--row-hover);
  }
  .notice .link {
    color: var(--accent-text);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .notice.wide {
    max-width: 640px;
  }
  .tiles {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-top: 20px;
    text-align: left;
  }
  .tile {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 16px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--card);
  }
  .tile h3 {
    margin: 0 0 6px;
    color: var(--fg);
    font-size: 1.05em;
  }
  .tile p {
    flex: 1;
    margin: 0 0 14px;
  }
  .proto-bar {
    position: fixed;
    bottom: 12px;
    left: 50%;
    z-index: 100;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 6px 10px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--card);
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.3);
    transform: translateX(-50%);
    font-size: 12px;
    white-space: nowrap;
  }
  .proto-bar span {
    margin: 0 4px 0 8px;
    color: var(--muted);
  }
  .proto-bar button {
    padding: 3px 8px;
    border-radius: 6px;
  }
  .proto-bar button:hover {
    background: var(--row-hover);
  }
  .proto-bar button.on {
    background: var(--accent-fill);
    color: var(--bg);
  }
  .space-hint {
    margin: 0 0 12px;
    color: var(--muted);
  }
</style>
