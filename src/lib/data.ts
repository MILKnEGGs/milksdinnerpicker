// Data helpers: defaults, dates, places, merging shared libraries, share codes and backups.

import type { Data, Effort, Kind, List, Mode, Place, PickPrefs, Settings, Visit } from './types';

export const KINDS: Record<Kind, { label: string; plural: string; emoji: string }> = {
  out: { label: 'Restaurant', plural: 'Restaurants', emoji: '🍽️' },
  home: { label: 'Home cooking', plural: 'Home cooking', emoji: '🏠' },
};

export const MODES: Record<Mode, string> = { dine: 'Dine in', takeout: 'Takeout', delivery: 'Delivery' };
export const EFFORTS: Record<Effort, string> = { quick: 'Quick', normal: 'Normal', project: 'A project' };
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const price$ = (n: number | undefined): string => (n ? '$'.repeat(n) : '');

export const STARTER_TAGS = [
  'pizza',
  'mexican',
  'asian',
  'italian',
  'burgers',
  'bbq',
  'seafood',
  'breakfast',
  'comfort',
  'healthy',
  'spicy',
  'soup',
  'quick',
  'cheap',
  'fancy',
  'leftovers',
  'kid-friendly',
];

export function uid(len = 10): string {
  const a = new Uint8Array(len);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
}

export const defaultPrefs = (): PickPrefs => ({ kind: 'any', lean: 2, tags: {}, price: 0, mode: 'any', effort: 'any', style: 'three' });
const defaultSettings = (): Settings => ({ name: '', theme: 'light' });

/** Emoji to choose from for a list. */
export const LIST_EMOJI = ['🍽️', '🏠', '❤️', '👨‍👩‍👧', '💼', '🥪', '🍕', '🌮', '🍜', '🍔', '☕', '🎉', '✈️', '🌙'];

export const DEFAULT_LIST_NAME = 'My list';

export function newList(name = DEFAULT_LIST_NAME, emoji = '🍽️'): List {
  return { id: uid(), name: name.trim() || DEFAULT_LIST_NAME, emoji, places: [], tags: STARTER_TAGS.map((name) => ({ name })), prefs: defaultPrefs(), recentDays: 3 };
}

export function newData(): Data {
  const list = newList();
  return { v: 2, lists: [list], current: list.id, settings: defaultSettings() };
}

// ---------------------------------------------------------------------------------------------
// Dates. Visits are local calendar days ("2026-12-02"), not timestamps.

export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

const dayNum = (date: string): number => {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

/** Whole days from `date` to today (0 = today). */
export const daysSince = (date: string, now = new Date()): number => dayNum(today(now)) - dayNum(date);

export function ago(date: string, now = new Date()): string {
  const n = daysSince(date, now);
  if (n <= 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 14) return `${n} days ago`;
  if (n < 60) return `${Math.round(n / 7)} weeks ago`;
  if (n < 365) return `${Math.round(n / 30.4)} months ago`;
  const y = n / 365;
  return y < 1.5 ? 'a year ago' : `${Math.round(y)} years ago`;
}

export function niceDate(date: string, now = new Date()): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: y === now.getFullYear() ? undefined : 'numeric' });
}

// ---------------------------------------------------------------------------------------------
// Places

export const normTag = (t: string): string => t.trim().toLowerCase().replace(/\s+/g, ' ');
const normName = (s: string): string => s.trim().toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ');

export function newPlace(kind: Kind, name: string): Place {
  const now = Date.now();
  return { id: uid(), kind, name: name.trim(), tags: [], modes: [], closed: [], visits: [], createdAt: now, updatedAt: now };
}

export const lastVisit = (p: Place): string | undefined => p.visits.reduce<string | undefined>((m, v) => (!m || v.date > m ? v.date : m), undefined);

/** Never been (or never made). Those are "somewhere new" in the picker. */
export const isNew = (p: Place): boolean => !p.been && p.visits.length === 0;

export const sortVisits = (vs: Visit[]): Visit[] => vs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

export function addVisit(p: Place, date: string, note?: string): Visit {
  const v: Visit = { id: uid(6), date, note: note?.trim() || undefined };
  p.visits.push(v);
  sortVisits(p.visits);
  p.been = true;
  p.updatedAt = Date.now();
  return v;
}

/** Days left before a place is off its "not again for X days" break, or 0. */
export function cooldownLeft(p: Place, now = new Date()): number {
  const last = lastVisit(p);
  if (!p.cooldown || !last) return 0;
  return Math.max(0, p.cooldown - daysSince(last, now));
}

