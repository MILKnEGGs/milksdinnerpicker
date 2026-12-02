// The dinner picker: which places fit tonight, and how likely each one is.

import { closedToday, cooldownLeft, daysSince, isNew, lastVisit } from './data';
import type { Data, Place, PickPrefs } from './types';

export const LEANS = ['Somewhere new', 'Mostly new', 'Mix it up', 'Mostly favorites', 'A familiar favorite'];

export interface Candidate {
  place: Place;
  weight: number;
  /** Want tags it matches. */
  wants: string[];
}

export interface Pool {
  list: Candidate[];
  /** How many places were left out by the "had it recently" rules and came back because nothing else fit. */
  relaxed: boolean;
}

/** Hard filters: what you asked for, never-again, and closed today. */
export function fits(p: Place, prefs: PickPrefs, now = new Date()): boolean {
  if (p.neverAgain) return false;
  if (prefs.kind !== 'any' && p.kind !== prefs.kind) return false;
  const want = Object.keys(prefs.tags).filter((t) => prefs.tags[t] === 'want');
  if (p.tags.some((t) => prefs.tags[t] === 'avoid')) return false;
  if (want.length && !p.tags.some((t) => want.includes(t))) return false;
  if (p.kind === 'out') {
    if (prefs.price && p.price && p.price > prefs.price) return false;
    if (prefs.mode !== 'any' && p.modes.length && !p.modes.includes(prefs.mode)) return false;
    if (closedToday(p, now)) return false;
  } else {
    if (prefs.effort === 'quick' && p.effort && p.effort !== 'quick') return false;
    if (prefs.effort === 'notproject' && p.effort === 'project') return false;
  }
  return true;
}

/** Soft filter: had it too recently (its own break, or the "skip the last N days" setting). */
export function tooRecent(p: Place, recentDays: number, now = new Date()): boolean {
  if (cooldownLeft(p, now) > 0) return true;
  const last = lastVisit(p);
  return !!last && recentDays > 0 && daysSince(last, now) < recentDays;
}

const RATING_WEIGHT = [0.35, 0.65, 1, 1.5, 2.2];

/** How much a familiar place is favored: rating, favorite, and how long it's been. */
export function familiarScore(p: Place, now = new Date()): number {
  let w = p.rating ? RATING_WEIGHT[p.rating - 1] : 1;
  if (p.favorite) w *= 1.6;
  const last = lastVisit(p);
  // "Been a while" boost: three weeks away is neutral; longer climbs, recent drops.
  if (last) w *= Math.min(2.5, Math.max(0.35, daysSince(last, now) / 21));
  return w;
}

/**
 * Everything that fits tonight, with weights. The new-vs-familiar lean splits the odds between the
 * two groups (Mix it up = half and half); inside each group, more want-tag matches count for more,
 * and familiar places go by familiarScore.
 */
export function pool(d: Data, prefs: PickPrefs, now = new Date()): Pool {
  const fit = d.places.filter((p) => fits(p, prefs, now));
  let list = fit.filter((p) => !tooRecent(p, d.settings.recentDays, now));
  const relaxed = !list.length && fit.length > 0;
  if (relaxed) list = fit;

  const want = Object.keys(prefs.tags).filter((t) => prefs.tags[t] === 'want');
  const raw = list.map((place) => {
    const wants = place.tags.filter((t) => want.includes(t));
    const tagBoost = 1 + 0.5 * Math.max(0, wants.length - 1);
    const fresh = isNew(place);
    return { place, wants, fresh, w: (fresh ? 1 : familiarScore(place, now)) * tagBoost };
  });

  const s = prefs.lean / 4;
  const sumNew = raw.filter((r) => r.fresh).reduce((a, r) => a + r.w, 0);
  const sumOld = raw.filter((r) => !r.fresh).reduce((a, r) => a + r.w, 0);
  // If one group is empty the other gets all the odds.
  const shareNew = !sumOld ? 1 : !sumNew ? 0 : 1 - s;
  const out = raw
    .map((r) => ({ place: r.place, wants: r.wants, weight: r.fresh ? (shareNew * r.w) / sumNew : ((1 - shareNew) * r.w) / sumOld }))
    .filter((c) => c.weight > 0);
  return { list: out, relaxed };
}

/** Weighted random picks without repeats. `rand` is swappable for tests. */
export function draw(cands: Candidate[], n: number, exclude: string[] = [], rand = Math.random): Candidate[] {
  const left = cands.filter((c) => !exclude.includes(c.place.id));
  const picked: Candidate[] = [];
  while (picked.length < n && left.length) {
    const total = left.reduce((a, c) => a + c.weight, 0);
    let r = rand() * total;
    let i = 0;
    while (i < left.length - 1 && r >= left[i].weight) r -= left[i++].weight;
    picked.push(left.splice(i, 1)[0]);
  }
  return picked;
}
