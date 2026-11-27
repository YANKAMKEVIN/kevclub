import type { GameState, Player, Position } from '../../core/types';
import { POSITIONS } from '../../core/types';
import { formatMoney, weeklyWages } from '../../engine/finance';
import { squadOf } from '../../engine/game';
import { overall, playerValue } from '../../engine/players';
import { hero, playerLine, POS_LABEL, segmented } from '../components/widgets';
import { h } from '../dom';
import { store } from '../store';
import { openPlayer } from './player-sheet';

type Sort = 'poste' | 'note' | 'age' | 'valeur';
let sort: Sort = 'poste';

export function squadScreen(): HTMLElement {
  const g = store.game as GameState;
  const squad = squadOf(g, g.clubId);
  const list = h('div', { class: 'plist', 'data-testid': 'effectif' });
  const render = (): void => {
    list.replaceChildren();
    if (sort === 'poste') {
      for (const pos of POSITIONS) {
        const group = squad.filter((p) => p.position === pos).sort((a, b) => overall(b) - overall(a));
        list.append(h('h3', { class: 'group-title' }, `${POS_LABEL[pos]}s`, h('small', null, String(group.length))), ...group.map(line));
      }
    } else {
      const key: Record<Exclude<Sort, 'poste'>, (p: Player) => number> = { note: (p) => -overall(p), age: (p) => p.age, valeur: (p) => -playerValue(p) };
      list.append(...[...squad].sort((a, b) => key[sort as Exclude<Sort, 'poste'>](a) - key[sort as Exclude<Sort, 'poste'>](b)).map(line));
    }
  };
  const line = (p: Player): HTMLElement => playerLine(p, () => openPlayer(p), sort === 'valeur' ? formatMoney(playerValue(p)) : undefined);
  render();
  const counts = (pos: Position): number => squad.filter((p) => p.position === pos).length;
  const avail = squad.filter((p) => p.blessure <= 0 && p.suspension <= 0).length;
  return h('div', { class: 'screen' },
    hero('vestiaire', 'Effectif', `${squad.length} joueurs · ${avail} disponibles · ${formatMoney(weeklyWages(g, g.clubId))}/sem. de salaires`),
    h('div', { class: 'card card--tight' },
      h('div', { class: 'chips' }, ...POSITIONS.map((pos) => h('span', { class: `chip pos--${pos}` }, `${pos} ${counts(pos)}`))),
      segmented<Sort>([{ id: 'poste', libelle: 'Poste' }, { id: 'note', libelle: 'Note' }, { id: 'age', libelle: 'Âge' }, { id: 'valeur', libelle: 'Valeur' }], sort, (v) => { sort = v; store.emit(); }),
    ),
    list,
  );
}
