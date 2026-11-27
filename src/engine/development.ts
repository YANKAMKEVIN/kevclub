import { Rng, clamp } from '../core/rng';
import type { AttributeKey, Entrainement, Player } from '../core/types';
import { overall, WEIGHTS } from './players';

export const ENTRAINEMENTS: { id: Entrainement; libelle: string; detail: string }[] = [
  { id: 'equilibre', libelle: 'Équilibré', detail: 'Progression harmonieuse de tous les attributs.' },
  { id: 'attaque', libelle: 'Finition & technique', detail: 'Les attaquants et milieux gagnent en efficacité devant le but.' },
  { id: 'defense', libelle: 'Bloc défensif', detail: 'Placement, duels et relances : la défense se renforce.' },
  { id: 'physique', libelle: 'Foncier', detail: 'Récupération plus rapide entre les matchs, physique en hausse.' },
  { id: 'jeunes', libelle: 'Cap sur les jeunes', detail: 'Les moins de 22 ans progressent nettement plus vite.' },
];

const FOCUS_ATTRS: Record<Entrainement, AttributeKey[]> = {
  equilibre: [],
  attaque: ['finition', 'technique'],
  defense: ['defense', 'gardien'],
  physique: ['physique'],
  jeunes: [],
};

function pickAttr(rng: Rng, p: Player, focus: Entrainement): AttributeKey {
  const w = WEIGHTS[p.position];
  const keys = Object.keys(w) as AttributeKey[];
  const weights = keys.map((k) => (w[k] ?? 0) * (FOCUS_ATTRS[focus].includes(k) ? 2.5 : 1));
  return keys[rng.weighted(weights)] ?? keys[0] ?? 'physique';
}

function applyDelta(rng: Rng, p: Player, delta: number, focus: Entrainement): void {
  const steps = Math.abs(Math.round(delta * 1.4));
  const sign = delta >= 0 ? 1 : -1;
  for (let i = 0; i < steps; i++) {
    const k = sign < 0 && p.age >= 30 && rng.chance(0.4) ? 'physique' : pickAttr(rng, p, focus);
    p.attrs[k] = clamp(p.attrs[k] + sign, 10, 99);
    if (sign > 0 && overall(p) >= p.potentiel) break;
  }
}

/** Petite progression hebdomadaire due à l'entraînement. */
export function weeklyTraining(rng: Rng, p: Player, focus: Entrainement): void {
  if (p.age > 29 || overall(p) >= p.potentiel || p.blessure > 0) return;
  let prob = p.age <= 21 ? 0.09 : p.age <= 25 ? 0.06 : 0.03;
  if (focus === 'jeunes' && p.age <= 21) prob += 0.07;
  if (rng.chance(prob)) {
    const k = pickAttr(rng, p, focus);
    p.attrs[k] = clamp(p.attrs[k] + 1, 10, 99);
  }
}

/** Évolution d'intersaison : croissance des jeunes, déclin des anciens. */
export function seasonDevelopment(rng: Rng, p: Player, focus: Entrainement): number {
  const before = overall(p);
  const gap = Math.max(0, p.potentiel - before);
  let delta: number;
  if (p.age <= 21) delta = gap * (0.3 + rng.next() * 0.25) + (p.stats.matchs >= 12 ? 1.5 : 0);
  else if (p.age <= 24) delta = gap * (0.25 + rng.next() * 0.2) + (p.stats.matchs >= 15 ? 1 : 0);
  else if (p.age <= 28) delta = gap * 0.3 + rng.gauss(0, 1);
  else if (p.age <= 31) delta = rng.gauss(-1, 1.2);
  else delta = -rng.int(2, 5);
  if (focus === 'jeunes' && p.age <= 21) delta += 1.5;
  applyDelta(rng, p, delta, focus);
  return overall(p) - before;
}

export function retires(rng: Rng, p: Player): boolean {
  if (p.age < 33) return false;
  return rng.chance(clamp((p.age - 32) * 0.22, 0, 0.95));
}
