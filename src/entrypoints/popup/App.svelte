<script lang="ts">
  import { onMount } from 'svelte';
  import icon from '@/assets/icon.svg';
  import LinkIcon from '@/components/LinkIcon.svelte';
  import SaveForm from '@/components/SaveForm.svelte';
  import SessionForm from '@/components/SessionForm.svelte';
  import { getWorkspace } from '@/lib/bookmarks';
  import { countdown } from '@/lib/countdown';
  import { getLastCategoryId } from '@/lib/meta';
  import { currentPage, savePage, type Page } from '@/lib/save';
  import { hasTabs, rememberSession, requestTabs, saveSession, takeSavedSession, windowPages, type SavedSession } from '@/lib/session';
  import { getSettings } from '@/lib/settings';
  import { cycle, proto, VARIANTS } from '@/lib/prototype.svelte';
  import { openChickadee } from '@/lib/tabs';
  import { joinEmoji, placeName, toSpaces, toWebUrl, type Link, type Space } from '@/lib/tree';

  // How long "Saved to …" shows before the popup closes on its own.
  const CLOSE_AFTER_MS = 6000;

  let loaded = $state<{ page: Page | null; spaces: Space[]; lastCategoryId?: string; rootId: string } | null>(null);
  // The saved bookmark, or the saved session's name and how many links it has, where it went
  // with the space's icon, and the category it's in.
  let saved = $state<{ link: Link; place: string; count?: number; categoryId: string } | null>(null);
  // Saving the current page, or all the window's tabs as a session.
  let mode = $state<'page' | 'session'>('page');
  // How many tabs a session would save. Unknown until the `tabs` permission is granted.
  let tabCount = $state<number | null>(null);
  let notice = $state<string | null>(null);
  let error = $state<string | null>(null);
  let timer: ReturnType<typeof countdown> | undefined;
  let fading = $state(false);
  let paused = $state(false);
  // PROTOTYPE: what the last save was, for Undo to bring the form back as it was. Nothing is
  // really saved or removed. The countdown starts over instead of closing the popup, each
  // round restarting its line, so the screen can be looked at for as long as needed.
  let last = $state<{ kind: 'page'; categoryId: string; url: string; title: string } | { kind: 'session'; spaceId: string; name: string } | null>(
    null,
  );
  let restored = $state(false);
  let round = $state(0);

  const hasCategories = $derived(loaded?.spaces.some((space) => space.categories.length > 0));
  // A session is a new category, so it goes in a space, not in the "Unsorted" tab.
  const sessionSpaces = $derived(loaded?.spaces.filter((space) => space.id !== loaded!.rootId) ?? []);
  const lastSpaceId = $derived(
    loaded?.spaces.find((space) => space.categories.some((category) => category.id === loaded!.lastCategoryId))?.id,
  );

  onMount(async () => {
    try {
      const [page, workspace, lastCategoryId, settings] = await Promise.all([
        currentPage(),
        getWorkspace(),
        getLastCategoryId(),
        getSettings(),
      ]);
      Object.assign(document.documentElement.dataset, settings);
      loaded = { page, spaces: toSpaces(workspace), lastCategoryId, rootId: workspace.id };
      // A page that can't be saved, like the new tab page, starts on saving all tabs.
      if (!page || !toWebUrl(page.url)) mode = 'session';
      // Opened by the background script, after it saved all tabs the first time (#105).
      const session = await takeSavedSession();
      if (session) showSession(session);
      if (await hasTabs()) tabCount = (await windowPages()).length;
    } catch (err) {
      error = `Couldn't load your bookmarks: ${err instanceof Error ? err.message : String(err)}`;
    }
  });

  async function save(categoryId: string, url: string, title: string) {
    const { page, spaces } = loaded!;
    // The tab's icon only belongs to pages on the same site.
    const sameSite = new URL(url).hostname === new URL(page!.url).hostname;
    const icon = sameSite ? page!.favIconUrl : undefined;
    // PROTOTYPE: nothing is saved.
    void savePage;
    last = { kind: 'page', categoryId, url, title };
    const space = spaces.find((space) => space.categories.some((category) => category.id === categoryId))!;
    const place = placeName(space, space.categories.find((category) => category.id === categoryId));
    saved = {
      link: { id: '', title, url, openable: true, ...(icon && { icon }) },
      place: space.emoji ? `${space.emoji} ${place}` : place,
      categoryId,
    };
    // Pointer moves over the form don't count, so the countdown and its line start running.
    paused = false;
    timer = countdown(CLOSE_AFTER_MS, fadeOut);
  }

  async function saveTabs(spaceId: string, name: string) {
    // Firefox opens its permission prompt under the popup, which hides it. The popup asks,
    // remembers the session and closes to show the prompt, and the background script saves
    // the tabs once it's allowed (#105). The browser only asks straight from a click, so the
    // request comes first.
    // PROTOTYPE: nothing is saved, and no permission is asked for.
    if (proto) {
      const space = loaded!.spaces.find((space) => space.id === spaceId)!;
      last = { kind: 'session', spaceId, name };
      showSession({ name, place: joinEmoji(space.emoji, space.name), count: tabCount ?? 5, categoryId: '' });
      return;
    }
    if (tabCount === null && import.meta.env.BROWSER === 'firefox') {
      void requestTabs();
      const space = loaded!.spaces.find((space) => space.id === spaceId)!;
      await rememberSession(spaceId, name, joinEmoji(space.emoji, space.name));
      window.close();
      return;
    }
    if (!(await requestTabs())) {
      notice = 'Saving all tabs needs permission to read them. Nothing was saved.';
      return;
    }
    const pages = await windowPages();
    let categoryId: string;
    if (pages.length === 0) {
      notice = 'No web pages are open in this window, apart from pinned tabs.';
      return;
    }
    try {
      categoryId = await saveSession(spaceId, name, pages);
    } catch (err) {
      error = `Couldn't save: ${err instanceof Error ? err.message : String(err)}`;
      return;
    }
    const space = loaded!.spaces.find((space) => space.id === spaceId)!;
    showSession({ name, place: joinEmoji(space.emoji, space.name), count: pages.length, categoryId });
  }

  // Shows "Saved" for a session, and starts the countdown to close.
  function showSession({ name, place, count, categoryId }: SavedSession) {
    saved = { link: { id: '', title: name, url: '', openable: false }, place, count, categoryId };
    paused = false;
    timer = countdown(CLOSE_AFTER_MS, fadeOut);
  }

  // Opens the Chickadee page in a new tab, at a category if given, and closes the popup.
  async function open(categoryId?: string) {
    await openChickadee(categoryId);
    window.close();
  }

  // Closing on its own fades the message out first. Dismiss closes the popup at once.
  function fadeOut() {
    // PROTOTYPE: starts over instead of closing.
    round++;
    timer = countdown(CLOSE_AFTER_MS, fadeOut);
  }

  // PROTOTYPE: back to the form, filled in as it was. The real Undo removes what was saved first.
  function undo() {
    timer?.stop();
    saved = null;
    restored = true;
    if (last) mode = last.kind;
  }

  function onPrototypeKeydown(event: KeyboardEvent) {
    if ((event.target as Element).closest('input, textarea, select')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') cycle(event.key === 'ArrowLeft' ? -1 : 1);
  }
</script>

<!-- The countdown pauses once the pointer moves over the popup, not while it stays where it
     was when Save was clicked. -->
<main
  class:fading
  onpointermove={() => {
    paused = true;
    timer?.pause();
  }}
  onpointerleave={() => {
    paused = false;
    timer?.resume();
  }}
>
  {#if !saved && loaded}
    <button class="open" title="Opens in a new tab" onclick={() => void open()}><img src={icon} alt="" />Open the Chickadee app</button>
    <div class="modes" role="group" aria-label="Save">
      <button aria-pressed={mode === 'page'} onclick={() => (mode = 'page')}>This page</button>
      <button aria-pressed={mode === 'session'} onclick={() => (mode = 'session')}>All tabs</button>
    </div>
  {/if}
  {#if notice && !saved && mode === 'session'}
    <p class="notice warn">{notice}</p>
  {/if}
  {#if error}
    <p class="notice">{error}</p>
  {:else if saved}
    {@const categoryId = saved.categoryId}
    <div class="saved" role="status">
      {#if proto.variant === 'd'}
        <p class="heading-row"><span class="heading">Saved</span><button class="text-undo" onclick={undo}>Undo</button></p>
      {:else}
        <p class="heading">Saved</p>
      {/if}
      <div class="bookmark">
        {#if saved.count !== undefined}
          <svg class="folder" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="2" /><path d="M2 6h12" /></svg>
          <span class="title">{saved.link.title}</span>
          <span class="count">{saved.count} {saved.count === 1 ? 'bookmark' : 'bookmarks'}</span>
        {:else}
          <LinkIcon link={saved.link} />
          <span class="title">{saved.link.title}</span>
        {/if}
      </div>
      {#if proto.variant === 'b'}
        <p class="place-row">
          <span class="place" id="place" title="in {saved.place}">in {saved.place}</span>
          <span class="dot" aria-hidden="true">·</span>
          <button class="text-undo" onclick={undo}>Undo</button>
        </p>
      {:else}
        <p class="place" id="place" title="in {saved.place}">in {saved.place}</p>
      {/if}
    </div>
    <div class="buttons">
      <!-- Screen readers also read where it goes, from the line above. -->
      <button class="go" aria-describedby="place" onclick={() => void open(categoryId)}>Go to category</button>
      {#if proto.variant === 'a'}
        <button class="dismiss" onclick={undo}>Undo</button>
        <button class="dismiss" onclick={() => window.close()}>Dismiss</button>
      {:else if proto.variant === 'c'}
        <div class="split">
          <button class="half" onclick={undo}>Undo</button>
          <button class="half" onclick={() => window.close()}>Dismiss</button>
        </div>
      {:else if proto.variant === 'e'}
        <button class="dismiss" onclick={undo}>Undo</button>
      {:else}
        <button class="dismiss" onclick={() => window.close()}>Dismiss</button>
      {/if}
    </div>
    <!-- A line along the bottom that shrinks as the time runs out, like the new tab page's messages. -->
    {#key round}
      <div class="countdown" class:paused style:animation-duration="{CLOSE_AFTER_MS}ms" aria-hidden="true"></div>
    {/key}
  {:else if !loaded}
    <!-- Still loading. -->
  {:else if mode === 'session'}
    {#if sessionSpaces.length === 0}
      <p class="notice">Create a space on the new tab page first, then save tabs into it.</p>
    {:else}
      {@const back = restored && last?.kind === 'session' ? last : null}
      <SessionForm
        spaces={sessionSpaces}
        spaceId={back?.spaceId ?? lastSpaceId}
        name={back?.name}
        count={tabCount}
        onsave={saveTabs}
        oncancel={() => window.close()}
      />
    {/if}
  {:else if !loaded.page || !toWebUrl(loaded.page.url)}
    <p class="notice">Only web pages can be saved.</p>
  {:else if !hasCategories}
    <p class="notice">Create a category on the new tab page first, then save pages into it.</p>
  {:else}
    {@const back = restored && last?.kind === 'page' ? last : null}
    <SaveForm
      url={back?.url ?? loaded.page.url}
      title={back?.title ?? loaded.page.title}
      spaces={loaded.spaces}
      categoryId={back?.categoryId ?? loaded.lastCategoryId}
      onsave={save}
      oncancel={() => window.close()}
    />
  {/if}
  {#if import.meta.env.DEV}
    <!-- PROTOTYPE switcher: not part of the design. ← and → also switch. -->
    <div class="proto">
      <div class="proto-row">
        <button onclick={() => cycle(-1)} aria-label="Previous variant">‹</button>
        <span>{proto.variant.toUpperCase()} · {VARIANTS[proto.variant].name}</span>
        <button onclick={() => cycle(1)} aria-label="Next variant">›</button>
      </div>
      <span class="proto-hint">{VARIANTS[proto.variant].hint}. Save and Undo change nothing.</span>
    </div>
  {/if}
</main>

<svelte:window onkeydown={onPrototypeKeydown} />

<style>
  main {
    position: relative;
    width: 320px;
    padding: 14px 16px 16px;
  }
  /* As wide as the switch below it, and quieter than Save. */
  .open {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    height: 32px;
    /* The gap sets the way into the app apart from saving, below. */
    margin-bottom: 21px;
    border: 1px solid var(--border);
    border-radius: 8px;
    font-weight: 500;
  }
  .open:hover {
    background: var(--row-hover);
  }
  .open img {
    width: 16px;
    height: 16px;
  }
  .modes {
    display: flex;
    gap: 2px;
    margin-bottom: 12px;
    padding: 3px;
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  .modes button {
    flex: 1;
    height: 26px;
    border-radius: 6px;
    color: var(--muted);
    font-weight: 500;
  }
  .modes button:hover {
    color: var(--fg);
  }
  .modes [aria-pressed='true'] {
    background: var(--row-hover);
    color: var(--fg);
  }
  .warn {
    margin-bottom: 10px;
    color: var(--danger);
  }
  .folder {
    flex: none;
    width: 16px;
    height: 16px;
    fill: none;
    stroke: var(--muted);
    stroke-width: 1.4;
  }
  .bookmark .count {
    margin-left: auto;
    color: var(--muted);
    font-size: 12px;
    white-space: nowrap;
  }
  .notice {
    margin: 0;
    color: var(--muted);
  }
  .fading {
    opacity: 0;
    transition: opacity 150ms;
  }
  @media (prefers-reduced-motion: reduce) {
    .fading {
      transition: none;
    }
    .countdown {
      display: none;
    }
  }
  .saved {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 6px 0 4px;
    text-align: center;
    /* Long names wrap, even a single long word. */
    overflow-wrap: anywhere;
  }
  .saved p {
    margin: 0;
  }
  .heading {
    font-size: 15px;
    font-weight: 600;
  }
  /* The bookmark as it looks on the new tab page. */
  .bookmark {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: 34px;
    margin-top: 4px;
    padding: 0 10px;
    border-radius: 6px;
    background: var(--row);
  }
  .bookmark .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* One line, cut short for long names. Hovering shows it whole. */
  .place {
    max-width: 100%;
    overflow: hidden;
    color: var(--muted);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .countdown {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 2px;
    background: var(--accent);
    transform-origin: left;
    animation: shrink linear forwards;
  }
  .countdown.paused {
    animation-play-state: paused;
  }
  @keyframes shrink {
    to {
      transform: scaleX(0);
    }
  }
  /* Under the message: the way to the category across the popup, like Open the Chickadee app,
     and Dismiss quieter below it. */
  .buttons {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    margin-top: 16px;
  }
  .go {
    width: 100%;
    height: 32px;
    border: 1px solid var(--border);
    border-radius: 8px;
    font-weight: 500;
  }
  /* As big as Go to category, without its border, so its hover fills the same shape. */
  .dismiss {
    width: 100%;
    height: 32px;
    border-radius: 8px;
    color: var(--muted);
  }
  /* PROTOTYPE styles. */
  .heading-row,
  .place-row {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 8px;
    max-width: 100%;
    margin: 0;
  }
  .place-row .place {
    min-width: 0;
  }
  .dot {
    color: var(--muted);
  }
  .text-undo {
    flex: none;
    padding: 0 2px;
    border-radius: 4px;
    color: var(--accent);
    font-weight: 500;
  }
  .text-undo:hover {
    text-decoration: underline;
  }
  .split {
    display: flex;
    gap: 6px;
    width: 100%;
  }
  .half {
    flex: 1;
    height: 32px;
    border-radius: 8px;
    color: var(--muted);
  }
  .proto {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    margin: 18px -16px -16px;
    padding: 6px 10px 8px;
    background: #ff0;
    color: #000;
    font-size: 11px;
  }
  .proto-row {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: 700;
  }
  .proto button {
    padding: 0 6px;
    color: #000;
    font-size: 15px;
  }
  .proto-hint {
    text-align: center;
  }
  .buttons button:hover {
    background: var(--row-hover);
    color: var(--fg);
  }
</style>
