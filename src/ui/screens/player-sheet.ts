import type { GameState, Player } from '../../core/types';
import { ATTRIBUTE_KEYS } from '../../core/types';
import { formatMoney } from '../../engine/finance';
import { clubById, isWindowOpen } from '../../engine/game';
import { fullName, overall, playerValue } from '../../engine/players';
import { askingPrice, buyPlayer, evaluateBid, playerRefuses, releasePlayer, renewContract, renewDemand, wageDemand } from '../../engine/transfers';
import { crest } from '../components/crest';
import { closeSheet, openSheet, toast } from '../components/overlay';
import { bar, moodIcon, POS_LABEL, rating, stars, statusTags } from '../components/widgets';
import { h } from '../dom';
import { store } from '../store';

const ATTR_LABEL: Record<string, string> = { gardien: 'Gardien', defense: 'Défense', passe: 'Passe', technique: 'Technique', finition: 'Finition', physique: 'Physique' };

export function openPlayer(p: Player): void {
  const g = store.game as GameState;
  openSheet(fullName(p), (close) => playerBody(g, p, close));
}

function playerBody(g: GameState, p: Player, close: () => void): HTMLElement {
  const club = p.clubId !== null ? clubById(g, p.clubId) : null;
  const mine = p.clubId === g.clubId;
  const avg = p.stats.matchs > 0 ? (p.stats.notes / p.stats.matchs).toFixed(1) : '–';
  return h('div', { class: 'pcard', 'data-testid': 'fiche-joueur' },
    h('div', { class: 'pcard__head' },
      h('div', { class: 'pcard__shirt', style: club ? `--c1:${club.couleurs[0]};--c2:${club.couleurs[1]}` : '' }, h('span', null, p.numero > 0 ? String(p.numero) : '?')),
      h('div', { class: 'pcard__id' },
        h('p', { class: 'kicker' }, `${POS_LABEL[p.position]} · ${p.age} ans`),
        h('p', { class: 'pcard__club' }, club ? crest(club, 20) : null, club ? club.nom : 'Libre'),
        h('p', null, 'Potentiel ', stars(p)),
        h('div', { class: 'tags' }, ...statusTags(p)),
      ),
      rating(overall(p), true),
    ),
    h('div', { class: 'attrs' }, ...ATTRIBUTE_KEYS.map((k) => h('div', { class: 'attr' },
      h('span', null, ATTR_LABEL[k]), bar(p.attrs[k], 99), h('b', null, String(p.attrs[k]))))),
    h('dl', { class: 'kv kv--grid' },
      h('dt', null, 'Valeur'), h('dd', null, formatMoney(playerValue(p))),
      h('dt', null, 'Salaire'), h('dd', null, `${formatMoney(p.salaire)}/sem.`),
      h('dt', null, 'Contrat'), h('dd', null, p.clubId === null ? '–' : `${p.contrat} saison${p.contrat > 1 ? 's' : ''}`),
      h('dt', null, 'Forme'), h('dd', null, `${Math.round(p.forme)}%`),
      h('dt', null, 'Moral'), h('dd', null, `${moodIcon(p.moral)} ${Math.round(p.moral)}`),
      h('dt', null, 'Saison'), h('dd', null, `${p.stats.matchs} m · ${p.stats.buts} b · ${p.stats.passes} pd · note ${avg}`),
      h('dt', null, 'Carrière'), h('dd', null, `${p.carriere.matchs} matchs · ${p.carriere.buts} buts`),
    ),
    mine ? ownActions(g, p, close) : buyActions(g, p, close),
  );
}

