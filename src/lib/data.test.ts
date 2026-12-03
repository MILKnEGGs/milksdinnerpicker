import { describe, expect, it } from 'vitest';
import { addVisit, applyShare, decodeShare, encodeShare, mapsUrl, mergeInto, newData, newList, newPlace, normalize, parseBackup, backupJson, previewMerge, sharePlace } from './data';
import { draw, fits, pool, tooRecent } from './pick';
import type { List, Place } from './types';

const NOW = new Date(2026, 11, 2, 18); // Wed 2 Dec 2026, 6pm

function place(kind: 'out' | 'home', name: string, extra: Partial<Place> = {}): Place {
  return { ...newPlace(kind, name), ...extra };
}

function data(places: Place[]): List {
  const d = newList();
  d.places = places;
  return d;
}

describe('picker filters', () => {
  const prefs = newList().prefs;

  it('drops never-again places and places closed today', () => {
    expect(fits(place('out', 'Bad', { neverAgain: true }), prefs, NOW)).toBe(false);
    expect(fits(place('out', 'Closed Wed', { closed: [3] }), prefs, NOW)).toBe(false);
    expect(fits(place('out', 'Closed Mon', { closed: [1] }), prefs, NOW)).toBe(true);
  });

  it('wants need one match; avoids exclude', () => {
    const p = { ...prefs, tags: { pizza: 'want', spicy: 'avoid' } as const };
    expect(fits(place('out', 'A', { tags: ['pizza'] }), p, NOW)).toBe(true);
    expect(fits(place('out', 'B', { tags: ['pizza', 'spicy'] }), p, NOW)).toBe(false);
    expect(fits(place('out', 'C', { tags: ['burgers'] }), p, NOW)).toBe(false);
  });

  it('unset price, modes and effort match any filter', () => {
    const p = { ...prefs, price: 2, mode: 'delivery' as const, effort: 'quick' as const };
    expect(fits(place('out', 'Unset'), p, NOW)).toBe(true);
    expect(fits(place('out', 'Pricey', { price: 3 }), p, NOW)).toBe(false);
    expect(fits(place('out', 'Dine only', { modes: ['dine'] }), p, NOW)).toBe(false);
    expect(fits(place('home', 'Lasagna', { effort: 'project' }), p, NOW)).toBe(false);
    expect(fits(place('home', 'Eggs', { effort: 'quick' }), p, NOW)).toBe(true);
  });

  it('skips recent places, but brings them back if nothing else fits', () => {
    const recent = place('out', 'Yesterday');
    addVisit(recent, '2026-12-01');
    expect(tooRecent(recent, 3, NOW)).toBe(true);
    expect(pool(data([recent]), newList().prefs, NOW).relaxed).toBe(true);
    const old = place('out', 'Last month');
    addVisit(old, '2026-11-01');
    const r = pool(data([recent, old]), newList().prefs, NOW);
    expect(r.relaxed).toBe(false);
    expect(r.list.map((c) => c.place.name)).toEqual(['Last month']);
  });

  it('per-place cooldown', () => {
    const p = place('out', 'Weekly', { cooldown: 7 });
    addVisit(p, '2026-11-28');
    expect(tooRecent(p, 0, NOW)).toBe(true);
  });
});

describe('new vs familiar', () => {
  const fresh = place('out', 'Never been');
  const fav = place('out', 'Favorite', { rating: 5, favorite: true });
  addVisit(fav, '2026-10-01');

  it('the lean splits the odds between the groups', () => {
    const d = data([fresh, fav]);
    const odds = (lean: number) => pool(d, { ...d.prefs, lean }, NOW).list.find((c) => c.place === fresh)?.weight ?? 0;
    expect(odds(0)).toBeCloseTo(1);
    expect(odds(2)).toBeCloseTo(0.5);
    expect(odds(4)).toBe(0);
  });

  it('an empty group gives the other all the odds', () => {
    const d = data([fav]);
    expect(pool(d, { ...d.prefs, lean: 0 }, NOW).list).toHaveLength(1);
  });

  it('draw picks without repeats', () => {
    const cands = ['a', 'b', 'c'].map((n) => ({ place: place('out', n), weight: 1, wants: [] }));
    const got = draw(cands, 5, [], () => 0.99);
    expect(got.map((c) => c.place.name).sort()).toEqual(['a', 'b', 'c']);
  });
});

