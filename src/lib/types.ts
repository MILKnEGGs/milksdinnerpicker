// Saved data. Everything lives in one record in this device's IndexedDB.

/** Eat out (a restaurant) or cook at home. */
export type Kind = 'out' | 'home';

/** How you can get food from a restaurant. */
export type Mode = 'dine' | 'takeout' | 'delivery';

/** How much work a home meal is. */
export type Effort = 'quick' | 'normal' | 'project';

export type ThemeMode = 'light' | 'dark' | 'auto';

export interface Visit {
  id: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  note?: string;
}

export interface Place {
  id: string;
  kind: Kind;
  /** "Mario's Pizza" or "Tacos". Being specific is done in the name ("Chicken tacos"). */
  name: string;
  /** Tag names, lowercase. Names (not ids) so shared libraries line up across phones. */
  tags: string[];
  /** Restaurants: 1–4 ($ to $$$$). */
  price?: number;
  /** Restaurants: how you can eat there. Empty means "not set" and matches any filter. */
  modes: Mode[];
  /** Home meals. */
  effort?: Effort;
  address?: string;
  notes?: string;
  /** Your overall rating, 1–5. */
  rating?: number;
  favorite?: boolean;
  /** A bad experience: never picked, and flagged in the library. */
  neverAgain?: boolean;
  /** Been before, even with no dated visit logged. Visits imply it too. */
  been?: boolean;
  /** Days of the week it's closed (0 = Sunday). */
  closed: number[];
  /** Don't pick it again for this many days after a visit. */
  cooldown?: number;
  visits: Visit[];
  createdAt: number;
  /** Last edit, so a shared copy can tell whose details are newer. */
  updatedAt: number;
}

export interface Tag {
  name: string;
}

export type TagState = 'want' | 'avoid';

/** The picker's choices, kept between visits on this device. */
export interface PickPrefs {
  kind: Kind | 'any';
  /** 0 = somewhere new … 4 = a familiar favorite. */
  lean: number;
  tags: Record<string, TagState>;
  /** Highest price, 1–4; 0 = any. */
  price: number;
  mode: Mode | 'any';
  effort: 'any' | 'quick' | 'notproject';
  style: 'three' | 'one' | 'duel';
}

/** App-wide settings (every list shares these). */
export interface Settings {
  name: string;
  theme: ThemeMode;
}

/**
 * One list of places with its own tags, history and picker choices ("Home", "Work lunch"…).
 * Lists are separate: what you had at lunch doesn't count as "recently" at home.
 */
export interface List {
  id: string;
  name: string;
  emoji: string;
  places: Place[];
  tags: Tag[];
  prefs: PickPrefs;
  /** Skip places you've had in the last N days (soft: ignored if nothing else is left). 0 = off. */
  recentDays: number;
}

export interface Data {
  v: 2;
  lists: List[];
  /** The list you're using now. */
  current: string;
  settings: Settings;
}
