/** Feuille de match sous le verdict : homme du match, buts, statistiques en barres aux couleurs des clubs. */
import type { Fixture, GameState, Player } from '../../core/types';
import { clubById } from '../../engine/game';
import { butsDuMatch, hommeDuMatch, part, raisonNote } from '../../engine/feuille';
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

  return h('div', { class: 'feuille', 'data-testid': 'feuille' }, ...blocs);
}
