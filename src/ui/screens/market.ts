import type { GameState, Player, Position } from '../../core/types';
import { POSITIONS } from '../../core/types';
import { formatMoney } from '../../engine/finance';
import { clubById, isWindowOpen, playerById } from '../../engine/game';
import { fullName, overall } from '../../engine/players';
import { acceptOffer, askingPrice, playerRefuses, refuseOffer } from '../../engine/transfers';
import { crest } from '../components/crest';
import { toast } from '../components/overlay';
import { empty, hero, playerLine, segmented } from '../components/widgets';
import { h } from '../dom';
import { store } from '../store';
import { openPlayer } from './player-sheet';

type View = 'recherche' | 'libres' | 'offres';
let view: View = 'recherche';
let posFilter: Position | 'tous' = 'tous';
let maxAge = 40;
let affordable = false;
let reachable = true;
let query = '';
let limit = 30;

export function marketScreen(): HTMLElement {
  const g = store.game as GameState;
  const open = isWindowOpen(g);
  const pending = g.offers.filter((o) => o.statut === 'attente');
  const content = view === 'offres' ? offersView(g) : searchView(g, view === 'libres');
  return h('div', { class: 'screen' },
    hero('mercato', 'Mercato', open ? 'Fenêtre ouverte : à toi de jouer.' : 'Fenêtre fermée (rouvre en préparation et des journées 12 à 15).'),
    h('div', { class: 'card card--tight' },
      segmented<View>([
        { id: 'recherche', libelle: 'Recherche' },
        { id: 'libres', libelle: 'Libres' },
        { id: 'offres', libelle: `Offres reçues${pending.length ? ` (${pending.length})` : ''}` },
      ], view, (v) => { view = v; limit = 30; store.emit(); }, 'mercato-vue'),
    ),
    content,
  );
}

function searchView(g: GameState, freeOnly: boolean): HTMLElement {
  const budget = clubById(g, g.clubId).budget;
  const results = h('div', { class: 'plist', 'data-testid': 'resultats-mercato' });
  const run = (): void => {
    const q = query.trim().toLowerCase();
    const pool = g.players.filter((p) => {
      if (p.clubId === g.clubId) return false;
      if (freeOnly ? p.clubId !== null : p.clubId === null) return false;
      if (posFilter !== 'tous' && p.position !== posFilter) return false;
      if (p.age > maxAge) return false;
      if (affordable && !freeOnly && askingPrice(g, p) > budget) return false;
      if (q && !fullName(p).toLowerCase().includes(q)) return false;
      if (reachable && playerRefuses(g, p) !== null) return false;
      return true;
    }).sort((a, b) => overall(b) - overall(a));
    const nodes: HTMLElement[] = pool.slice(0, limit).map((p) => playerLine(p, () => openPlayer(p), priceTag(g, p)));
    if (pool.length === 0) nodes.push(empty('Aucun joueur ne correspond.'));
    if (pool.length > limit) nodes.push(h('button', { class: 'btn btn--ghost btn--block', onclick: () => { limit += 30; run(); } }, `Voir plus (${pool.length - limit})`));
    results.replaceChildren(...nodes);
  };
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Nom du joueur', value: query });
  search.addEventListener('input', () => { query = search.value; limit = 30; run(); });
  const age = h('select', { class: 'input', onchange: (e: Event) => { maxAge = Number((e.target as HTMLSelectElement).value); run(); } },
    ...[[40, 'Tous âges'], [21, '≤ 21 ans'], [25, '≤ 25 ans'], [29, '≤ 29 ans']].map(([v, l]) => h('option', { value: String(v), selected: v === maxAge }, String(l))));
  const afford = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: affordable, onchange: (e: Event) => { affordable = (e.target as HTMLInputElement).checked; run(); } }), 'Dans mon budget');
  const reach = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: reachable, onchange: (e: Event) => { reachable = (e.target as HTMLInputElement).checked; run(); } }), 'Intéressés par nous');
  run();
  return h('div', null,
    h('div', { class: 'card card--tight filters' },
      search,
      h('div', { class: 'chips' }, ...(['tous', ...POSITIONS] as const).map((pos) => h('button', {
        class: `chip${posFilter === pos ? ' is-on' : ''}`, 'data-pos': pos, onclick: () => { posFilter = pos; store.emit(); },
      }, pos === 'tous' ? 'Tous' : pos))),
      h('div', { class: 'row wrap' }, age, freeOnly ? null : afford, freeOnly ? null : reach),
    ),
    results,
  );
}

function priceTag(g: GameState, p: Player): HTMLElement {
  if (p.clubId === null) return h('span', { class: 'price' }, 'Libre');
  const club = clubById(g, p.clubId);
  return h('span', { class: 'price' }, crest(club, 16), formatMoney(askingPrice(g, p)));
}

function offersView(g: GameState): HTMLElement {
  const offers = g.offers.filter((o) => o.statut === 'attente');
  if (offers.length === 0) return h('div', { class: 'card' }, empty('Aucune offre en attente. Mets des joueurs en vente pour attirer les acheteurs.'));
  return h('div', { class: 'offers', 'data-testid': 'offres' }, ...offers.map((o) => {
    const p = playerById(g, o.playerId);
    if (!p) return null;
    const buyer = clubById(g, o.fromClub);
    return h('article', { class: 'card offer' },
      h('div', { class: 'card__row' }, crest(buyer, 36), h('div', null, h('strong', null, buyer.nom), h('p', { class: 'muted' }, `veut ${fullName(p)} (${overall(p)})`)), h('strong', { class: 'big-num' }, formatMoney(o.montant))),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn--primary btn--grow', 'data-testid': 'accepter-offre', onclick: () => {
          let msg = '';
          let ok = false;
          store.commit((s) => { const r = acceptOffer(s, o.id); msg = r.message; ok = r.ok; });
          toast(msg, ok ? 'bon' : 'mauvais');
        } }, 'Accepter'),
        h('button', { class: 'btn btn--ghost', onclick: () => store.commit((s) => refuseOffer(s, o.id)) }, 'Refuser'),
        h('button', { class: 'btn btn--link', onclick: () => openPlayer(p) }, 'Fiche'),
      ),
    );
  }));
}
