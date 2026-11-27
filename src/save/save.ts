import type { GameState } from '../core/types';
import { SAVE_VERSION } from '../engine/game';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = 'kevclub.partie';
export const BACKUP_KEY = 'kevclub.partie.secours';
const MAGIC = 'KEVCLUB';

interface Envelope {
  magic: string;
  version: number;
  savedAt: string;
  checksum: string;
  data: string;
}

/** Empreinte FNV-1a 32 bits, suffisante pour détecter une sauvegarde abîmée. */
export function checksum(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/** migrations[n] fait passer une sauvegarde de la version n à n + 1. */
export const MIGRATIONS: Record<number, Migration> = {
  1: (raw) => ({ ...raw, trophees: raw.trophees ?? [], entrainement: raw.entrainement ?? 'equilibre', version: 2 }),
  2: (raw) => ({ ...raw, offers: raw.offers ?? [], history: raw.history ?? [], version: 3 }),
};

export function migrate(raw: Record<string, unknown>): GameState {
  let v = typeof raw.version === 'number' ? raw.version : 1;
  if (v > SAVE_VERSION) throw new Error(`Sauvegarde trop récente (v${v}).`);
  let cur = raw;
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) throw new Error(`Pas de migration depuis v${v}.`);
    cur = m(cur);
    v++;
  }
  cur.version = SAVE_VERSION;
  validate(cur);
  return cur as unknown as GameState;
}

function validate(raw: Record<string, unknown>): void {
  const req = ['clubs', 'players', 'fixtures', 'calendar', 'clubId', 'saison', 'slot', 'phase'];
  for (const k of req) if (!(k in raw)) throw new Error(`Sauvegarde incomplète : ${k} manquant.`);
  if (!Array.isArray(raw.clubs) || raw.clubs.length < 2) throw new Error('Sauvegarde invalide : clubs.');
}

export function serialize(state: GameState): string {
  const data = JSON.stringify(state);
  const env: Envelope = { magic: MAGIC, version: state.version, savedAt: new Date().toISOString(), checksum: checksum(data), data };
  return JSON.stringify(env);
}

export function deserialize(text: string): GameState {
  const env = JSON.parse(text) as Partial<Envelope>;
  if (env.magic !== MAGIC || typeof env.data !== 'string') throw new Error('Fichier non reconnu.');
  if (checksum(env.data) !== env.checksum) throw new Error('Sauvegarde corrompue (empreinte invalide).');
  return migrate(JSON.parse(env.data) as Record<string, unknown>);
}

export class SaveManager {
  constructor(private readonly store: KeyValueStore) {}

  /** Sauvegarde atomique : l'ancienne partie valide devient la copie de secours. */
  save(state: GameState): void {
    const text = serialize(state);
    const previous = this.store.getItem(SAVE_KEY);
    if (previous) {
      try {
        deserialize(previous);
        this.store.setItem(BACKUP_KEY, previous);
      } catch {
        /* l'ancienne est abîmée : on ne l'utilise pas comme secours */
      }
    }
    this.store.setItem(SAVE_KEY, text);
  }

  /** Charge la partie, ou la copie de secours si la principale est illisible. */
  load(): { state: GameState; fromBackup: boolean } | null {
    for (const [key, fromBackup] of [[SAVE_KEY, false], [BACKUP_KEY, true]] as const) {
      const text = this.store.getItem(key);
      if (!text) continue;
      try {
        return { state: deserialize(text), fromBackup };
      } catch {
        /* on essaie la suivante */
      }
    }
    return null;
  }

  hasSave(): boolean {
    return this.load() !== null;
  }

  clear(): void {
    this.store.removeItem(SAVE_KEY);
    this.store.removeItem(BACKUP_KEY);
  }
}

/** Stockage navigateur protégé (mode privé, quota plein…) avec repli mémoire. */
export function browserStore(): KeyValueStore {
  const mem = new Map<string, string>();
  const safe = <T>(fn: () => T, fallback: T): T => {
    try {
      return fn();
    } catch {
      return fallback;
    }
  };
  return {
    getItem: (k) => safe(() => localStorage.getItem(k), null) ?? mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
      safe(() => localStorage.setItem(k, v), undefined);
    },
    removeItem: (k) => {
      mem.delete(k);
      safe(() => localStorage.removeItem(k), undefined);
    },
  };
}
