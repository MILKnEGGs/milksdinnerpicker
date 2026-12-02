<script lang="ts">
  import { logVisit } from '../lib/actions';
  import { ago, closedToday, isNew, KINDS, lastVisit, mapsUrl, price$ } from '../lib/data';
  import { draw, type Candidate } from '../lib/pick';
  import { app, go } from '../lib/store.svelte';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';

  // The picks: three to choose from, one surprise, or "this or that" rounds. Ends on the chosen place.
  let { onclose, cands }: { onclose: () => void; cands: Candidate[] } = $props();

  const style = app.d.prefs.style;
  // svelte-ignore state_referenced_locally
  let shown = $state<Candidate[]>(draw(cands, style === 'three' ? 3 : style === 'one' ? 1 : 6));
  /** Everything already shown this time, so re-rolls bring something different while there's anything left. */
  // svelte-ignore state_referenced_locally
  let seen = $state<string[]>(shown.map((c) => c.place.id));
  let chosen = $state<Candidate>();
  // "This or that": the line of contenders; the front two face off and the winner goes to the back.
  // svelte-ignore state_referenced_locally
  let queue = $state<Candidate[]>(style === 'duel' ? [...shown] : []);
  // svelte-ignore state_referenced_locally
  const rounds = Math.max(1, shown.length - 1);
  let round = $state(1);

  // svelte-ignore state_referenced_locally
  if (style === 'duel' && shown.length === 1) chosen = shown[0];

  function next(exclude: string[]): Candidate | undefined {
    let c = draw(cands, 1, [...seen, ...exclude])[0];
    if (!c) {
      // Shown everything once; start over (still not repeating what's on screen).
      seen = [];
      c = draw(cands, 1, exclude)[0];
    }
    if (c) seen.push(c.place.id);
    return c;
  }

  /** Redraw one option: swaps just that card for another that fits. */
  function redraw(i: number) {
    const c = next(shown.map((s) => s.place.id));
    if (c) shown[i] = c;
  }

  /** Redraw one side of "this or that" (it doesn't count as a round). */
  function redrawDuel(i: number) {
    const c = next(queue.map((q) => q.place.id));
    if (c) queue[i] = c;
  }

  function reroll() {
    const fresh: Candidate[] = [];
    for (let i = 0; i < shown.length; i++) {
      const c = next([...shown.map((s) => s.place.id), ...fresh.map((f) => f.place.id)]);
      if (c) fresh.push(c);
    }
    if (fresh.length) shown = fresh;
  }

  function win(c: Candidate) {
    queue = [...queue.slice(2), c];
    if (queue.length === 1) chosen = c;
    else round++;
  }

  function go_(c: Candidate) {
    logVisit(c.place);
    onclose();
  }

  const canMore = $derived(cands.length > shown.length);
  const canMoreDuel = $derived(cands.length > queue.length);
</script>

{#snippet redrawBtn(name: string, onclick: () => void)}
  <button class="redraw" aria-label="Redraw {name}" {onclick}><Icon name="refresh" size={15} /> Redraw</button>
{/snippet}

{#snippet card(c: Candidate, hero = false)}
  {@const p = c.place}
  {@const last = lastVisit(p)}
  <span class="kind-tag" data-kind={p.kind}>{KINDS[p.kind].emoji} {KINDS[p.kind].label}</span>
  <span class="pick-name">{p.favorite ? '❤️ ' : ''}{p.name}</span>
  <span class="place-meta" style={hero ? 'justify-content:center' : ''}>
    {#if isNew(p)}<span class="fresh">🆕 {p.kind === 'home' ? 'Never made it' : 'Somewhere new'}</span>
    {:else if last}<span>Last time {ago(last)}{p.visits.length > 1 ? ` · ${p.visits.length}×` : ''}</span>
    {:else}<span>Been before</span>{/if}
    {#if p.rating}<span class="mini-stars">{'★'.repeat(p.rating)}</span>{/if}
    {#if p.price}<span>{price$(p.price)}</span>{/if}
  </span>
  {#if p.tags.length}
    <span class="place-meta" style={hero ? 'justify-content:center' : ''}>
      {#each p.tags as t (t)}<span class="tag" class:hit={c.wants.includes(t)}>{t}</span>{/each}
    </span>
  {/if}
  {#if hero && p.notes}<span class="muted small">“{p.notes}”</span>{/if}
{/snippet}

<Sheet {onclose} label="Tonight's pick">
  <div class="stack">
    {#if chosen}
      {@const p = chosen.place}
      <h2 class="center">🎉 Tonight it's…</h2>
      <div class="pick-card hero" data-kind={p.kind}>{@render card(chosen, true)}</div>
      {#if closedToday(p)}<p class="never-banner">Heads up: it's usually closed today.</p>{/if}
      {#if p.kind === 'out'}
        <a class="btn block" href={mapsUrl(p)} target="_blank" rel="noopener"><Icon name="pin" /> Open in Maps</a>
      {/if}
      <button class="btn primary big block" onclick={() => go_(chosen!)}>
        {p.kind === 'home' ? '🍳 We’re making it' : '🚗 We’re going'}
      </button>
      <p class="muted small center" style="margin:-4px 0 0">Logs tonight, so it counts as “last time”.</p>
      <div class="row" style="justify-content:center">
        <button class="btn ghost small" onclick={() => (onclose(), go('p/' + p.id))}>See details</button>
        {#if style !== 'duel'}<button class="btn ghost small" onclick={() => (chosen = undefined)}>Back to the picks</button>{/if}
      </div>
    {:else if style === 'duel'}
      <h2 class="center">This or that?</h2>
      <p class="muted small center" style="margin:-6px 0 0">Round {round} of {rounds}. Tap the one you'd rather have.</p>
      <div class="duel">
        {#each [0, 1] as i (i)}
          {#if i}<span class="vs">VS</span>{/if}
          {#key queue[i].place.id}
            <div class="card-wrap">
              <button class="pick-card choose" data-kind={queue[i].place.kind} onclick={() => win(queue[i])}>{@render card(queue[i])}</button>
              {#if canMoreDuel}{@render redrawBtn(queue[i].place.name, () => redrawDuel(i))}{/if}
            </div>
          {/key}
        {/each}
      </div>
    {:else}
      <h2 class="center">{style === 'one' ? 'How about…' : 'Pick one'}</h2>
      {#each shown as c, i (c.place.id)}
        <div class="card-wrap">
          <button class="pick-card choose" data-kind={c.place.kind} onclick={() => (chosen = c)}>{@render card(c, style === 'one')}</button>
          {#if style === 'three' && canMore}{@render redrawBtn(c.place.name, () => redraw(i))}{/if}
        </div>
      {/each}
      {#if style === 'one'}
        <button class="btn primary big block" onclick={() => (chosen = shown[0])}>Sounds good!</button>
      {/if}
      {#if canMore}
        <button class="btn block" onclick={style === 'one' ? () => redraw(0) : reroll}><Icon name="dice" /> {style === 'one' ? 'Redraw' : 'Redraw all 3'}</button>
      {:else if style === 'three'}
        <p class="muted small center" style="margin:0">That's everything that fits. Loosen the filters for more.</p>
      {/if}
    {/if}
  </div>
</Sheet>
