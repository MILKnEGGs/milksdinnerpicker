<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import LogSheet from '../components/LogSheet.svelte';
  import Stars from '../components/Stars.svelte';
  import TagChips from '../components/TagChips.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { copyToList, deletePlace } from '../lib/actions';
  import { ago, cooldownLeft, DAYS, EFFORTS, isNew, KINDS, lastVisit, mapsUrl, MODES, niceDate } from '../lib/data';
  import { app, placeById, save, toast } from '../lib/store.svelte';
  import type { Effort, Mode } from '../lib/types';

  let { id }: { id: string } = $props();

  // svelte-ignore state_referenced_locally
  const p = placeById(id);
  let logging = $state(false);

  /** Every edit marks the place as changed, so a shared copy knows whose details are newer. */
  function touch() {
    if (!p) return;
    p.updatedAt = Date.now();
    save();
  }

  function toggleMode(m: Mode) {
    if (!p) return;
    p.modes = p.modes.includes(m) ? p.modes.filter((x) => x !== m) : [...p.modes, m];
    touch();
  }

  function toggleDay(n: number) {
    if (!p) return;
    p.closed = p.closed.includes(n) ? p.closed.filter((x) => x !== n) : [...p.closed, n].sort();
    touch();
  }

  function removeVisit(vid: string) {
    if (!p) return;
    const i = p.visits.findIndex((v) => v.id === vid);
    if (i < 0) return;
    const [v] = p.visits.splice(i, 1);
    touch();
    toast(`Removed ${niceDate(v.date)}`, {
      label: 'Undo',
      run: () => {
        p.visits.splice(i, 0, v);
        touch();
      },
    });
  }

  const last = $derived(p ? lastVisit(p) : undefined);
  const resting = $derived(p ? cooldownLeft(p) : 0);
</script>

