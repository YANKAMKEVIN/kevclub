import type { GameState } from '../core/types';
import { ecrireProfil, lireProfil, type Profil } from '../save/profil';
import { browserStore, SaveManager } from '../save/save';

export type Tab = 'bureau' | 'effectif' | 'tactique' | 'mercato' | 'competitions' | 'club';
export type Screen = 'titre' | 'nouvelle' | 'jeu' | 'match';

export interface Settings {
  son: boolean;
  vitesse: 1 | 2 | 4;
}

const SETTINGS_KEY = 'kevclub.reglages';

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { son: true, vitesse: 2, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    /* stockage indisponible */
  }
  return { son: true, vitesse: 2 };
}

type Listener = () => void;

export class Store {
  game: GameState | null = null;
  screen: Screen = 'titre';
  tab: Tab = 'bureau';
  settings: Settings = loadSettings();
  private readonly kv = browserStore();
  readonly saves = new SaveManager(this.kv);
  /** Ce que le joueur a déjà appris sur cet appareil (guidage du premier lancement). */
  profil: Profil = lireProfil(this.kv, this.saves.hasSave());
  private listeners: Listener[] = [];

  subscribe(fn: Listener): void {
    this.listeners.push(fn);
  }

  emit(): void {
    for (const l of this.listeners) l();
  }

  /** Modifie la partie, sauvegarde et rafraîchit l'affichage. */
  commit(fn: (g: GameState) => void): void {
    if (!this.game) return;
    fn(this.game);
    this.persist();
    this.emit();
  }

  persist(): void {
    if (this.game) this.saves.save(this.game);
  }

  /** Le premier match est lancé : la main fantôme ne reviendra plus. */
  terminerGuide(): void {
    if (this.profil.guideFait) return;
    this.profil = { ...this.profil, guideFait: true };
    ecrireProfil(this.kv, this.profil);
  }

  go(screen: Screen, tab?: Tab): void {
    this.screen = screen;
    if (tab) this.tab = tab;
    this.emit();
  }

  setSettings(s: Partial<Settings>): void {
    this.settings = { ...this.settings, ...s };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      /* rien */
    }
    this.emit();
  }
}

export const store = new Store();
