import type { GameState } from '../src/core/types';
import { newGame } from '../src/engine/game';
import { playSlot, startSeason } from '../src/engine/season';

export const fresh = (seed = 42, clubId = 13): GameState => newGame(seed, clubId, 'Testeur');

export function playSeason(state: GameState): void {
  startSeason(state);
  while (state.phase === 'saison') playSlot(state);
}

export class MemStore {
  m = new Map<string, string>();
  getItem(k: string): string | null { return this.m.get(k) ?? null; }
  setItem(k: string, v: string): void { this.m.set(k, v); }
  removeItem(k: string): void { this.m.delete(k); }
}
