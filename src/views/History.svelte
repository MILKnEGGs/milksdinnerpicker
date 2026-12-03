<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import { daysSince, KINDS, niceDate } from '../lib/data';
  import { app, ui } from '../lib/store.svelte';
  import type { Place, Visit } from '../lib/types';

  // Every logged dinner, newest first, grouped by month.
  const all = $derived(
    app.d.places
      .flatMap((p) => p.visits.map((v) => ({ p, v })))
      .sort((a, b) => b.v.date.localeCompare(a.v.date)),
  );

  const months = $derived.by(() => {
    const out: { key: string; label: string; rows: { p: Place; v: Visit }[] }[] = [];
    for (const r of all) {
      const key = r.v.date.slice(0, 7);
      let m = out.at(-1);
      if (m?.key !== key) {
        const [y, mo] = key.split('-').map(Number);
        out.push((m = { key, label: new Date(y, mo - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), rows: [] }));
      }
      m.rows.push(r);
    }
    return out;
  });

  const last30 = $derived(all.filter((r) => daysSince(r.v.date) < 30));
  const stats = $derived({
    out: last30.filter((r) => r.p.kind === 'out').length,
    home: last30.filter((r) => r.p.kind === 'home').length,
    tried: new Set(last30.filter((r) => r.p.visits.at(-1)?.id === r.v.id).map((r) => r.p.id)).size,
  });
</script>

<TopBar title="What we've had" sub="{app.d.emoji} {app.d.name}" ontitle={() => (ui.lists = true)} />

<main class="page stack">
  {#if !all.length}
    <div class="empty card">
      <span class="big-emoji">🗓️</span>
      <h2>Nothing logged yet</h2>
      <p class="muted">When the picker lands on something, tap <strong>We're going</strong> (or log it from the place). It shows up here.</p>
    </div>
  {:else}
    <section class="card stack">
      <h3>Last 30 days</h3>
      <div class="stat-grid">
        <div class="stat"><b>{stats.out}</b><span>🍽️ Out</span></div>
        <div class="stat"><b>{stats.home}</b><span>🏠 Home</span></div>
        <div class="stat"><b>{stats.tried}</b><span>🆕 First times</span></div>
      </div>
    </section>
    {#each months as m (m.key)}
      <h3 class="section-head">{m.label}</h3>
      <div class="rows">
        {#each m.rows as r (r.v.id)}
          <a class="place-row" href="#/p/{r.p.id}" data-kind={r.p.kind}>
            <span class="kind-badge" aria-hidden="true">{KINDS[r.p.kind].emoji}</span>
            <span class="place-text">
              <span class="place-name">{r.p.name}</span>
              <span class="place-meta"><span>{niceDate(r.v.date)}</span>{#if r.v.note}<span>· {r.v.note}</span>{/if}</span>
            </span>
          </a>
        {/each}
      </div>
    {/each}
  {/if}
</main>
