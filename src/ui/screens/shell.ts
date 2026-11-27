import { formatMoney } from '../../engine/finance';
import { userClub } from '../../engine/game';
import { currentSlot } from '../../engine/season';
import { crest } from '../components/crest';
import { h } from '../dom';
import { store, type Tab } from '../store';
import { officeScreen } from './office';
import { squadScreen } from './squad';
import { tacticsScreen } from './tactics';
import { marketScreen } from './market';
import { competitionsScreen } from './competitions';
import { clubScreen } from './club';

const TABS: { id: Tab; libelle: string; icon: string }[] = [
  { id: 'bureau', libelle: 'Bureau', icon: '⌂' },
  { id: 'effectif', libelle: 'Effectif', icon: '☰' },
  { id: 'tactique', libelle: 'Tactique', icon: '◫' },
  { id: 'mercato', libelle: 'Mercato', icon: '⇄' },
  { id: 'competitions', libelle: 'Ligues', icon: '♛' },
  { id: 'club', libelle: 'Club', icon: '⚙' },
];

const RENDER: Record<Tab, () => HTMLElement> = {
  bureau: officeScreen,
  effectif: squadScreen,
  tactique: tacticsScreen,
  mercato: marketScreen,
  competitions: competitionsScreen,
  club: clubScreen,
};

export function shell(): HTMLElement {
  const g = store.game;
  if (!g) return h('div');
  const club = userClub(g);
  const slot = currentSlot(g);
  const when = g.phase === 'preparation' ? 'Préparation' : g.phase === 'bilan' ? 'Bilan' : g.phase === 'limoge' ? 'Fin de contrat' : slot?.label ?? '';
  const unread = g.offers.filter((o) => o.statut === 'attente').length;
  return h('div', { class: 'app' },
    h('header', { class: 'topbar' },
      crest(club, 34),
      h('div', { class: 'topbar__club' }, h('strong', null, club.nom), h('small', null, `Saison ${g.saison} · ${when}`)),
      h('div', { class: 'topbar__money', 'data-testid': 'budget' }, formatMoney(club.budget)),
    ),
    h('main', { class: 'content', id: 'content' }, RENDER[store.tab]()),
    h('nav', { class: 'tabbar', 'aria-label': 'Navigation' },
      ...TABS.map((t) => h('button', {
        class: `tabbar__btn${store.tab === t.id ? ' is-on' : ''}`, 'data-tab': t.id, 'aria-current': store.tab === t.id ? 'page' : undefined,
        onclick: () => { store.tab = t.id; store.emit(); window.scrollTo(0, 0); },
      }, h('span', { class: 'tabbar__icon' }, t.icon), h('span', null, t.libelle), t.id === 'mercato' && unread > 0 ? h('i', { class: 'badge' }, String(unread)) : null)),
    ),
  );
}
