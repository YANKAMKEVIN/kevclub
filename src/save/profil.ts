/**
 * Profil du joueur sur cet appareil (indépendant de la carrière en cours) : ce qu'il a déjà appris.
 * Versionné comme la sauvegarde : PROFIL_MIGRATIONS[n] fait passer de la version n à n + 1.
 */
import type { KeyValueStore } from './save';

export const PROFIL_KEY = 'kevclub.profil';
export const PROFIL_VERSION = 1;

export interface Profil {
  version: number;
  /** Le guidage du premier lancement est terminé (premier match lancé). */
  guideFait: boolean;
}

type Brut = Record<string, unknown>;

export const PROFIL_MIGRATIONS: Record<number, (raw: Brut) => Brut> = {
  // v0 : avant la 1.3, pas de profil. Qui a déjà une carrière sait jouer : pas de main fantôme.
  0: (raw) => ({ guideFait: raw.aUneCarriere === true, version: 1 }),
};

/** Reconstruit un profil sûr à partir de ce qui est stocké (ou de rien). */
export function migrerProfil(raw: Brut | null, aUneCarriere: boolean): Profil {
  let cur: Brut = raw && typeof raw.version === 'number' ? raw : { version: 0, aUneCarriere };
  let v = cur.version as number;
  if (!Number.isInteger(v) || v < 0 || v > PROFIL_VERSION) return { version: PROFIL_VERSION, guideFait: true };
  while (v < PROFIL_VERSION) {
    cur = PROFIL_MIGRATIONS[v]!(cur);
    v++;
  }
  return { version: PROFIL_VERSION, guideFait: cur.guideFait === true };
}

export function lireProfil(store: KeyValueStore, aUneCarriere: boolean): Profil {
  let raw: Brut | null = null;
  try {
    const text = store.getItem(PROFIL_KEY);
    const parsed: unknown = text ? JSON.parse(text) : null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) raw = parsed as Brut;
  } catch {
    /* profil illisible : on repart de la carrière */
  }
  return migrerProfil(raw, aUneCarriere);
}

export function ecrireProfil(store: KeyValueStore, p: Profil): void {
  store.setItem(PROFIL_KEY, JSON.stringify(p));
}
