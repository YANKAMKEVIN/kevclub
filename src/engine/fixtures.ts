import type { Rng } from '../core/rng';
import type { CalendarSlot, Club, Fixture, GameState } from '../core/types';

/** Paires aller (méthode du cercle) pour un nombre pair d'équipes. */
export function roundRobin(ids: number[]): [number, number][][] {
  if (ids.length % 2 !== 0) throw new Error('nombre d\'équipes impair');
  const n = ids.length;
  const arr = [...ids];
  const rounds: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [number, number][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i] as number;
      const b = arr[n - 1 - i] as number;
      // alternance domicile/extérieur pour équilibrer
      pairs.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    // rotation : le premier reste fixe
    const last = arr.pop() as number;
    arr.splice(1, 0, last);
  }
  return rounds;
}

export const LEAGUE_ROUNDS = 22;
export const CUP_ROUNDS = ['Tour préliminaire', 'Huitièmes de finale', 'Quarts de finale', 'Demi-finales', 'Finale'] as const;
const CUP_AFTER = [3, 7, 11, 16, 20]; // la coupe se joue après ces journées de championnat (index 1-based)

export function buildCalendar(): CalendarSlot[] {
  const slots: CalendarSlot[] = [];
  let cup = 0;
  for (let r = 1; r <= LEAGUE_ROUNDS; r++) {
    slots.push({ index: slots.length, type: 'ligue', round: r, label: `Journée ${r}` });
    if (CUP_AFTER[cup] === r) {
      slots.push({ index: slots.length, type: 'coupe', round: cup + 1, label: `Coupe : ${CUP_ROUNDS[cup]}` });
      cup++;
    }
  }
  return slots;
}

/** Slots pendant lesquels le mercato d'hiver est ouvert (en plus de la préparation). */
export const WINTER_WINDOW = { from: 12, to: 15 };

export function leagueFixtures(rng: Rng, clubs: Club[], calendar: CalendarSlot[], firstId: number): Fixture[] {
  const fixtures: Fixture[] = [];
  let id = firstId;
  for (const div of [1, 2] as const) {
    const ids = rng.shuffle(clubs.filter((c) => c.division === div).map((c) => c.id));
    const aller = roundRobin(ids);
    const all = [...aller, ...aller.map((r) => r.map(([h, a]) => [a, h] as [number, number]))];
    all.forEach((pairs, r) => {
      const slot = calendar.find((s) => s.type === 'ligue' && s.round === r + 1);
      if (!slot) return;
      for (const [home, away] of pairs) {
        fixtures.push({ id: id++, slot: slot.index, competition: div === 1 ? 'ligue1' : 'ligue2', round: r + 1, home, away, result: null });
      }
    });
  }
  return fixtures;
}

/** Vainqueur d'un match de coupe joué. */
export function cupWinner(f: Fixture): number | null {
  if (!f.result) return null;
  const { hg, ag, tab } = f.result;
  if (hg !== ag) return hg > ag ? f.home : f.away;
  if (tab) return tab.h > tab.a ? f.home : f.away;
  return null;
}

/**
 * Tire au sort les affiches d'un tour de coupe si elles n'existent pas encore.
 * Tour 1 : la Ligue Horizon + les 4 derniers (réputation) de Ligue Étoile.
 * Tour 2 : les 8 qualifiés + les 8 meilleurs de Ligue Étoile.
 */
export function drawCupRound(state: GameState, rng: Rng, round: number): Fixture[] {
  const existing = state.fixtures.filter((f) => f.competition === 'coupe' && f.round === round);
  if (existing.length > 0) return [];
  const slot = state.calendar.find((s) => s.type === 'coupe' && s.round === round);
  if (!slot) return [];
  let entrants: number[];
  const d1 = state.clubs.filter((c) => c.division === 1).sort((a, b) => b.reputation - a.reputation);
  if (round === 1) {
    entrants = [...state.clubs.filter((c) => c.division === 2).map((c) => c.id), ...d1.slice(8).map((c) => c.id)];
  } else {
    const prev = state.fixtures.filter((f) => f.competition === 'coupe' && f.round === round - 1);
    entrants = prev.map(cupWinner).filter((x): x is number => x !== null);
    if (round === 2) entrants.push(...d1.slice(0, 8).map((c) => c.id));
  }
  rng.shuffle(entrants);
  const out: Fixture[] = [];
  for (let i = 0; i + 1 < entrants.length; i += 2) {
    out.push({
      id: state.nextId++, slot: slot.index, competition: 'coupe', round,
      home: entrants[i] as number, away: entrants[i + 1] as number, result: null,
    });
  }
  return out;
}

export function cupStageReached(state: GameState, clubId: number): string {
  const cup = state.fixtures.filter((f) => f.competition === 'coupe' && (f.home === clubId || f.away === clubId));
  if (cup.length === 0) return 'Non engagé';
  const last = cup.reduce((a, b) => (b.round > a.round ? b : a));
  const name = CUP_ROUNDS[last.round - 1] ?? '';
  if (!last.result) return name;
  const w = cupWinner(last);
  if (last.round === CUP_ROUNDS.length && w === clubId) return 'Vainqueur';
  return w === clubId ? `Qualifié (${name})` : `Éliminé en ${name.toLowerCase()}`;
}
