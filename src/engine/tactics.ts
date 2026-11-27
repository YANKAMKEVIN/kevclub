import type { FormationId, Mentalite, Player, Position, Pressing, Tactics } from '../core/types';
import { effectiveRating, overallFor } from './players';

export interface FormationSlot {
  pos: Position;
  x: number; // 0 = propre but, 1 = but adverse
  y: number; // 0 = gauche, 1 = droite
}

const line = (pos: Position, x: number, n: number): FormationSlot[] =>
  Array.from({ length: n }, (_, i) => ({ pos, x, y: (i + 1) / (n + 1) }));

export const FORMATIONS: Record<FormationId, FormationSlot[]> = {
  '4-4-2': [...line('GB', 0.04, 1), ...line('DEF', 0.2, 4), ...line('MIL', 0.45, 4), ...line('ATT', 0.7, 2)],
  '4-3-3': [...line('GB', 0.04, 1), ...line('DEF', 0.2, 4), ...line('MIL', 0.43, 3), ...line('ATT', 0.7, 3)],
  '4-2-3-1': [
    ...line('GB', 0.04, 1),
    ...line('DEF', 0.2, 4),
    ...line('MIL', 0.36, 2),
    ...line('MIL', 0.54, 3),
    ...line('ATT', 0.73, 1),
  ],
  '3-5-2': [...line('GB', 0.04, 1), ...line('DEF', 0.2, 3), ...line('MIL', 0.45, 5), ...line('ATT', 0.7, 2)],
  '5-3-2': [...line('GB', 0.04, 1), ...line('DEF', 0.19, 5), ...line('MIL', 0.43, 3), ...line('ATT', 0.68, 2)],
};

export const FORMATION_IDS = Object.keys(FORMATIONS) as FormationId[];

export const MENTALITES: { id: Mentalite; libelle: string }[] = [
  { id: 'defensive', libelle: 'Bloc bas' },
  { id: 'equilibree', libelle: 'Équilibrée' },
  { id: 'offensive', libelle: 'All-in' },
];
export const PRESSINGS: { id: Pressing; libelle: string }[] = [
  { id: 'bas', libelle: 'Attentiste' },
  { id: 'moyen', libelle: 'Normal' },
  { id: 'haut', libelle: 'Étouffant' },
];

export const isAvailable = (p: Player): boolean => p.blessure <= 0 && p.suspension <= 0;

/** Note d'un joueur sur un poste donné (pénalité hors poste). */
export function slotRating(p: Player, pos: Position): number {
  const base = effectiveRating(p) * (overallFor(pos, p.attrs) / Math.max(1, overallFor(p.position, p.attrs)));
  return p.position === pos ? base : base * 0.9;
}