export const closedToday = (p: Place, now = new Date()): boolean => p.kind === 'out' && p.closed.includes(now.getDay());

/** Opens Apple Maps on iPhone (and Apple's web map elsewhere) searching for this place. */
export function mapsUrl(p: Pick<Place, 'name' | 'address'>): string {
  const q = new URLSearchParams();
  if (p.address?.trim()) {
    q.set('address', p.address.trim());
    q.set('q', p.name);
  } else q.set('q', p.name);
  return 'https://maps.apple.com/?' + q.toString();
}

export function addTag(d: List, raw: string): string | undefined {
  const name = normTag(raw);
  if (!name) return undefined;
  if (!d.tags.some((t) => t.name === name)) d.tags.push({ name });
  return name;
}

export const move = <T>(arr: T[], from: number, to: number): void => {
  const [x] = arr.splice(from, 1);
  arr.splice(to, 0, x);
};

// ---------------------------------------------------------------------------------------------
// Loading saved or imported data: fill in anything missing so older or partial data still works.

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object';
const str = (x: unknown): string | undefined => (typeof x === 'string' && x.trim() ? x : undefined);
const num = (x: unknown, lo: number, hi: number): number | undefined => (typeof x === 'number' && x >= lo && x <= hi ? Math.round(x) : undefined);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function normPlace(x: unknown): Place | undefined {
  if (!isObj(x) || !str(x.name)) return undefined;
  const kind: Kind = x.kind === 'home' ? 'home' : 'out';
  const visits = Array.isArray(x.visits)
    ? x.visits.filter((v): v is Visit => isObj(v) && typeof v.date === 'string' && DATE.test(v.date)).map((v) => ({ id: str(v.id) ?? uid(6), date: v.date, note: str(v.note) }))
    : [];
  const now = Date.now();
  return {
    id: str(x.id) ?? uid(),
    kind,
    name: String(x.name).trim(),
    tags: Array.isArray(x.tags) ? [...new Set(x.tags.filter((t): t is string => typeof t === 'string').map(normTag).filter(Boolean))] : [],
    price: num(x.price, 1, 4),
    modes: Array.isArray(x.modes) ? x.modes.filter((m): m is Mode => m in MODES) : [],
    effort: typeof x.effort === 'string' && x.effort in EFFORTS ? (x.effort as Effort) : undefined,
    address: str(x.address),
    notes: str(x.notes),
    rating: num(x.rating, 1, 5),
    favorite: x.favorite === true || undefined,
    neverAgain: x.neverAgain === true || undefined,
    been: x.been === true || undefined,
    closed: Array.isArray(x.closed) ? [...new Set(x.closed.filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : [],
    cooldown: num(x.cooldown, 1, 365),
    visits: sortVisits(visits),
    createdAt: typeof x.createdAt === 'number' ? x.createdAt : now,
    updatedAt: typeof x.updatedAt === 'number' ? x.updatedAt : now,
  };
}

/** One list from saved data. A v1 save is the whole app as one list, so this reads that too. */
function normList(raw: Record<string, unknown>, fallbackRecent = 3): List {
  const d = newList(str(raw.name) ?? DEFAULT_LIST_NAME, str(raw.emoji) ?? '🍽️');
  if (str(raw.id)) d.id = String(raw.id);
  if (Array.isArray(raw.places)) d.places = raw.places.map(normPlace).filter((p): p is Place => !!p);
  if (Array.isArray(raw.tags)) {
    const names = raw.tags.map((t) => (isObj(t) ? normTag(String(t.name ?? '')) : '')).filter(Boolean);
    d.tags = [...new Set(names)].map((name) => ({ name }));
  }
  // Every tag used on a place shows up in the tag list.
  for (const p of d.places) for (const t of p.tags) if (!d.tags.some((x) => x.name === t)) d.tags.push({ name: t });
  if (isObj(raw.prefs)) {
    const p = raw.prefs;
    const def = d.prefs;
    d.prefs = {
      kind: p.kind === 'out' || p.kind === 'home' ? p.kind : 'any',
      lean: num(p.lean, 0, 4) ?? def.lean,
      tags: isObj(p.tags) ? Object.fromEntries(Object.entries(p.tags).filter(([, v]) => v === 'want' || v === 'avoid')) as PickPrefs['tags'] : {},
      price: num(p.price, 0, 4) ?? 0,
      mode: typeof p.mode === 'string' && p.mode in MODES ? (p.mode as Mode) : 'any',
      effort: p.effort === 'quick' || p.effort === 'notproject' ? p.effort : 'any',
      style: p.style === 'one' || p.style === 'duel' ? p.style : 'three',
    };
  }
  d.recentDays = num(raw.recentDays, 0, 30) ?? fallbackRecent;
  return d;
}

export function normalize(raw: unknown): Data {
  const d = newData();
  if (!isObj(raw)) return d;
  const s = isObj(raw.settings) ? raw.settings : {};
  d.settings = {
    name: typeof s.name === 'string' ? s.name : '',
    theme: s.theme === 'dark' || s.theme === 'auto' ? s.theme : 'light',
  };
  if (Array.isArray(raw.lists)) {
    const lists = raw.lists.filter(isObj).map((l) => normList(l));
    // Ids must be unique, or switching lists would get confused.
    const ids = new Set<string>();
    for (const l of lists) {
      if (ids.has(l.id)) l.id = uid();
      ids.add(l.id);
    }
    if (lists.length) d.lists = lists;
  } else {
    // v1: everything was one list; its "skip recent" setting lived in settings.
    d.lists = [normList(raw, num(s.recentDays, 0, 30) ?? 3)];
  }
  d.current = d.lists.some((l) => l.id === raw.current) ? String(raw.current) : d.lists[0].id;
  return d;
}

// ---------------------------------------------------------------------------------------------
// Full backups (Settings only): a JSON file that replaces everything on the other device.

export const backupJson = (d: Data): string => JSON.stringify({ app: 'milksdinnerpicker', ...d }, null, 1);

export function parseBackup(text: string): Data {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a Dinner Picker backup (it isn't JSON).");
  }
  const r = raw as { app?: string; places?: unknown; lists?: unknown };
  if (r?.app !== 'milksdinnerpicker' || !(Array.isArray(r.places) || Array.isArray(r.lists))) throw new Error("That file isn't a Dinner Picker backup.");
  return normalize(raw);
}

// ---------------------------------------------------------------------------------------------
// Shared libraries: "MDP:" + base64url(deflated JSON). Copy/paste only, because on iPhone a link
// opens Safari, whose storage is separate from the Home Screen app.
//
// Merging adds places you don't have and updates the details of ones you do: blanks are filled in,
// and when the sender's copy was edited more recently their details win. Tags and visits add up.

export interface SharePlace {
  k: Kind;
  n: string; // name
  t?: string[]; // tags
  p?: number; // price
  m?: Mode[]; // modes
  e?: Effort;
  a?: string; // address
  o?: string; // notes
  r?: number; // rating
  f?: 1; // favorite
  x?: 1; // never again
  b?: 1; // been
  c?: number[]; // closed days
  cd?: number; // cooldown
  v?: [string, string?][]; // visits: date, note
  u: number; // updatedAt
}

export interface Share {
  v: 1;
  from?: string;
  /** The sender's list name, so you know which list it came from. */
  list?: string;
  places: SharePlace[];
}

export function sharePlace(p: Place): SharePlace {
  return {
    k: p.kind,
    n: p.name,
    t: p.tags.length ? p.tags : undefined,
    p: p.price,
    m: p.modes.length ? p.modes : undefined,
    e: p.effort,
    a: p.address,
    o: p.notes,
    r: p.rating,
    f: p.favorite ? 1 : undefined,
    x: p.neverAgain ? 1 : undefined,
    b: p.been || p.visits.length ? 1 : undefined,
    c: p.closed.length ? p.closed : undefined,
    cd: p.cooldown,
    v: p.visits.length ? p.visits.map((v) => (v.note ? [v.date, v.note] : [v.date])) : undefined,
    u: p.updatedAt,
  };
}

function placeFromShare(sp: SharePlace): Place {
  return normPlace({
    kind: sp.k,
    name: sp.n,
    tags: sp.t,
    price: sp.p,
    modes: sp.m,
    effort: sp.e,
    address: sp.a,
    notes: sp.o,
    rating: sp.r,
    favorite: sp.f === 1,
    neverAgain: sp.x === 1,
    been: sp.b === 1,
    closed: sp.c,
    cooldown: sp.cd,
    visits: (sp.v ?? []).map(([date, note]) => ({ date, note })),
    updatedAt: sp.u,
  })!;
}

/** The place you already have that matches a shared one (same kind and name). */
export const findSame = (d: List, sp: { k: Kind; n: string }): Place | undefined =>
  d.places.find((p) => p.kind === sp.k && normName(p.name) === normName(sp.n));

/** Brings a shared copy's details into a place you have. Returns true if anything changed. */
export function mergeInto(p: Place, sp: SharePlace): boolean {
  const before = JSON.stringify(p);
  const s = placeFromShare(sp);
  const newer = s.updatedAt > p.updatedAt;
  const take = <K extends 'price' | 'effort' | 'address' | 'notes' | 'rating' | 'cooldown'>(k: K) => {
    if (s[k] !== undefined && (p[k] === undefined || newer)) p[k] = s[k];
  };
  take('price');
  take('effort');
  take('address');
  take('notes');
  take('rating');
  take('cooldown');
  for (const k of ['favorite', 'neverAgain'] as const) {
    if (newer) p[k] = s[k];
    else if (s[k] && !p[k]) p[k] = true;
  }
  if (s.modes.length && (!p.modes.length || newer)) p.modes = s.modes;
  if (s.closed.length && (!p.closed.length || newer)) p.closed = s.closed;
  if (s.been) p.been = true;
  for (const t of s.tags) if (!p.tags.includes(t)) p.tags.push(t);
  // One visit per day: the same dinner logged on both phones counts once.
  for (const v of s.visits) {
    const mine = p.visits.find((x) => x.date === v.date);
    if (!mine) p.visits.push(v);
    else if (!mine.note && v.note) mine.note = v.note;
  }
  sortVisits(p.visits);
  const changed = JSON.stringify(p) !== before;
  if (changed) p.updatedAt = Math.max(p.updatedAt, s.updatedAt);
  return changed;
}

/** What pasting a shared place would do: add it, update yours, or nothing. */
export function previewMerge(d: List, sp: SharePlace): 'new' | 'update' | 'same' {
  const p = findSame(d, sp);
  if (!p) return 'new';
  return mergeInto(JSON.parse(JSON.stringify(p)), sp) ? 'update' : 'same';
}

/** Applies the chosen shared places. Returns how many were added and updated. */
export function applyShare(d: List, places: SharePlace[]): { added: number; updated: number } {
  let added = 0;
  let updated = 0;
  for (const sp of places) {
    const p = findSame(d, sp);
    if (p) {
      if (mergeInto(p, sp)) updated++;
    } else {
      d.places.push(placeFromShare(sp));
      added++;
    }
    for (const t of sp.t ?? []) addTag(d, t);
  }
  return { added, updated };
}

const PREFIX = 'MDP:';

function b64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const unb64url = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

/** "z" + deflated JSON when the browser can compress (much shorter codes), else "j" + plain JSON. */
export async function encodeShare(s: Share): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(s));
  if (typeof CompressionStream === 'function') return PREFIX + 'z' + b64url(await pipe(json, new CompressionStream('deflate-raw')));
  return PREFIX + 'j' + b64url(json);
}

