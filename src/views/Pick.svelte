<script lang="ts">
  import AddSheet from '../components/AddSheet.svelte';
  import Icon from '../components/Icon.svelte';
  import PickSheet from '../components/PickSheet.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { EFFORTS, KINDS, MODES } from '../lib/data';
  import { LEANS, pool, type Candidate } from '../lib/pick';
  import { app, save, ui } from '../lib/store.svelte';
  import type { PickPrefs } from '../lib/types';

  // A list with only restaurants (or only home meals) skips the Out/Home question.
  const kinds = $derived(new Set(app.d.places.filter((p) => !p.neverAgain).map((p) => p.kind)));
  const oneKind = $derived(kinds.size < 2);
  const prefs = $derived<PickPrefs>(oneKind ? { ...app.d.prefs, kind: 'any' } : app.d.prefs);
  /** What the options apply to: the chosen kind, or the only kind this list has. */
  const showKind = $derived(oneKind ? (kinds.size === 1 ? [...kinds][0] : 'any') : prefs.kind);
  let picking = $state<Candidate[]>();
  let adding = $state(false);
  let more = $state(false);

  const result = $derived(pool(app.d, prefs));
  const active = $derived(app.d.places.filter((p) => !p.neverAgain));

  // Tags worth showing: the ones on places of the chosen kind, plus any you've set.
  const tagList = $derived(
    app.d.tags
      .map((t) => t.name)
      .filter((t) => prefs.tags[t] || active.some((p) => (prefs.kind === 'any' || p.kind === prefs.kind) && p.tags.includes(t))),
  );
  const setTags = $derived(Object.keys(prefs.tags).length);
  const extraFilters = $derived((prefs.price ? 1 : 0) + (prefs.mode !== 'any' ? 1 : 0) + (prefs.effort !== 'any' ? 1 : 0));

  function set<K extends keyof PickPrefs>(k: K, v: PickPrefs[K]) {
    app.d.prefs[k] = v;
    save();
  }

  /** Tap cycles: nothing → want → avoid → nothing. */
  function cycle(t: string) {
    const s = prefs.tags[t];
    if (!s) app.d.prefs.tags[t] = 'want';
    else if (s === 'want') app.d.prefs.tags[t] = 'avoid';
    else delete app.d.prefs.tags[t];
    save();
  }

  function clearAll() {
    app.d.prefs.tags = {};
    app.d.prefs.price = 0;
    app.d.prefs.mode = 'any';
    app.d.prefs.effort = 'any';
    save();
  }
</script>

<TopBar title="What's for dinner?" sub="{app.d.emoji} {app.d.name}" ontitle={() => (ui.lists = true)} />

