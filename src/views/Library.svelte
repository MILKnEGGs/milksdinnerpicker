<script lang="ts">
  import AddSheet from '../components/AddSheet.svelte';
  import Icon from '../components/Icon.svelte';
  import PasteSheet from '../components/PasteSheet.svelte';
  import PlaceRow from '../components/PlaceRow.svelte';
  import ShareSheet from '../components/ShareSheet.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { isNew, KINDS, lastVisit } from '../lib/data';
  import { app, libView, ui, type LibShow, type LibSort } from '../lib/store.svelte';

  let adding = $state(false);
  let sharing = $state(false);
  let pasting = $state(false);

  const SHOWS: [LibShow, string][] = [
    ['', 'All'],
    ['new', '🆕 Want to try'],
    ['fav', '❤️ Favorites'],
    ['never', '🚫 Never again'],
  ];
  const SORTS: Record<LibSort, string> = { name: 'A–Z', recent: 'Last time', rating: 'Rating', most: 'Most often' };

  const usedTags = $derived(app.d.tags.map((t) => t.name).filter((t) => app.d.places.some((p) => p.tags.includes(t))));

  const list = $derived.by(() => {
    const q = libView.q.trim().toLowerCase();
    const ps = app.d.places.filter(
      (p) =>
        (!libView.kind || p.kind === libView.kind) &&
        (!libView.tag || p.tags.includes(libView.tag)) &&
        (libView.show === 'new' ? isNew(p) && !p.neverAgain : libView.show === 'fav' ? p.favorite : libView.show === 'never' ? p.neverAgain : true) &&
        (!q || p.name.toLowerCase().includes(q) || p.tags.some((t) => t.includes(q)) || p.notes?.toLowerCase().includes(q)),
    );
    const byName = (a: (typeof ps)[0], b: (typeof ps)[0]) => a.name.localeCompare(b.name);
    const sorts: Record<LibSort, (a: (typeof ps)[0], b: (typeof ps)[0]) => number> = {
      name: byName,
      recent: (a, b) => (lastVisit(b) ?? '').localeCompare(lastVisit(a) ?? '') || byName(a, b),
      rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || byName(a, b),
      most: (a, b) => b.visits.length - a.visits.length || byName(a, b),
    };
    // Never-again places sink to the bottom unless that's what you're looking at.
    return ps.sort((a, b) => (libView.show !== 'never' ? Number(!!a.neverAgain) - Number(!!b.neverAgain) : 0) || sorts[libView.sort](a, b));
  });
</script>

<TopBar title="Places" sub="{app.d.emoji} {app.d.name} · {app.d.places.length} place{app.d.places.length === 1 ? '' : 's'}" ontitle={() => (ui.lists = true)}>
  <button class="icon-btn" aria-label="Paste a shared list" onclick={() => (pasting = true)}><Icon name="paste" /></button>
  {#if app.d.places.length}
    <button class="icon-btn" aria-label="Share your list" onclick={() => (sharing = true)}><Icon name="share" /></button>
  {/if}
</TopBar>

<main class="page stack">
  {#if !app.d.places.length}
    <div class="empty card">
      <span class="big-emoji">📖</span>
      <h2>No places yet</h2>
      <p class="muted">Add restaurants and home meals, or paste a list someone shared with you.</p>
      <div class="row" style="justify-content:center">
        <button class="btn primary" onclick={() => (adding = true)}><Icon name="plus" /> Add a place</button>
        <button class="btn" onclick={() => (pasting = true)}><Icon name="paste" /> Paste a shared list</button>
      </div>
    </div>
  {:else}
    <input class="input" type="search" placeholder="Search names, tags, notes" bind:value={libView.q} />
    <div class="seg">
      <button class:on={libView.kind === ''} onclick={() => (libView.kind = '')}>All</button>
      {#each ['out', 'home'] as const as k (k)}
        <button class:on={libView.kind === k} onclick={() => (libView.kind = k)}>{KINDS[k].emoji} {k === 'out' ? 'Restaurants' : 'Home'}</button>
      {/each}
    </div>
    <div class="chips scroll">
      {#each SHOWS as [s, label] (s)}
        <button class="chip small-chip" class:on={libView.show === s} onclick={() => (libView.show = s)}>{label}</button>
      {/each}
    </div>
    <div class="row" style="flex-wrap:nowrap">
      <select class="input" style="flex:1" bind:value={libView.tag} aria-label="Filter by tag">
        <option value="">Any tag</option>
        {#each usedTags as t (t)}<option value={t}>{t}</option>{/each}
      </select>
      <select class="input" style="flex:1" bind:value={libView.sort} aria-label="Sort">
        {#each Object.entries(SORTS) as [k, label] (k)}<option value={k}>Sort: {label}</option>{/each}
      </select>
    </div>
    {#if list.length}
      <div class="rows">
        {#each list as p (p.id)}<PlaceRow place={p} hits={libView.tag ? [libView.tag] : []} />{/each}
      </div>
    {:else}
      <p class="muted center">Nothing matches.</p>
    {/if}
  {/if}
</main>

<button class="fab" onclick={() => (adding = true)}><Icon name="plus" /> Add</button>

{#if adding}<AddSheet kind={libView.kind || undefined} onclose={() => (adding = false)} />{/if}
{#if sharing}<ShareSheet onclose={() => (sharing = false)} />{/if}
{#if pasting}<PasteSheet onclose={() => (pasting = false)} />{/if}