{#if !p}
  <TopBar title="Not found" showBack />
  <main class="page"><p class="muted">This place was deleted.</p></main>
{:else}
  <TopBar title={p.name} sub={KINDS[p.kind].label} showBack>
    <button class="icon-btn" aria-label="Delete" onclick={() => confirm(`Delete “${p.name}”?`) && deletePlace(p)}><Icon name="trash" /></button>
  </TopBar>

  <main class="page stack" data-kind={p.kind}>
    {#if p.neverAgain}<div class="never-banner">🚫 Never again. The picker will never suggest it.</div>{/if}

    <section class="card stack">
      <div class="row">
        <span class="kind-badge" aria-hidden="true">{KINDS[p.kind].emoji}</span>
        <div style="flex:1;min-width:0">
          <strong>
            {#if isNew(p)}🆕 {p.kind === 'home' ? 'Haven’t made it yet' : 'Haven’t been yet'}
            {:else if last}Last time {ago(last)}
            {:else}Been before{/if}
          </strong>
          <div class="muted small">
            {p.visits.length ? `${p.visits.length} time${p.visits.length === 1 ? '' : 's'} logged` : 'No visits logged'}{resting ? ` · resting ${resting} more day${resting === 1 ? '' : 's'}` : ''}
          </div>
        </div>
      </div>
      <div class="row">
        <button class="btn primary" style="flex:1" onclick={() => (logging = true)}><Icon name="check" /> {p.kind === 'home' ? 'We made it' : 'We went'}</button>
        {#if p.kind === 'out'}
          <a class="btn" style="flex:1" href={mapsUrl(p)} target="_blank" rel="noopener"><Icon name="pin" /> Maps</a>
        {/if}
      </div>
    </section>

    <section class="card stack">
      <label class="field">
        <span>Name</span>
        <input class="input" bind:value={p.name} oninput={touch} />
      </label>
      <div class="seg">
        {#each ['out', 'home'] as const as k (k)}
          <button class:on={p.kind === k} onclick={() => ((p.kind = k), touch())}>{KINDS[k].emoji} {KINDS[k].label}</button>
        {/each}
      </div>
      <div class="stack" style="gap:4px">
        <strong class="small">Rating</strong>
        <Stars value={p.rating} onchange={(v) => ((p.rating = v), touch())} />
      </div>
      <label class="toggle">
        <input type="checkbox" checked={!!p.favorite} onchange={(e) => ((p.favorite = e.currentTarget.checked || undefined), touch())} />
        <span>❤️ Favorite<span class="muted small">Comes up more when you lean familiar.</span></span>
      </label>
      <label class="toggle danger-toggle">
        <input type="checkbox" checked={!!p.neverAgain} onchange={(e) => ((p.neverAgain = e.currentTarget.checked || undefined), touch())} />
        <span>🚫 Never again<span class="muted small">It was bad. Never pick it, and remind us.</span></span>
      </label>
    </section>

    <section class="card stack">
      <h3>Tags</h3>
      <TagChips bind:selected={p.tags} onchange={touch} />
    </section>

    {#if p.kind === 'out'}
      <section class="card stack">
        <div class="stack" style="gap:6px">
          <strong class="small">Price</strong>
          <div class="seg">
            {#each [1, 2, 3, 4] as n (n)}
              <button class:on={p.price === n} onclick={() => ((p.price = p.price === n ? undefined : n), touch())}>{'$'.repeat(n)}</button>
            {/each}
          </div>
        </div>
        <div class="stack" style="gap:6px">
          <strong class="small">How we can eat it</strong>
          <div class="chips">
            {#each Object.entries(MODES) as [m, label] (m)}
              <button class="chip small-chip" class:on={p.modes.includes(m as Mode)} onclick={() => toggleMode(m as Mode)}>{label}</button>
            {/each}
          </div>
        </div>
        <label class="field">
          <span>Address</span>
          <input class="input" bind:value={p.address} oninput={touch} placeholder="123 Main St, Town" autocomplete="off" />
        </label>
        <p class="muted small" style="margin:-6px 0 0">The Maps button opens Apple Maps with this address. Without one it searches the name.</p>
        <div class="stack" style="gap:6px">
          <strong class="small">Closed on</strong>
          <div class="days">
            {#each DAYS as d, n (d)}
              <button class:on={p.closed.includes(n)} aria-pressed={p.closed.includes(n)} onclick={() => toggleDay(n)}>{d}</button>
            {/each}
          </div>
        </div>
      </section>
    {:else}
      <section class="card stack">
        <strong class="small">How much work?</strong>
        <div class="seg">
          {#each Object.entries(EFFORTS) as [e, label] (e)}
            <button class:on={p.effort === e} onclick={() => ((p.effort = p.effort === e ? undefined : (e as Effort)), touch())}>{label}</button>
          {/each}
        </div>
      </section>
    {/if}

    <section class="card stack">
      <label class="field">
        <span>Notes</span>
        <textarea class="input" rows="3" bind:value={p.notes} oninput={touch} placeholder={p.kind === 'out' ? 'What to order, who recommended it…' : 'Recipe link, what goes in it…'}></textarea>
      </label>
      {#if !p.visits.length}
        <label class="toggle">
          <input type="checkbox" checked={!!p.been} onchange={(e) => ((p.been = e.currentTarget.checked || undefined), touch())} />
          <span>{p.kind === 'out' ? 'Been here before' : 'Made it before'}<span class="muted small">Even if you don't remember when.</span></span>
        </label>
      {/if}
      <label class="field">
        <span>Don't pick again for</span>
        <select class="input" value={p.cooldown ?? 0} onchange={(e) => ((p.cooldown = +e.currentTarget.value || undefined), touch())}>
          <option value={0}>No break (use the usual)</option>
          {#each [7, 14, 30, 60, 90] as n (n)}<option value={n}>{n} days after a visit</option>{/each}
        </select>
      </label>
    </section>

    <section class="card stack">
      <div class="row">
        <h3>History</h3>
        <span class="spacer"></span>
        <button class="btn small" onclick={() => (logging = true)}><Icon name="plus" size={18} /> Add a visit</button>
      </div>
      {#if p.visits.length}
        <div>
          {#each p.visits as v (v.id)}
            <div class="visit-row">
              <span class="visit-text">
                <strong>{niceDate(v.date)}</strong>
                {#if v.note}<span class="muted small">{v.note}</span>{/if}
              </span>
              <span class="muted small">{ago(v.date)}</span>
              <button class="remove-btn" aria-label="Remove {niceDate(v.date)}" onclick={() => removeVisit(v.id)}><Icon name="x" size={18} /></button>
            </div>
          {/each}
        </div>
      {:else}
        <p class="muted small" style="margin:0">No visits yet. Log one when you go, or add a past one.</p>
      {/if}
    </section>

    {#if app.root.lists.length > 1}
      <section class="card stack">
        <h3>Other lists</h3>
        <p class="muted small" style="margin:0">Copy it to another list, with its details and visits. If that list already has it, the details get merged.</p>
        {#each app.root.lists.filter((l) => l.id !== app.d.id) as l (l.id)}
          <div class="row" style="flex-wrap:nowrap">
            <span class="place-name" style="flex:1">{l.emoji} {l.name}</span>
            <button class="btn small" onclick={() => copyToList(p, l)}><Icon name="copy" size={16} /> Copy</button>
            <button class="btn small ghost" onclick={() => confirm(`Move “${p.name}” to ${l.name}? It leaves ${app.d.name}.`) && copyToList(p, l, true)}>Move</button>
          </div>
        {/each}
      </section>
    {/if}
  </main>

  {#if logging}<LogSheet place={p} onclose={() => (logging = false)} />{/if}
{/if}
