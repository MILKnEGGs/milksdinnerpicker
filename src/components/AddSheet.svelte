<script lang="ts">
  import { addVisit, KINDS, newPlace, today } from '../lib/data';
  import { app, go, save, toast } from '../lib/store.svelte';
  import type { Kind } from '../lib/types';
  import Sheet from './Sheet.svelte';
  import TagChips from './TagChips.svelte';

  let { onclose, kind: startKind }: { onclose: () => void; kind?: Kind } = $props();

  // svelte-ignore state_referenced_locally
  let kind = $state<Kind>(startKind ?? 'out');
  let name = $state('');
  let tags = $state<string[]>([]);
  let been = $state(false);
  let lastDate = $state('');

  const dupe = $derived(name.trim() ? app.d.places.find((p) => p.kind === kind && p.name.trim().toLowerCase() === name.trim().toLowerCase()) : undefined);

  function add(details: boolean) {
    if (!name.trim()) return;
    const p = newPlace(kind, name);
    p.tags = tags;
    if (been) {
      p.been = true;
      if (lastDate) addVisit(p, lastDate);
    }
    app.d.places.push(p);
    save();
    onclose();
    if (details) go('p/' + p.id);
    else toast(`Added “${p.name}” ✓`, { label: 'Details', run: () => go('p/' + p.id) });
  }
</script>

<Sheet {onclose} label="Add a place" full>
  <form class="stack" onsubmit={(e) => (e.preventDefault(), add(false))}>
    <h2>Add {kind === 'out' ? 'a restaurant' : 'a home meal'}</h2>
    <div class="seg">
      {#each ['out', 'home'] as const as k (k)}
        <button type="button" class:on={kind === k} onclick={() => (kind = k)}>{KINDS[k].emoji} {KINDS[k].label}</button>
      {/each}
    </div>
    <label class="field">
      <span>{kind === 'out' ? 'Restaurant name' : 'Meal'}</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input class="input" bind:value={name} placeholder={kind === 'out' ? 'Mario’s Pizza' : 'Chicken tacos'} autofocus />
    </label>
    {#if dupe}
      <p class="muted small" style="margin:0">You already have <a href="#/p/{dupe.id}" onclick={onclose}>{dupe.name}</a>.</p>
    {/if}
    <div class="stack" style="gap:6px">
      <strong class="small">Tags</strong>
      <TagChips bind:selected={tags} />
    </div>
    <div class="stack" style="gap:6px">
      <strong class="small">{kind === 'out' ? 'Been there before?' : 'Made it before?'}</strong>
      <div class="seg">
        <button type="button" class:on={!been} onclick={() => (been = false)}>🆕 Not yet</button>
        <button type="button" class:on={been} onclick={() => (been = true)}>✓ Yes</button>
      </div>
    </div>
    {#if been}
      <label class="field">
        <span>Last time (optional)</span>
        <input class="input" type="date" bind:value={lastDate} max={today()} />
      </label>
    {/if}
    <div class="row">
      <button class="btn primary" style="flex:1" disabled={!name.trim()}>Add</button>
      <button type="button" class="btn" disabled={!name.trim()} onclick={() => add(true)}>Add + details</button>
    </div>
  </form>
</Sheet>
