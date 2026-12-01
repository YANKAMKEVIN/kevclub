import type { GameState } from '../../core/types';
import { CUP_NAME, DIVISION_NAMES, PROMOTED } from '../../data/clubs';
import { tableFor } from '../../engine/endseason';
import { CUP_ROUNDS, cupWinner } from '../../engine/fixtures';
import { clubById, userClub } from '../../engine/game';
import { fullName } from '../../engine/players';
import { crest } from '../components/crest';
import { empty, formPills, segmented } from '../components/widgets';
import { h } from '../dom';
import { store } from '../store';

type View = 'ligue1' | 'ligue2' | 'coupe' | 'calendrier' | 'buteurs';
let view: View | null = null;

export function competitionsScreen(): HTMLElement {
  const g = store.game as GameState;
  view ??= userClub(g).division === 1 ? 'ligue1' : 'ligue2';
  const body = view === 'ligue1' ? table(g, 1) : view === 'ligue2' ? table(g, 2) : view === 'coupe' ? cup(g) : view === 'calendrier' ? calendar(g) : scorers(g);
  return h('div', { class: 'screen' },
    h('div', { class: 'card card--tight sticky' },
      segmented<View>([
        { id: 'ligue1', libelle: 'Étoile' }, { id: 'ligue2', libelle: 'Horizon' }, { id: 'coupe', libelle: 'Coupe' },
        { id: 'calendrier', libelle: 'Calendrier' }, { id: 'buteurs', libelle: 'Buteurs' },
      ], view, (v) => { view = v; store.emit(); }, 'competitions-vue'),
    ),
    body,
  );
}

/** Un signe par zone du classement : la couleur du liseré ne porte pas l'information seule. */
const ZONE: Record<string, { signe: string; titre: string }> = {
  'zone-titre': { signe: '★', titre: 'Champion' },
  'zone-montee': { signe: '▲', titre: 'Montée' },
  'zone-relegation': { signe: '▼', titre: 'Relégation' },
};

function table(g: GameState, div: 1 | 2): HTMLElement {
  const rows = tableFor(g, div);
  return h('section', { class: 'card card--flush' },
    h('h2', { class: 'card__title pad' }, DIVISION_NAMES[div]),
    h('table', { class: 'table', 'data-testid': `classement-${div}` },
      h('thead', null, h('tr', null, ...['#', 'Club', 'J', 'Diff', 'Pts', 'Forme'].map((c) => h('th', null, c)))),
      h('tbody', null, ...rows.map((r, i) => {
        const c = clubById(g, r.clubId);
        const zone = div === 1 && i === 0 ? 'zone-titre' : div === 2 && i < PROMOTED ? 'zone-montee' : div === 1 && i >= rows.length - PROMOTED ? 'zone-relegation' : '';
        const signe = ZONE[zone];
        return h('tr', { class: `${zone}${c.id === g.clubId ? ' is-me' : ''}` },
          h('td', null, String(i + 1), signe ? h('span', { class: 'zone-signe', title: signe.titre }, signe.signe) : null),
          h('td', { class: 'table__club' }, crest(c, 20), h('span', null, c.nom)),
          h('td', null, String(r.j)),
          h('td', null, `${r.bp - r.bc > 0 ? '+' : ''}${r.bp - r.bc}`),
          h('td', null, h('strong', null, String(r.pts))),
          h('td', null, formPills(r.forme)),
        );
      })),
    ),
    h('p', { class: 'legend pad' }, div === 1 ? `★ Le 1er est champion, ▼ les ${PROMOTED} derniers descendent.` : `▲ Les ${PROMOTED} premiers montent en ${DIVISION_NAMES[1]}.`),
  );
}

function cup(g: GameState): HTMLElement {
  const rounds = CUP_ROUNDS.map((name, i) => ({ name, fixtures: g.fixtures.filter((f) => f.competition === 'coupe' && f.round === i + 1) }));
  if (rounds.every((r) => r.fixtures.length === 0)) return h('section', { class: 'card' }, h('h2', { class: 'card__title' }, CUP_NAME), empty('Le premier tour sera tiré au sort après la 3e journée.'));
  return h('section', { class: 'card' }, h('h2', { class: 'card__title' }, CUP_NAME),
    ...rounds.filter((r) => r.fixtures.length > 0).reverse().map((r) => h('div', { class: 'cup-round' },
      h('h3', { class: 'group-title' }, r.name),
      ...r.fixtures.map((f) => {
        const w = cupWinner(f);
        const team = (id: number): HTMLElement => {
          const c = clubById(g, id);
          return h('span', { class: `cup-team${w === id ? ' is-win' : ''}${id === g.clubId ? ' is-me' : ''}` }, crest(c, 18), c.nom);
        };
        return h('div', { class: 'cup-tie' }, team(f.home),
          h('span', { class: 'cup-score' }, f.result ? `${f.result.hg}-${f.result.ag}${f.result.tab ? ` (${f.result.tab.h}-${f.result.tab.a} tab)` : ''}` : 'à jouer'),
          team(f.away));
      }),
    )),
  );
}

function calendar(g: GameState): HTMLElement {
  const mine = g.fixtures.filter((f) => f.home === g.clubId || f.away === g.clubId).sort((a, b) => a.slot - b.slot);
  return h('section', { class: 'card card--flush' },
    h('h2', { class: 'card__title pad' }, 'Nos matchs'),
    h('ul', { class: 'fixtures' }, ...mine.map((f) => {
      const homeGame = f.home === g.clubId;
      const opp = clubById(g, homeGame ? f.away : f.home);
      let res = h('span', { class: 'fx__res' }, '–');
      if (f.result) {
        const a = homeGame ? f.result.hg : f.result.ag;
        const b = homeGame ? f.result.ag : f.result.hg;
        const w = f.competition === 'coupe' ? (cupWinner(f) === g.clubId ? 'V' : 'D') : a > b ? 'V' : a === b ? 'N' : 'D';
        res = h('span', { class: `fx__res fp--${w}` }, `${a}-${b}`);
      }
      return h('li', { class: `fx${f.slot === g.slot ? ' is-next' : ''}` },
        h('span', { class: 'fx__label' }, g.calendar[f.slot]?.label.replace('Coupe : ', '🏆 ') ?? ''),
        h('span', { class: 'fx__opp' }, homeGame ? 'vs ' : '@ ', crest(opp, 18), opp.nom),
        res,
      );
    })),
  );
}

function scorers(g: GameState): HTMLElement {
  const top = g.players.filter((p) => p.stats.buts > 0).sort((a, b) => b.stats.buts - a.stats.buts || b.stats.passes - a.stats.passes).slice(0, 20);
  if (top.length === 0) return h('section', { class: 'card' }, empty('Aucun but marqué pour l\'instant.'));
  return h('section', { class: 'card card--flush' },
    h('table', { class: 'table' },
      h('thead', null, h('tr', null, ...['#', 'Joueur', 'Club', 'Buts', 'Pd'].map((c) => h('th', null, c)))),
      h('tbody', null, ...top.map((p, i) => {
        const c = p.clubId !== null ? clubById(g, p.clubId) : null;
        return h('tr', { class: p.clubId === g.clubId ? 'is-me' : '' },
          h('td', null, String(i + 1)), h('td', null, fullName(p)), h('td', null, c ? crest(c, 18) : '–'),
          h('td', null, h('strong', null, String(p.stats.buts))), h('td', null, String(p.stats.passes)));
      })),
    ),
  );
}
