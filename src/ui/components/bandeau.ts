/**
 * Bandeau défilant de l'écran titre, comme le fil des résultats en haut d'un journal sportif :
 * les affiches de la première journée de chaque ligue défilent lentement, en boucle.
 * Décoratif (aria-hidden) : tout ce qu'il dit se retrouve ailleurs dans le jeu.
 * Mouvement réduit : il s'arrête (voir journal.css).
 */
import type { ClubDef } from '../../core/types';
import { CLUB_DEFS, CLUBS_PER_DIVISION, DIVISION_NAMES } from '../../data/clubs';
import { h } from '../dom';

/** Les affiches d'une ligue : les clubs pris deux par deux, dans l'ordre du tableau. */
export function affichesDuBandeau(defs: readonly ClubDef[] = CLUB_DEFS, parLigue = CLUBS_PER_DIVISION): string[] {
  const out: string[] = [];
  for (const div of [1, 2] as const) {
    const ligue = defs.slice((div - 1) * parLigue, div * parLigue);
    out.push(DIVISION_NAMES[div]);
    for (let i = 0; i + 1 < ligue.length; i += 2) out.push(`${ligue[i]!.court} – ${ligue[i + 1]!.court}`);
  }
  return out;
}

function piste(affiches: string[]): HTMLElement {
  return h('span', { class: 'bandeau__piste' },
    ...affiches.map((a) => h('span', { class: DIVISION_NAMES[1] === a || DIVISION_NAMES[2] === a ? 'bandeau__ligue' : 'bandeau__affiche' }, a)));
}

export function bandeau(): HTMLElement {
  const affiches = affichesDuBandeau();
  // Deux copies côte à côte : la piste glisse de la moitié de sa longueur, la boucle ne se voit pas.
  return h('div', { class: 'bandeau', 'aria-hidden': 'true', 'data-testid': 'bandeau' },
    h('span', { class: 'bandeau__titre' }, 'À l\'affiche'),
    h('span', { class: 'bandeau__fenetre' }, h('span', { class: 'bandeau__defile' }, piste(affiches), piste(affiches))),
  );
}