<main class="page stack" style="gap:14px">
  {#if !app.d.places.length}
    <div class="empty card">
      <span class="big-emoji">🍽️</span>
      <h2>Let's fill the menu</h2>
      <p class="muted">Add a few restaurants you like (or want to try) and meals you make at home. Then the picker can help you decide.</p>
      <button class="btn primary" onclick={() => (adding = true)}><Icon name="plus" /> Add your first place</button>
    </div>
  {:else}
    <section class="card stack">
      {#if !oneKind}
      <div class="seg" role="group" aria-label="Out or home">
        <button class:on={prefs.kind === 'any'} onclick={() => set('kind', 'any')}>Either</button>
        {#each ['out', 'home'] as const as k (k)}
          <button class:on={prefs.kind === k} onclick={() => set('kind', k)}>{KINDS[k].emoji} {k === 'out' ? 'Out' : 'Home'}</button>
        {/each}
      </div>
      {/if}

      <div class="lean">
        <div class="lean-now">{['🆕', '🆕', '🎲', '❤️', '❤️'][prefs.lean]} {LEANS[prefs.lean]}</div>
        <input
          type="range"
          min="0"
          max="4"
          step="1"
          value={prefs.lean}
          aria-label="Somewhere new or a familiar favorite"
          oninput={(e) => set('lean', +e.currentTarget.value)}
        />
        <div class="lean-ends"><span>🆕 New</span><span>Familiar ❤️</span></div>
      </div>
    </section>

    <section class="card stack">
      <div class="row">
        <h3>In the mood for…</h3>
        <span class="spacer"></span>
        {#if setTags || extraFilters}<button class="link-btn" onclick={clearAll}>Clear</button>{/if}
      </div>
      {#if tagList.length}
        <div class="chips">
          {#each tagList as t (t)}
            <button class="chip small-chip" class:want={prefs.tags[t] === 'want'} class:avoid={prefs.tags[t] === 'avoid'} onclick={() => cycle(t)}>
              {prefs.tags[t] === 'want' ? '✓ ' : prefs.tags[t] === 'avoid' ? '✕ ' : ''}{t}
            </button>
          {/each}
        </div>
        <p class="legend muted small"><span>Tap once: <b style="color:var(--want)">want</b></span><span>Twice: <b style="color:var(--avoid)">avoid</b></span><span>Again: don't care</span></p>
      {:else}
        <p class="muted small" style="margin:0">Add tags to your places (pizza, spicy, cheap…) and they show up here.</p>
      {/if}

      <button class="link-btn" onclick={() => (more = !more)}>{more ? 'Fewer options' : 'More options'}{extraFilters ? ` (${extraFilters} on)` : ''}</button>
      {#if more}
        {#if showKind !== 'home'}
          <div class="stack" style="gap:6px">
            <strong class="small">Price, at most {showKind === 'any' ? '(restaurants)' : ''}</strong>
            <div class="seg">
              {#each [0, 1, 2, 3, 4] as n (n)}
                <button class:on={prefs.price === n} onclick={() => set('price', n)}>{n ? '$'.repeat(n) : 'Any'}</button>
              {/each}
            </div>
          </div>
          <div class="stack" style="gap:6px">
            <strong class="small">How {showKind === 'any' ? '(restaurants)' : ''}</strong>
            <div class="seg">
              <button class:on={prefs.mode === 'any'} onclick={() => set('mode', 'any')}>Any</button>
              {#each Object.entries(MODES) as [m, label] (m)}
                <button class:on={prefs.mode === m} onclick={() => set('mode', m as PickPrefs['mode'])}>{label}</button>
              {/each}
            </div>
          </div>
        {/if}
        {#if showKind !== 'out'}
          <div class="stack" style="gap:6px">
            <strong class="small">Time to cook {showKind === 'any' ? '(home)' : ''}</strong>
            <div class="seg">
              <button class:on={prefs.effort === 'any'} onclick={() => set('effort', 'any')}>Any</button>
              <button class:on={prefs.effort === 'quick'} onclick={() => set('effort', 'quick')}>{EFFORTS.quick} only</button>
              <button class:on={prefs.effort === 'notproject'} onclick={() => set('effort', 'notproject')}>Not a project</button>
            </div>
          </div>
        {/if}
      {/if}
    </section>

    <section class="card stack">
      <h3>How to pick</h3>
      <div class="seg">
        <button class:on={prefs.style === 'three'} onclick={() => set('style', 'three')}>Show 3</button>
        <button class:on={prefs.style === 'one'} onclick={() => set('style', 'one')}>Surprise me</button>
        <button class:on={prefs.style === 'duel'} onclick={() => set('style', 'duel')}>This or that</button>
      </div>
      <p class="muted small" style="margin:0">
        {#if prefs.style === 'three'}Three ideas to choose from. Redraw any you don't like.
        {:else if prefs.style === 'one'}One random pick. Don't like it? Redraw.
        {:else}Up to six ideas, two at a time. Keep the one you'd rather have until there's a winner. Redraw either side any time.{/if}
      </p>
    </section>

    <div class="pick-cta">
      <button class="btn primary big block" disabled={!result.list.length} onclick={() => (picking = result.list)}>
        <Icon name="dice" /> Pick dinner
      </button>
      <p class="muted small center" style="margin:0">
        {#if !result.list.length}
          Nothing fits. Try fewer tags or options.
        {:else}
          From {result.list.length} place{result.list.length === 1 ? '' : 's'}{result.relaxed ? ' (including ones you had recently, since nothing else fits)' : ''}
        {/if}
      </p>
    </div>
  {/if}
</main>

{#if picking}<PickSheet cands={picking} onclose={() => (picking = undefined)} />{/if}
{#if adding}<AddSheet onclose={() => (adding = false)} />{/if}
