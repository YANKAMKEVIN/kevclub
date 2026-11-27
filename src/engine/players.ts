import { Rng, clamp } from '../core/rng';
import type { Attributes, AttributeKey, Player, Position } from '../core/types';
import { NOMS, PRENOMS } from '../data/names';

/** Poids des attributs dans la note globale, par poste. */
export const WEIGHTS: Record<Position, Partial<Record<AttributeKey, number>>> = {
  GB: { gardien: 0.72, physique: 0.1, passe: 0.1, defense: 0.08 },
  DEF: { defense: 0.5, physique: 0.2, passe: 0.15, technique: 0.15 },
  MIL: { passe: 0.35, technique: 0.25, defense: 0.15, physique: 0.15, finition: 0.1 },
  ATT: { finition: 0.45, technique: 0.25, physique: 0.15, passe: 0.15 },
};

export function overallFor(position: Position, a: Attributes): number {
  const w = WEIGHTS[position];
  let s = 0;
  for (const k of Object.keys(w) as AttributeKey[]) s += (w[k] ?? 0) * a[k];
  return Math.round(s);
}

export const overall = (p: Player): number => overallFor(p.position, p.attrs);

/** Note effective du jour : forme et moral pèsent sur la performance. */
export function effectiveRating(p: Player): number {
  const forme = 0.75 + 0.25 * (p.forme / 100);
  const moral = 0.94 + 0.12 * (p.moral / 100);
  return overall(p) * forme * moral;
}

export function playerValue(p: Pick<Player, 'age' | 'potentiel' | 'position' | 'attrs' | 'contrat'>): number {
  const ovr = overallFor(p.position, p.attrs);
  let v = 50_000 * Math.pow(1.11, ovr - 45);
  if (p.age <= 21) v *= 1 + Math.max(0, p.potentiel - ovr) / 40;
  else if (p.age >= 31) v *= Math.max(0.25, 1 - (p.age - 30) * 0.14);
  if (p.contrat <= 1) v *= 0.7;
  return roundMoney(v);
}

export function fairWage(p: Pick<Player, 'age' | 'potentiel' | 'position' | 'attrs'>): number {
  const ovr = overallFor(p.position, p.attrs);
  const base = (50_000 * Math.pow(1.11, ovr - 45)) / 150;
  return Math.max(400, Math.round(base / 50) * 50);
}

export function roundMoney(v: number): number {
  if (v >= 1_000_000) return Math.round(v / 50_000) * 50_000;
  if (v >= 100_000) return Math.round(v / 5_000) * 5_000;
  return Math.max(0, Math.round(v / 1_000) * 1_000);
}

const PRIMARY: Record<Position, AttributeKey[]> = {
  GB: ['gardien'],
  DEF: ['defense', 'physique'],
  MIL: ['passe', 'technique'],
  ATT: ['finition', 'technique'],
};

/** Crée des attributs dont la note globale au poste avoisine `target`. */
export function makeAttributes(rng: Rng, position: Position, target: number): Attributes {
  const a: Attributes = { gardien: 0, defense: 0, passe: 0, technique: 0, finition: 0, physique: 0 };
  for (const k of Object.keys(a) as AttributeKey[]) {
    const isPrimary = PRIMARY[position].includes(k);
    const isWeighted = (WEIGHTS[position][k] ?? 0) > 0;
    const base = isPrimary ? target + 4 : isWeighted ? target - 4 : target * 0.45;
    a[k] = clamp(Math.round(rng.gauss(base, isPrimary ? 4 : 6)), 15, 99);
  }
  if (position !== 'GB') a.gardien = clamp(Math.round(rng.gauss(18, 5)), 8, 40);
  // ajustement fin pour coller à la cible
  const diff = target - overallFor(position, a);
  for (const k of PRIMARY[position]) a[k] = clamp(a[k] + diff, 15, 99);
  for (const k of Object.keys(WEIGHTS[position]) as AttributeKey[]) {
    if (!PRIMARY[position].includes(k)) a[k] = clamp(a[k] + Math.round(diff * 0.8), 15, 99);
  }
  return a;
}

export interface PlayerSeed {
  id: number;
  position: Position;
  target: number;
  age?: number;
  clubId: number | null;
  numero?: number;
}

export function emptyStats(): Player['stats'] {
  return { matchs: 0, buts: 0, passes: 0, notes: 0, jaunes: 0, rouges: 0 };
}

export function generatePlayer(rng: Rng, s: PlayerSeed): Player {
  const age = s.age ?? clamp(Math.round(rng.gauss(26, 4.5)), 17, 35);
  const attrs = makeAttributes(rng, s.position, s.target);
  const ovr = overallFor(s.position, attrs);
  const marge = age <= 20 ? rng.int(6, 22) : age <= 24 ? rng.int(2, 12) : age <= 28 ? rng.int(0, 4) : 0;
  const p: Player = {
    id: s.id,
    prenom: rng.pick(PRENOMS),
    nom: rng.pick(NOMS),
    age,
    position: s.position,
    attrs,
    potentiel: clamp(ovr + marge, ovr, 95),
    clubId: s.clubId,
    salaire: 0,
    contrat: rng.int(1, 4),
    moral: rng.int(60, 80),
    forme: 100,
    blessure: 0,
    suspension: 0,
    jaunesCumules: 0,
    numero: s.numero ?? 0,
    stats: emptyStats(),
    carriere: { matchs: 0, buts: 0 },
    aVendre: false,
  };
  p.salaire = fairWage(p);
  return p;
}

/** Composition type d'un effectif de 25 joueurs. */
export const SQUAD_TEMPLATE: readonly Position[] = [
  'GB', 'GB', 'GB',
  'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF',
  'MIL', 'MIL', 'MIL', 'MIL', 'MIL', 'MIL', 'MIL', 'MIL',
  'ATT', 'ATT', 'ATT', 'ATT', 'ATT', 'ATT',
];

export const targetForReputation = (rep: number): number => Math.round(35 + rep * 0.48);

const NUMEROS: Record<Position, number[]> = {
  GB: [1, 16, 30],
  DEF: [2, 3, 4, 5, 12, 13, 15, 22, 24],
  MIL: [6, 8, 10, 14, 17, 18, 20, 21, 26],
  ATT: [7, 9, 11, 19, 23, 27, 29],
};

export function generateSquad(rng: Rng, clubId: number, reputation: number, firstId: number): Player[] {
  const base = targetForReputation(reputation);
  const used: Record<Position, number> = { GB: 0, DEF: 0, MIL: 0, ATT: 0 };
  return SQUAD_TEMPLATE.map((position, i) => {
    // les premiers de chaque poste sont les titulaires, plus forts
    const rank = used[position]++;
    const target = clamp(Math.round(base + 5 - rank * 1.6 + rng.gauss(0, 3)), 30, 92);
    const numero = NUMEROS[position][rank] ?? 31 + i;
    return generatePlayer(rng, { id: firstId + i, position, target, clubId, numero });
  });
}

export function fullName(p: Pick<Player, 'prenom' | 'nom'>): string {
  return `${p.prenom} ${p.nom}`;
}

export function shortName(p: Pick<Player, 'prenom' | 'nom'>): string {
  return `${p.prenom.charAt(0)}. ${p.nom}`;
}
