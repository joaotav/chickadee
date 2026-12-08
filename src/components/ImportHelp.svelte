<script lang="ts">
  // PROTOTYPE (#138): what Import reads and how it arranges a file, from the empty page.
  let { onimport }: { onimport: () => void } = $props();

  let dialog: HTMLDialogElement;

  // The browser's own name for where it shows its bookmarks, when it can be told apart.
  const manager = (() => {
    if (import.meta.env.BROWSER === 'firefox') return "Firefox's bookmark manager";
    const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands.map((item) => item.brand) ?? [];
    if (brands.includes('Microsoft Edge')) return "Edge's favorites";
    if (brands.includes('Brave')) return "Brave's bookmark manager";
    if (brands.includes('Google Chrome')) return "Chrome's bookmark manager";
    return "your browser's bookmark manager";
  })();

  /** Opens the window. Closing it gives focus back to what had it. */
  export function show() {
    dialog.showModal();
  }
</script>

<!-- A click outside the window lands on the dialog itself, which only its backdrop shows. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} aria-labelledby="import-help-heading" onclick={(event) => event.target === dialog && dialog.close()}>
  <div class="content">
    <h2 id="import-help-heading">Importing bookmarks</h2>
    <section>
      <h3>Where Chickadee keeps your bookmarks</h3>
      <p>
        Chickadee keeps your bookmarks in <strong>Other Bookmarks › Chickadee</strong>, in {manager}. A folder
        inside the Chickadee folder becomes a space, and the folders inside it become categories of that space. Bookmarks are stored inside
        categories.
      </p>
    </section>
    <!-- The same bookmarks as the browser's bookmark manager shows them, and as Chickadee does. -->
    <div class="diagram" aria-hidden="true">
      <div class="side">
        <span class="caption">In your browser's bookmarks</span>
        <ul class="tree">
          <li style:--depth="0"><svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4.5v8h13v-7h-6.5l-1.5-1.5h-5z" /></svg>Other Bookmarks</li>
          <li style:--depth="1"><svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4.5v8h13v-7h-6.5l-1.5-1.5h-5z" /></svg>Chickadee</li>
          <li style:--depth="2"><svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4.5v8h13v-7h-6.5l-1.5-1.5h-5z" /></svg>💼 Work <span class="tag">space</span></li>
          <li style:--depth="3"><svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4.5v8h13v-7h-6.5l-1.5-1.5h-5z" /></svg>Q3 2026 Report <span class="tag">category</span></li>
          <li style:--depth="4"><svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h8v11l-4-3-4 3z" /></svg>Q3 2026 Slides <span class="tag">bookmark</span></li>
          <li style:--depth="3"><svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h8v11l-4-3-4 3z" /></svg>Work Calendar <span class="tag">unsorted</span></li>
        </ul>
      </div>
      <div class="side">
        <span class="caption">In Chickadee</span>
        <div class="page">
          <div class="bar"><span class="tab">💼 Work</span></div>
          <div class="cards">
            <div class="card"><b>Unsorted</b><span class="row">Work Calendar</span></div>
            <div class="card"><b>Q3 2026 Report</b><span class="row">Q3 2026 Slides</span></div>
          </div>
        </div>
      </div>
    </div>
    <section>
      <h3>Moving existing bookmarks to Chickadee</h3>
      <p>
        Move a folder from your browser's bookmarks into <strong>Other Bookmarks › Chickadee</strong> and it becomes a space.
        Bookmarks saved directly inside spaces are placed in an <strong>Unsorted</strong> category so that you can organize them
        later.
      </p>
    </section>
    <section>
      <h3>Importing from another browser or tool</h3>
      <p>
        In the other browser or tool, export your bookmarks as an HTML file, then choose <strong>Import bookmarks</strong> below.
        The file's top folders become spaces, and the folders inside them become categories. Imported bookmarks are added
        alongside the ones you already have.
      </p>
    </section>
    <div class="actions">
      <button onclick={() => dialog.close()}>Close</button>
      <button
        class="primary"
        onclick={() => {
          dialog.close();
          onimport();
        }}>Import bookmarks</button
      >
    </div>
  </div>
</dialog>

<style>
  /* The same window as Keyboard shortcuts. */
  dialog {
    width: 560px;
    max-width: calc(100vw - 32px);
    max-height: calc(100vh - 32px);
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--card);
    box-shadow: 0 12px 32px #0006;
    color: var(--fg);
    font-size: 15px;
    text-align: left;
  }
  dialog::backdrop {
    background: #0006;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
  }
  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
  }
  h3 {
    margin: 0 0 4px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  p {
    margin: 0;
  }
  .diagram {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    padding: 12px;
    border-radius: 8px;
    background: var(--bg);
    font-size: 13px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .caption {
    color: var(--muted);
    font-size: 12px;
  }
  .tree {
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .tree li {
    display: flex;
    align-items: center;
    gap: 6px;
    padding-left: calc(var(--depth) * 14px);
    white-space: nowrap;
  }
  .icon {
    flex: none;
    width: 14px;
    height: 14px;
    fill: none;
    stroke: var(--muted);
    stroke-width: 1.2;
    stroke-linejoin: round;
  }
  .tag {
    padding: 0 6px;
    border-radius: 999px;
    background: var(--row);
    color: var(--accent-text);
    font-size: 11px;
  }
  .page {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: 6px;
  }
  .page .bar {
    padding: 6px;
    border-bottom: 1px solid var(--border);
    background: var(--bar);
  }
  .tab {
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--row);
  }
  .cards {
    display: flex;
    gap: 6px;
    padding: 8px 6px;
  }
  .card {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 6px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--card);
    font-size: 12px;
  }
  .row {
    padding: 2px 6px;
    border-radius: 4px;
    background: var(--row);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  .actions button {
    height: 28px;
    padding: 0 12px;
    border: 1px solid var(--border);
    border-radius: 7px;
    color: var(--muted);
  }
  .actions button:hover {
    background: var(--row);
    color: var(--fg);
  }
  .actions .primary {
    border-color: transparent;
    background: var(--accent-fill);
    color: var(--bg);
    font-weight: 600;
  }
  .actions .primary:hover {
    background: var(--accent-fill);
    color: var(--bg);
    filter: brightness(1.1);
  }
</style>
