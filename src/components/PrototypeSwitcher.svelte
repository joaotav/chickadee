<script lang="ts">
  // PROTOTYPE for the space tab menu (#114). Throwaway: it lives only on the
  // prototype/space-tab-menu branch. Floats at the bottom of the new tab page.
  import { proto, remember, VARIANTS, type Variant } from '@/lib/prototype.svelte';

  const keys = Object.keys(VARIANTS) as Variant[];

  function cycle(by: number) {
    proto.variant = keys[(keys.indexOf(proto.variant) + by + keys.length) % keys.length]!;
  }

  $effect(() => {
    remember(proto.variant);
  });
</script>

<div class="switcher">
  <div class="row">
    <span class="tag">Prototype</span>
    <button type="button" class="arrow" aria-label="Previous" onclick={() => cycle(-1)}>‹</button>
    <span class="value">{keys.indexOf(proto.variant) + 1} · {VARIANTS[proto.variant].name}</span>
    <button type="button" class="arrow" aria-label="Next" onclick={() => cycle(1)}>›</button>
  </div>
  <p class="hint">{VARIANTS[proto.variant].hint}</p>
</div>

<style>
  .switcher {
    position: fixed;
    bottom: 16px;
    left: 50%;
    z-index: 100;
    width: 340px;
    transform: translateX(-50%);
    padding: 8px 10px;
    border: 2px solid #ffd60a;
    border-radius: 10px;
    background: #000;
    color: #fff;
    font: 12px/1.3 system-ui, sans-serif;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .tag {
    padding: 2px 8px;
    border-radius: 999px;
    background: #ffd60a;
    color: #000;
    font-weight: 700;
  }
  .value {
    flex: 1;
    text-align: center;
    font-weight: 600;
  }
  .hint {
    margin: 6px 0 0;
    color: #aaa;
  }
  button {
    color: #fff;
  }
  button:hover {
    background: #555;
  }
  .arrow {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    font-size: 16px;
    line-height: 1;
  }
</style>
