import type { FormationId, GameState, Player } from '../../core/types';
import { squadOf, userClub } from '../../engine/game';
import { overall, shortName } from '../../engine/players';
import { autoLineup, FORMATION_IDS, FORMATIONS, MENTALITES, PRESSINGS, slotRating, swapPlayers, teamStrength, toggleBench } from '../../engine/tactics';
import { toast } from '../components/overlay';
import { bar, posTag, rating, ratingClass, segmented } from '../components/widgets';
import { h } from '../dom';
import { store } from '../store';

let selected: number | null = null;

export function tacticsScreen(): HTMLElement {
  const g = store.game as GameState;
  const club = userClub(g);
  const t = club.tactics;
  const squad = squadOf(g, g.clubId);
  const byId = new Map(squad.map((p) => [p.id, p]));
  const slots = FORMATIONS[t.formation];
  const lineup = t.titulaires.map((id) => byId.get(id) ?? null);
  const strength = teamStrength(lineup, t);

  const pick = (id: number): void => {
    if (selected === null) selected = id;
    else if (selected === id) selected = null;
    else {
      const a = selected;
      selected = null;
      store.commit(() => swapPlayers(t, a, id));
      return;
    }
    store.emit();
  };

  const pitch = h('div', { class: 'pitch', 'data-testid': 'terrain' },
    h('div', { class: 'pitch__lines' }),
    ...slots.map((slot, i) => {
      const p = lineup[i];
      const r = p ? Math.round(slotRating(p, slot.pos)) : 0;
      const off = p && p.position !== slot.pos;
      return h('button', {
        class: `token${selected === p?.id ? ' is-sel' : ''}${off ? ' is-off' : ''}${p && (p.blessure > 0 || p.suspension > 0) ? ' is-out' : ''}`,
        style: `left:${slot.y * 100}%;bottom:${slot.x * 100 + 3}%`,
        'data-slot': String(i),
        onclick: () => p && pick(p.id),
      },
      h('span', { class: `token__shirt ${ratingClass(r)}`, style: `--c1:${club.couleurs[0]};--c2:${club.couleurs[1]}` }, p ? String(p.numero) : '?'),
      h('span', { class: 'token__name' }, p ? shortName(p) : slot.pos),
      h('span', { class: 'token__pos', title: off ? 'Hors de son poste' : undefined }, `${off ? '≠ ' : ''}${slot.pos} ${r || ''}`),
      );
    }),
  );

  const benchRow = (p: Player, zone: 'banc' | 'reserve'): HTMLElement => h('button', {
    class: `bline${selected === p.id ? ' is-sel' : ''}`, 'data-player': String(p.id), onclick: () => pick(p.id),
  },
  posTag(p.position),
  h('span', { class: 'bline__name' }, shortName(p), p.blessure > 0 ? ' ✚' : '', p.suspension > 0 ? ' ■' : ''),
  bar(p.forme),
  rating(overall(p)),
  h('span', { class: 'bline__toggle', role: 'button', 'aria-label': zone === 'banc' ? 'Retirer du banc' : 'Mettre sur le banc',
    onclick: (e: MouseEvent) => { e.stopPropagation(); selected = null; store.commit(() => toggleBench(t, p.id)); } }, zone === 'banc' ? '−' : '+'),
  );

  const bench = t.remplacants.map((id) => byId.get(id)).filter((p): p is Player => !!p);
  const reserve = squad.filter((p) => !t.titulaires.includes(p.id) && !t.remplacants.includes(p.id)).sort((a, b) => overall(b) - overall(a));

  return h('div', { class: 'screen' },
    h('section', { class: 'card card--tight' },
      h('div', { class: 'card__row' },
        h('h2', { class: 'card__title' }, 'Tactique'),
        h('button', { class: 'btn btn--small', 'data-testid': 'compo-auto', onclick: () => { selected = null; store.commit(() => Object.assign(t, autoLineup(squad, t.formation))); toast('Meilleur onze aligné.'); } }, 'Compo auto'),
      ),
      h('label', { class: 'field field--inline' }, h('span', null, 'Système'),
        h('select', { class: 'input', 'data-testid': 'formation', onchange: (e: Event) => {
          const f = (e.target as HTMLSelectElement).value as FormationId;
          store.commit(() => { t.formation = f; });
        } }, ...FORMATION_IDS.map((f) => h('option', { value: f, selected: f === t.formation }, f))),
      ),
      h('p', { class: 'label' }, 'Mentalité'),
      segmented(MENTALITES, t.mentalite, (v) => store.commit(() => { t.mentalite = v; }), 'mentalite'),
      h('p', { class: 'label' }, 'Pressing'),
      segmented(PRESSINGS, t.pressing, (v) => store.commit(() => { t.pressing = v; }), 'pressing'),
    ),
    h('p', { class: 'hint' }, selected !== null ? 'Touche un second joueur pour échanger.' : 'Touche deux joueurs (terrain, banc ou réserve) pour les échanger.'),
    pitch,
    h('section', { class: 'card card--tight strength' },
      ...([['Attaque', strength.attaque], ['Milieu', strength.milieu], ['Défense', strength.defense], ['Gardien', strength.gardien]] as const)
        .map(([l, v]) => h('div', { class: 'strength__row' }, h('span', null, l), bar(v, 95), h('b', null, String(Math.round(v))))),
    ),
    h('section', { class: 'card card--tight' }, h('h3', { class: 'group-title' }, 'Banc', h('small', null, `${bench.length}/7`)), ...bench.map((p) => benchRow(p, 'banc'))),
    h('section', { class: 'card card--tight' }, h('h3', { class: 'group-title' }, 'Réserve', h('small', null, String(reserve.length))), ...reserve.map((p) => benchRow(p, 'reserve'))),
  );
}