describe('sharing', () => {
  it('round-trips a share code', async () => {
    const p = place('out', "Mario's", { tags: ['pizza'], price: 2, address: '1 Main St' });
    addVisit(p, '2026-11-20', 'get the garlic knots');
    const code = await encodeShare({ v: 1, from: 'Sam', list: 'Home', places: [sharePlace(p)] });
    const back = await decodeShare('hello\n' + code + '\n');
    expect(back?.from).toBe('Sam');
    expect(back?.list).toBe('Home');
    expect(back?.places[0].n).toBe("Mario's");
    expect(back?.places[0].v).toEqual([['2026-11-20', 'get the garlic knots']]);
  });

  it('adds new places and fills in or updates existing ones', () => {
    const mine = place('out', "mario's", { notes: 'mine', updatedAt: 100 });
    addVisit(mine, '2026-11-01');
    mine.updatedAt = 100;
    const d = data([mine]);
    const theirs = place('out', "Mario's", { notes: 'theirs', price: 2, tags: ['pizza'], neverAgain: true, updatedAt: 50 });
    addVisit(theirs, '2026-11-01', 'same night');
    addVisit(theirs, '2026-11-15');
    theirs.updatedAt = 50;
    const tacos = place('home', 'Tacos');
    expect(previewMerge(d, sharePlace(theirs))).toBe('update');
    expect(previewMerge(d, sharePlace(tacos))).toBe('new');
    const r = applyShare(d, [sharePlace(theirs), sharePlace(tacos)]);
    expect(r).toEqual({ added: 1, updated: 1 });
    expect(mine.notes).toBe('mine'); // ours is newer
    expect(mine.price).toBe(2); // blank filled in
    expect(mine.neverAgain).toBe(true); // a flag fills in
    expect(mine.tags).toEqual(['pizza']);
    expect(mine.visits.map((v) => [v.date, v.note])).toEqual([
      ['2026-11-15', undefined],
      ['2026-11-01', 'same night'],
    ]);
    expect(d.tags.some((t) => t.name === 'pizza')).toBe(true);
  });

  it('newer details win', () => {
    const mine = place('out', 'X', { notes: 'old', favorite: true, updatedAt: 1 });
    const theirs = place('out', 'X', { notes: 'new', updatedAt: 2 });
    expect(mergeInto(mine, sharePlace(theirs))).toBe(true);
    expect(mine.notes).toBe('new');
    expect(mine.favorite).toBeUndefined();
  });

  it('pasting the same thing twice changes nothing', () => {
    const d = data([]);
    const p = sharePlace(place('out', 'Y', { tags: ['bbq'] }));
    applyShare(d, [p]);
    expect(previewMerge(d, p)).toBe('same');
  });
});

describe('backup and loading', () => {
  it('round-trips a backup with every list', () => {
    const d = newData();
    d.lists[0].places = [place('home', 'Chili', { effort: 'normal' })];
    const work = newList('Work lunch', '💼');
    work.recentDays = 14;
    d.lists.push(work);
    d.current = work.id;
    const back = parseBackup(backupJson(d));
    expect(back.lists.map((l) => l.name)).toEqual([d.lists[0].name, 'Work lunch']);
    expect(back.lists[0].places[0].name).toBe('Chili');
    expect(back.lists[1]).toMatchObject({ emoji: '💼', recentDays: 14 });
    expect(back.current).toBe(work.id);
    expect(() => parseBackup('{"app":"other","places":[]}')).toThrow();
  });

  it('fills in missing fields and lists used tags', () => {
    const d = normalize({ v: 2, lists: [{ name: 'Home', places: [{ name: 'Z', tags: ['New Tag '] }], tags: [] }] });
    const l = d.lists[0];
    expect(l.places[0].kind).toBe('out');
    expect(l.places[0].visits).toEqual([]);
    expect(l.tags.map((t) => t.name)).toEqual(['new tag']);
    expect(d.current).toBe(l.id);
  });

  it('a save from before lists becomes one list', () => {
    const d = normalize({
      v: 1,
      places: [{ name: 'Tacos', kind: 'home' }],
      tags: [{ name: 'mexican' }],
      prefs: { lean: 4 },
      settings: { name: 'Sam', theme: 'dark', recentDays: 7 },
    });
    expect(d.lists).toHaveLength(1);
    expect(d.lists[0]).toMatchObject({ recentDays: 7, prefs: { lean: 4 } });
    expect(d.lists[0].places[0].name).toBe('Tacos');
    expect(d.settings).toEqual({ name: 'Sam', theme: 'dark' });
    // A v1 backup file still imports.
    expect(parseBackup(JSON.stringify({ app: 'milksdinnerpicker', v: 1, places: [{ name: 'A' }] })).lists[0].places).toHaveLength(1);
  });

  it('repeated list ids are fixed and a missing current list falls back to the first', () => {
    const d = normalize({ lists: [{ id: 'a', name: 'One' }, { id: 'a', name: 'Two' }], current: 'zzz' });
    expect(new Set(d.lists.map((l) => l.id)).size).toBe(2);
    expect(d.current).toBe('a');
  });
});

it('each list skips its own recent places', () => {
  const p = place('out', 'Deli');
  addVisit(p, '2026-11-25');
  const home = data([p]);
  home.recentDays = 3;
  const work = data([p, place('out', 'Other')]);
  work.recentDays = 14;
  expect(pool(home, home.prefs, NOW).list).toHaveLength(1);
  expect(pool(work, work.prefs, NOW).list.map((c) => c.place.name)).toEqual(['Other']);
});

it('maps link searches the address', () => {
  expect(mapsUrl({ name: "Mario's", address: '1 Main St, Town' })).toBe('https://maps.apple.com/?address=1+Main+St%2C+Town&q=Mario%27s');
  expect(mapsUrl({ name: 'Taco Bell' })).toBe('https://maps.apple.com/?q=Taco+Bell');
});
