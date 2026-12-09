/** Carte de verdict d'un match : les lignes arrivent en file, la suite en dernier. */
import type { Fixture, GameState } from '../../core/types';
import { CUP_NAME, DIVISION_NAMES } from '../../data/clubs';
import { CUP_ROUNDS } from '../../engine/fixtures';
import { clubById, playerById } from '../../engine/game';
import type { MatchSim } from '../../engine/match';
import { shortName } from '../../engine/players';
import { verdict, type BilanMatch, type Enjeu, type Issue, type Verdict } from '../../engine/praise';
import { h } from '../dom';

/** Un signe par issue : le verdict ne repose jamais sur la couleur seule. */
const SIGNE: Record<Issue, string> = { victoire: '★', nul: '=', defaite: '✘' };

function meilleurButeur(ids: number[], nom: (id: number) => string | null): BilanMatch['buteur'] {
  const buts = new Map<number, number>();
  for (const id of ids) buts.set(id, (buts.get(id) ?? 0) + 1);
  let best: { id: number; buts: number } | null = null;
  for (const [id, n] of buts) if (!best || n > best.buts) best = { id, buts: n };
  const name = best ? nom(best.id) : null;
  return best && name ? { nom: name, buts: best.buts } : undefined;
}

const enjeu = (g: GameState, f: Fixture): Enjeu => ({
  competition: f.competition === 'coupe' ? 'coupe' : 'ligue',
  tourSuivant: CUP_ROUNDS[f.round] ?? null,
  objectif: g.objective.libelle,
});

/** « Ligue Horizon · Journée 3 », « Coupe des Lampions · Finale ». */
export function afficheMatch(f: Fixture): string {
  if (f.competition === 'coupe') return `${CUP_NAME} · ${CUP_ROUNDS[f.round - 1] ?? ''}`;
  return `${DIVISION_NAMES[f.competition === 'ligue1' ? 1 : 2]} · Journée ${f.round}`;
}

const variation = (g: GameState, f: Fixture): number => g.seed + g.saison * 31 + f.slot;

/** Verdict d'un match joué en direct (avec les statistiques du match). */
export function verdictDuDirect(g: GameState, f: Fixture, sim: MatchSim): Verdict {
  const me: 0 | 1 = f.home === g.clubId ? 0 : 1;
  const nous = sim.sides[me];
  const eux = sim.sides[me === 0 ? 1 : 0];
  const total = nous.possession + eux.possession;
  const bilan: BilanMatch = {
    pour: nous.goals,
    contre: eux.goals,
    tab: sim.tab ? { pour: me === 0 ? sim.tab.h : sim.tab.a, contre: me === 0 ? sim.tab.a : sim.tab.h } : undefined,
    stats: { tirsPour: nous.shots, tirsContre: eux.shots, cadresPour: nous.onTarget, cadresContre: eux.onTarget, possession: total > 0 ? Math.round((nous.possession / total) * 100) : 50 },
    buteur: meilleurButeur(
      sim.events.filter((e) => e.type === 'but' && e.side === me && e.pid !== undefined).map((e) => e.pid as number),
      (id) => { const p = nous.input.squad.find((x) => x.id === id); return p ? shortName(p) : null; },
    ),
    adversaire: clubById(g, me === 0 ? f.away : f.home).nom,
    domicile: me === 0,
  };
  return verdict(bilan, enjeu(g, f), variation(g, f));
}

/** Verdict d'un match déjà enregistré (résultat rapide : score et buteurs seulement). */
export function verdictDuResultat(g: GameState, f: Fixture): Verdict | null {
  const r = f.result;
  if (!r || (f.home !== g.clubId && f.away !== g.clubId)) return null;
  const dom = f.home === g.clubId;
  const bilan: BilanMatch = {
    pour: dom ? r.hg : r.ag,
    contre: dom ? r.ag : r.hg,
    tab: r.tab ? { pour: dom ? r.tab.h : r.tab.a, contre: dom ? r.tab.a : r.tab.h } : undefined,
    buteur: meilleurButeur(r.buteurs.filter((b) => b.club === g.clubId).map((b) => b.pid), (id) => { const p = playerById(g, id); return p ? shortName(p) : null; }),
    adversaire: clubById(g, dom ? f.away : f.home).nom,
    domicile: dom,
  };
  return verdict(bilan, enjeu(g, f), variation(g, f));
}

/** Rang d'entrée d'un élément dans la file (300 ms par rang, voir grille.css). */
export function enFile<T extends HTMLElement>(el: T, rang: number): T {
  el.classList.add('file');
  el.style.setProperty('--i', String(rang));
  return el;
}

/** La carte. `affiche` rappelle la compétition ; `suite` (bouton pour continuer) entre en dernier, après la prochaine étape. */
export function carteVerdict(v: Verdict, affiche: string, suite?: HTMLElement, feuille?: HTMLElement): HTMLElement {
  let i = 0;
  const lignes: HTMLElement[] = [
    enFile(h('p', { class: 'verdict-card__issue' }, h('span', { class: 'verdict-card__signe', 'aria-hidden': 'true' }, SIGNE[v.issue]), affiche), i++),
    enFile(h('h2', { class: 'verdict-card__titre', 'data-testid': 'verdict-titre' }, v.titre), i++),
    enFile(h('p', { class: 'verdict-card__phrase', 'data-testid': 'verdict-phrase' }, v.phrase), i++),
  ];
  if (v.raison) lignes.push(enFile(h('p', { class: 'verdict-card__raison', 'data-testid': 'verdict-raison' }, v.raison), i++));
  if (feuille) for (const bloc of [...feuille.children] as HTMLElement[]) enFile(bloc, i++);
  if (feuille) lignes.push(feuille);
  lignes.push(enFile(h('p', { class: 'verdict-card__suite', 'data-testid': 'verdict-suite' }, h('span', { 'aria-hidden': 'true' }, '▸ '), v.suite), i++));
  if (suite) lignes.push(enFile(suite, i++));
  return h('section', { class: `verdict-card verdict-card--${v.issue}`, 'data-testid': 'verdict', 'data-issue': v.issue, 'aria-live': 'polite' }, ...lignes);
}
