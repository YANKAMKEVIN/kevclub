/** Feuille de match sous le verdict : homme du match, buts, statistiques en barres aux couleurs des clubs. */
import type { Fixture, GameState, Player } from '../../core/types';
import { clubById } from '../../engine/game';
import { butsDuMatch, hommeDuMatch, LIBELLE_PALIER, moyenneEquipe, notesEquipe, part, raisonNote, SYMBOLE } from '../../engine/feuille';
import type { MatchSim } from '../../engine/match';
import { shortName } from '../../engine/players';
import { h } from '../dom';
import { crest } from './crest';
import { POS_LABEL } from './widgets';

const joueur = (sim: MatchSim, side: 0 | 1, pid: number | undefined): Player | undefined =>
  pid === undefined ? undefined : sim.sides[side].input.squad.find((p) => p.id === pid);

function barre(libelle: string, dom: number, ext: number, texteDom: string, texteExt: string): HTMLElement {
  const p = part(dom, ext);
  return h('div', { class: 'feuille__stat' },
    h('b', null, texteDom),
    h('span', { class: 'feuille__barre', role: 'img', 'aria-label': `${libelle} : ${texteDom} contre ${texteExt}` },
      h('i', { class: 'feuille__dom', style: `width:${p}%` }),
      h('i', { class: 'feuille__ext', style: `width:${100 - p}%` })),
    h('b', null, texteExt),
    h('small', null, libelle));
}

/** Les notes de notre équipe : une pastille par joueur, palier lisible par symbole et couleur. */
function nosNotes(g: GameState, f: Fixture, sim: MatchSim): HTMLElement | null {
  const side: 0 | 1 = f.away === g.clubId ? 1 : 0;
  const notes = notesEquipe(sim.sides[side], sim.events, side);
  if (notes.length === 0) return null;
  const club = clubById(g, side === 0 ? f.home : f.away);
  // Deux joueurs du même nom : on ajoute l'initiale du prénom pour les distinguer.
  const noms = notes.map((n) => joueur(sim, side, n.pid)?.nom ?? '?');
  const nom = (p: Player | undefined, i: number): string => (!p ? '?' : noms.filter((x) => x === noms[i]).length > 1 ? shortName(p) : p.nom);
  return h('section', { class: 'feuille__notes', 'data-testid': 'nos-notes', style: `--c1:${club.couleurs[0]}` },
    h('header', null,
      h('span', null, 'Nos notes'),
      h('span', { class: 'feuille__moyenne', 'data-testid': 'moyenne' }, `Moyenne ${moyenneEquipe(notes).toFixed(1)}`)),
    h('ol', null, ...notes.map((n, i) => {
      const p = joueur(sim, side, n.pid);
      const faits = '⚽'.repeat(Math.min(3, n.buts)) + '👟'.repeat(Math.min(3, n.passes));
      return h('li', {
        class: `feuille__pastille est-${n.palier}${n.meilleur ? ' est-meilleur' : ''}`,
        style: `--i:${i}`,
        'data-palier': n.palier,
        'aria-label': `${p ? shortName(p) : 'Joueur'} : ${n.note.toFixed(1)}, ${LIBELLE_PALIER[n.palier]}${n.remplacant ? ', entré en jeu' : ''}`,
      },
        h('span', { class: 'feuille__poste', 'aria-hidden': 'true' }, p ? p.position : ''),
        h('span', { class: 'feuille__nom', 'aria-hidden': 'true' }, nom(p, i), n.remplacant ? h('small', null, ' ⇄') : '', faits ? h('small', null, ` ${faits}`) : ''),
        h('b', { 'aria-hidden': 'true' }, h('i', null, SYMBOLE[n.palier]), n.note.toFixed(1)));
    })));
}

export function feuilleDeMatch(g: GameState, f: Fixture, sim: MatchSim): HTMLElement {
  const dom = clubById(g, f.home);
  const ext = clubById(g, f.away);
  const [hs, as] = sim.sides;
  const blocs: HTMLElement[] = [];

  const homme = hommeDuMatch([hs, as], sim.events);
  const star = homme ? joueur(sim, homme.side, homme.pid) : undefined;
  if (homme && star) {
    const club = homme.side === 0 ? dom : ext;
    const nous = club.id === g.clubId;
    blocs.push(h('div', { class: `feuille__homme${nous ? ' est-nous' : ''}`, 'data-testid': 'homme-du-match', style: `--c1:${club.couleurs[0]};--c2:${club.couleurs[1]}` },
      h('span', { class: 'feuille__ruban' }, '★ Homme du match'),
      crest(club, 44),
      h('div', { class: 'feuille__qui' },
        h('strong', null, shortName(star)),
        h('small', null, `${POS_LABEL[star.position]} · ${club.court}`),
        h('em', null, raisonNote(star.id, sim.events))),
      h('span', { class: 'feuille__note', 'data-testid': 'note-homme' }, homme.note.toFixed(1))));
  }

  const buts = butsDuMatch(sim.events);
  if (buts.length > 0) {
    blocs.push(h('ol', { class: 'feuille__buts', 'data-testid': 'buts' },
      ...buts.map((b) => {
        const p = joueur(sim, b.side, b.pid);
        const passeur = joueur(sim, b.side, b.passeur);
        return h('li', { class: b.side === 0 ? 'est-dom' : 'est-ext' },
          h('span', { class: 'feuille__minute' }, `${b.minute}'`),
          h('span', { 'aria-hidden': 'true' }, '⚽'),
          h('span', null, p ? p.nom : 'But', passeur ? h('small', null, ` (${passeur.nom})`) : ''));
      })));
  }

  blocs.push(h('div', { class: 'feuille__stats', style: `--dom:${dom.couleurs[0]};--ext:${ext.couleurs[0]}` },
    barre('Possession', hs.possession, as.possession, `${part(hs.possession, as.possession)} %`, `${100 - part(hs.possession, as.possession)} %`),
    barre('Tirs', hs.shots, as.shots, String(hs.shots), String(as.shots)),
    barre('Cadrés', hs.onTarget, as.onTarget, String(hs.onTarget), String(as.onTarget))));

  const notes = nosNotes(g, f, sim);
  if (notes) blocs.push(notes);

  return h('div', { class: 'feuille', 'data-testid': 'feuille' }, ...blocs);
}