/** Choisit automatiquement le meilleur onze et le banc. */
export function autoLineup(squad: Player[], formation: FormationId): Pick<Tactics, 'titulaires' | 'remplacants'> {
  const slots = FORMATIONS[formation];
  const pool = squad.filter(isAvailable);
  const taken = new Set<number>();
  const titulaires: number[] = [];
  // on remplit d'abord le gardien, puis les postes dans l'ordre : chaque poste prend son meilleur
  for (const slot of slots) {
    let best: Player | undefined;
    let bestScore = -1;
    for (const p of pool) {
      if (taken.has(p.id)) continue;
      const score = slotRating(p, slot.pos) * (p.position === slot.pos ? 1 : 0.8);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (best) {
      taken.add(best.id);
      titulaires.push(best.id);
    }
  }
  const bench = pool
    .filter((p) => !taken.has(p.id))
    .sort((a, b) => effectiveRating(b) - effectiveRating(a));
  const remplacants: number[] = [];
  const gb = bench.find((p) => p.position === 'GB');
  if (gb) remplacants.push(gb.id);
  for (const p of bench) {
    if (remplacants.length >= 7) break;
    if (!remplacants.includes(p.id)) remplacants.push(p.id);
  }
  return { titulaires, remplacants };
}

export interface TeamStrength {
  attaque: number;
  milieu: number;
  defense: number;
  gardien: number;
}

const REF: Record<Position, number> = { GB: 1, DEF: 4, MIL: 4, ATT: 2 };

/**
 * Force par ligne d'un onze. `lineup` contient les joueurs dans l'ordre des postes
 * de la formation ; un joueur manquant (exclu) affaiblit sa ligne.
 */
export function teamStrength(
  lineup: (Player | null)[],
  tactics: Pick<Tactics, 'formation' | 'mentalite' | 'pressing'>,
  fatigue: (p: Player) => number = () => 1,
): TeamStrength {
  const slots = FORMATIONS[tactics.formation];
  const sums: Record<Position, number> = { GB: 0, DEF: 0, MIL: 0, ATT: 0 };
  const counts: Record<Position, number> = { GB: 0, DEF: 0, MIL: 0, ATT: 0 };
  slots.forEach((slot, i) => {
    counts[slot.pos]++;
    const p = lineup[i];
    if (p) sums[slot.pos] += slotRating(p, slot.pos) * fatigue(p);
  });
  const lineValue = (pos: Position): number => {
    const n = counts[pos];
    if (n === 0) return 0;
    return (sums[pos] / n) * Math.sqrt(n / REF[pos]) * (sumPresent(lineup, slots, pos) / n);
  };
  const def = lineValue('DEF');
  const mil = lineValue('MIL');
  const att = lineValue('ATT');
  const gb = sums.GB;
  const s: TeamStrength = {
    gardien: gb,
    defense: def * 0.75 + mil * 0.25,
    milieu: mil * 0.7 + def * 0.15 + att * 0.15,
    attaque: att * 0.7 + mil * 0.3,
  };
  if (tactics.mentalite === 'offensive') {
    s.attaque *= 1.08;
    s.defense *= 0.92;
  } else if (tactics.mentalite === 'defensive') {
    s.attaque *= 0.9;
    s.defense *= 1.08;
  }
  if (tactics.pressing === 'haut') s.milieu *= 1.05;
  else if (tactics.pressing === 'bas') {
    s.milieu *= 0.96;
    s.defense *= 1.02;
  }
  return s;
}

function sumPresent(lineup: (Player | null)[], slots: FormationSlot[], pos: Position): number {
  let n = 0;
  slots.forEach((s, i) => {
    if (s.pos === pos && lineup[i]) n++;
  });
  return n;
}

export const strengthIndex = (s: TeamStrength): number =>
  Math.round(s.attaque * 0.3 + s.milieu * 0.3 + s.defense * 0.3 + s.gardien * 0.1);

/**
 * Échange deux joueurs entre titulaires, banc et réserve.
 * Un joueur absent des deux listes est en réserve.
 */
export function swapPlayers(t: Pick<Tactics, 'titulaires' | 'remplacants'>, a: number, b: number): void {
  if (a === b) return;
  const where = (id: number): ['titulaires' | 'remplacants', number] | null => {
    const ti = t.titulaires.indexOf(id);
    if (ti >= 0) return ['titulaires', ti];
    const bi = t.remplacants.indexOf(id);
    if (bi >= 0) return ['remplacants', bi];
    return null;
  };
  const wa = where(a);
  const wb = where(b);
  if (wa && wb) {
    t[wa[0]][wa[1]] = b;
    t[wb[0]][wb[1]] = a;
  } else if (wa) t[wa[0]][wa[1]] = b;
  else if (wb) t[wb[0]][wb[1]] = a;
}

/** Ajoute un joueur de la réserve sur le banc (7 places), ou l'en retire. */
export function toggleBench(t: Pick<Tactics, 'titulaires' | 'remplacants'>, id: number): void {
  const i = t.remplacants.indexOf(id);
  if (i >= 0) t.remplacants.splice(i, 1);
  else if (!t.titulaires.includes(id) && t.remplacants.length < 7) t.remplacants.push(id);
}
