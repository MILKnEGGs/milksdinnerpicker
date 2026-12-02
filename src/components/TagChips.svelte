<script lang="ts">
  import { addTag } from '../lib/data';
  import { app, save } from '../lib/store.svelte';

  // Tick the tags that describe a place, or type a new one.
  let { selected = $bindable(), onchange }: { selected: string[]; onchange?: () => void } = $props();

  let adding = $state(false);
  let text = $state('');

  function toggle(t: string) {
    selected = selected.includes(t) ? selected.filter((x) => x !== t) : [...selected, t];
    onchange?.();
  }

  function add(e: SubmitEvent) {
    e.preventDefault();
    const name = addTag(app.d, text);
    if (name && !selected.includes(name)) selected = [...selected, name];
    text = '';
    adding = false;
    save();
    onchange?.();
  }
</script>

<div class="chips">
  {#each app.d.tags as t (t.name)}
    <button type="button" class="chip small-chip" class:on={selected.includes(t.name)} aria-pressed={selected.includes(t.name)} onclick={() => toggle(t.name)}>{t.name}</button>
  {/each}
  {#if !adding}
    <button type="button" class="chip small-chip guess" onclick={() => (adding = true)}>+ New tag</button>
  {/if}
</div>
{#if adding}
  <form class="row" style="flex-wrap:nowrap" onsubmit={add}>
    <!-- svelte-ignore a11y_autofocus -->
    <input class="input" bind:value={text} placeholder="e.g. thai, date night" autofocus />
    <button class="btn primary" disabled={!text.trim()}>Add</button>
    <button type="button" class="btn ghost" onclick={() => (adding = false)}>Cancel</button>
  </form>
{/if}