/** Finds an MDP: code anywhere in pasted text (the whole message usually gets pasted). */
export async function decodeShare(text: string): Promise<Share | undefined> {
  const m = text.match(/MDP:([zj])([A-Za-z0-9_-]+)/);
  if (!m) return undefined;
  try {
    let bytes = unb64url(m[2]);
    if (m[1] === 'z') bytes = (await pipe(bytes, new DecompressionStream('deflate-raw'))) as Uint8Array<ArrayBuffer>;
    const s = JSON.parse(new TextDecoder().decode(bytes)) as Share;
    if (!Array.isArray(s.places)) return undefined;
    if (typeof s.from !== 'string') s.from = undefined;
    if (typeof s.list !== 'string' || !s.list.trim()) s.list = undefined;
    s.places = s.places.filter((p) => p && typeof p.n === 'string' && p.n.trim() && (p.k === 'out' || p.k === 'home'));
    return s;
  } catch {
    return undefined;
  }
}

export async function shareText(s: Share): Promise<string> {
  const out = s.places.filter((p) => p.k === 'out');
  const home = s.places.filter((p) => p.k === 'home');
  const part = (label: string, emoji: string, ps: SharePlace[]) => {
    if (!ps.length) return '';
    const names = ps.slice(0, 12).map((p) => p.n);
    const more = ps.length > 12 ? `, +${ps.length - 12} more` : '';
    return `${emoji} ${label} (${ps.length}): ${names.join(', ')}${more}\n`;
  };
  const name = s.list ? `“${s.list}”` : 'dinner list';
  const head = s.from ? `${s.from} shared their ${name}:` : s.list ? `Our ${name} list:` : 'Our dinner list:';
  return `${head}\n${part('Restaurants', '🍽️', out)}${part('Home cooking', '🏠', home)}\nGot Milk's Dinner Picker? Copy this whole message and tap “Paste a shared list”.\n${await encodeShare(s)}`;
}