function ownActions(g: GameState, p: Player, close: () => void): HTMLElement {
  const demand = renewDemand(p);
  const years = h('select', { class: 'input', 'data-testid': 'duree' }, ...[1, 2, 3, 4].map((y) => h('option', { value: String(y) }, `${y} an${y > 1 ? 's' : ''}`)));
  return h('div', { class: 'actions' },
    h('button', { class: 'btn btn--ghost', 'data-testid': 'vente', onclick: () => {
      store.commit(() => { p.aVendre = !p.aVendre; });
      toast(p.aVendre ? `${fullName(p)} est placé sur la liste des transferts.` : `${fullName(p)} est retiré de la liste.`);
      close();
    } }, p.aVendre ? 'Retirer de la vente' : 'Mettre en vente'),
    h('div', { class: 'renew' },
      h('p', { class: 'muted' }, `Prolongation : il demande ${formatMoney(demand)}/sem.`),
      h('div', { class: 'row' }, years, h('button', { class: 'btn btn--primary', 'data-testid': 'prolonger', onclick: () => {
        let msg = '';
        let ok = false;
        store.commit((s) => { const r = renewContract(s, p.id, Number(years.value)); msg = r.message; ok = r.ok; });
        toast(msg, ok ? 'bon' : 'mauvais');
        if (ok) close();
      } }, 'Prolonger')),
    ),
    h('button', { class: 'btn btn--danger', onclick: () => {
      let msg = '';
      let ok = false;
      store.commit((s) => { const r = releasePlayer(s, p.id); msg = r.message; ok = r.ok; });
      toast(msg, ok ? 'neutre' : 'mauvais');
      if (ok) close();
    } }, 'Libérer (indemnité)'),
  );
}

function buyActions(g: GameState, p: Player, close: () => void): HTMLElement {
  if (!isWindowOpen(g)) return h('p', { class: 'note' }, 'Mercato fermé. Il rouvre en préparation et des journées 12 à 15.');
  const refus = playerRefuses(g, p);
  if (refus) return h('p', { class: 'note tone-mauvais' }, refus);
  const wage = wageDemand(g, p);
  if (p.clubId === null) {
    return h('div', { class: 'actions' },
      h('p', null, `Joueur libre. Salaire demandé : ${formatMoney(wage)}/sem., prime de signature ${formatMoney(wage * 4)}.`),
      signButton(p, 0, close, 'Signer'),
    );
  }
  const ask = askingPrice(g, p);
  const slider = h('input', { type: 'range', class: 'range', min: String(Math.round(ask * 0.5)), max: String(Math.round(ask * 1.3)), step: '5000', value: String(ask), 'data-testid': 'montant' });
  const amountLabel = h('strong', { class: 'big-num' }, formatMoney(ask));
  const verdict = h('p', { class: 'muted' }, '');
  const update = (): void => {
    const v = Number(slider.value);
    amountLabel.textContent = formatMoney(v);
    const r = evaluateBid(g, p, v);
    verdict.textContent = r.statut === 'acceptee' ? 'Le club devrait accepter.' : r.statut === 'contre' ? 'Le club risque de discuter.' : 'Offre trop basse.';
  };
  slider.addEventListener('input', update);
  update();
  return h('div', { class: 'actions' },
    h('p', null, `Salaire demandé par le joueur : ${formatMoney(wage)}/sem.`),
    h('div', { class: 'bid' }, h('span', null, 'Offre'), amountLabel), slider, verdict,
    h('button', { class: 'btn btn--primary btn--xl', 'data-testid': 'faire-offre', onclick: () => {
      const v = Number(slider.value);
      const r = evaluateBid(g, p, v);
      if (r.statut === 'contre' && r.contre) {
        openSheet('Contre-proposition', h('div', null,
          h('p', null, `${clubById(g, p.clubId as number).nom} réclame ${formatMoney(r.contre)}.`),
          h('div', { class: 'row' }, signButton(p, r.contre, closeSheet, `Accepter ${formatMoney(r.contre)}`), h('button', { class: 'btn btn--ghost', onclick: closeSheet }, 'Renoncer')),
        ));
        return;
      }
      if (r.statut === 'refusee') { toast(r.raison, 'mauvais'); return; }
      doBuy(p, v, close);
    } }, 'Faire l\'offre'),
  );
}

function signButton(p: Player, amount: number, close: () => void, label: string): HTMLElement {
  return h('button', { class: 'btn btn--primary', 'data-testid': 'signer-joueur', onclick: () => doBuy(p, amount, close) }, label);
}

function doBuy(p: Player, amount: number, close: () => void): void {
  let msg = '';
  let ok = false;
  store.commit((s) => { const r = buyPlayer(s, p.id, amount); msg = r.message; ok = r.ok; });
  toast(msg, ok ? 'bon' : 'mauvais');
  if (ok) close();
}
