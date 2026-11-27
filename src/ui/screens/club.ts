import type { GameState } from '../../core/types';
import { DIVISION_NAMES } from '../../data/clubs';
import { ENTRAINEMENTS } from '../../engine/development';
import { formatMoney, sponsorWeekly, summarize, TICKET_PRICE, upkeepWeekly, weeklyWages } from '../../engine/finance';
import { clubById, userClub } from '../../engine/game';
import { serialize } from '../../save/save';
import { setSound } from '../audio';
import { openSheet, toast } from '../components/overlay';
import { hero, segmented } from '../components/widgets';
import { h } from '../dom';
import { store } from '../store';

export function clubScreen(): HTMLElement {
  const g = store.game as GameState;
  const club = userClub(g);
  const fin = summarize(g);
  return h('div', { class: 'screen' },
    hero('entrainement', club.nom, `${club.stade} · ${club.capacite.toLocaleString('fr-FR')} places`),
    h('section', { class: 'card' },
      h('h2', { class: 'card__title' }, 'Entraînement'),
      h('div', { class: 'train', 'data-testid': 'entrainement' }, ...ENTRAINEMENTS.map((e) => h('button', {
        class: `train__opt${g.entrainement === e.id ? ' is-on' : ''}`, 'data-value': e.id,
        onclick: () => store.commit((s) => { s.entrainement = e.id; }),
      }, h('strong', null, e.libelle), h('small', null, e.detail)))),
    ),
    h('section', { class: 'card', 'data-testid': 'finances' },
      h('h2', { class: 'card__title' }, 'Finances de la saison'),
      h('div', { class: 'fin-sum' },
        h('div', null, h('small', null, 'Recettes'), h('strong', { class: 'tone-bon' }, formatMoney(fin.recettes))),
        h('div', null, h('small', null, 'Dépenses'), h('strong', { class: 'tone-mauvais' }, formatMoney(fin.depenses))),
        h('div', null, h('small', null, 'Trésorerie'), h('strong', null, formatMoney(club.budget))),
      ),
      h('ul', { class: 'fin-lines' }, ...fin.parPoste.map((l) => h('li', null, h('span', null, l.libelle), h('b', { class: l.montant >= 0 ? 'tone-bon' : 'tone-mauvais' }, formatMoney(l.montant))))),
      h('dl', { class: 'kv kv--inline' },
        h('dt', null, 'Salaires'), h('dd', null, `${formatMoney(weeklyWages(g, club.id))}/sem.`),
        h('dt', null, 'Sponsors'), h('dd', null, `${formatMoney(sponsorWeekly(club))}/sem.`),
        h('dt', null, 'Fonctionnement'), h('dd', null, `${formatMoney(upkeepWeekly(club))}/sem.`),
        h('dt', null, 'Billet'), h('dd', null, `${TICKET_PRICE[club.division]} €`),
      ),
    ),
    h('section', { class: 'card' },
      h('h2', { class: 'card__title' }, 'Palmarès'),
      g.trophees.length ? h('ul', { class: 'trophies' }, ...g.trophees.map((t) => h('li', null, '🏆 ', t))) : h('p', { class: 'muted' }, 'Aucun trophée… pour l\'instant.'),
      g.history.length ? h('table', { class: 'table' },
        h('thead', null, h('tr', null, ...['Saison', 'Ligue', 'Rang', 'Coupe'].map((c) => h('th', null, c)))),
        h('tbody', null, ...g.history.map((e) => h('tr', null, h('td', null, String(e.saison)), h('td', null, DIVISION_NAMES[e.division]), h('td', null, `${e.rang}e`), h('td', null, e.coupe)))),
      ) : null,
      g.history.length ? h('p', { class: 'muted' }, `Derniers champions : ${g.history.slice(-3).map((e) => `${e.saison} ${clubById(g, e.champion1).court}`).join(' · ')}`) : null,
    ),
    h('section', { class: 'card' },
      h('h2', { class: 'card__title' }, 'Réglages'),
      h('p', { class: 'label' }, 'Son'),
      segmented([{ id: 'oui', libelle: 'Activé' }, { id: 'non', libelle: 'Coupé' }], store.settings.son ? 'oui' : 'non', (v) => { setSound(v === 'oui'); store.setSettings({ son: v === 'oui' }); }),
      h('p', { class: 'label' }, 'Vitesse des matchs'),
      segmented([{ id: '1', libelle: 'Posée' }, { id: '2', libelle: 'Normale' }, { id: '4', libelle: 'Rapide' }], String(store.settings.vitesse), (v) => store.setSettings({ vitesse: Number(v) as 1 | 2 | 4 })),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn btn--ghost', onclick: () => exportSave(g) }, 'Exporter la sauvegarde'),
        h('button', { class: 'btn btn--danger', onclick: () => confirmNew() }, 'Nouvelle carrière'),
      ),
      h('p', { class: 'muted small' }, 'La partie est sauvegardée automatiquement sur cet appareil après chaque action.'),
    ),
  );
}

function exportSave(g: GameState): void {
  const blob = new Blob([serialize(g)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `kevclub-saison${g.saison}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Sauvegarde exportée.');
}

function confirmNew(): void {
  openSheet('Nouvelle carrière ?', (close) => h('div', null,
    h('p', null, 'La partie en cours sera effacée de cet appareil (exporte-la d\'abord si tu veux la garder).'),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn--danger', onclick: () => { close(); store.saves.clear(); store.game = null; store.go('nouvelle'); } }, 'Effacer et recommencer'),
      h('button', { class: 'btn btn--ghost', onclick: close }, 'Annuler'),
    ),
  ));
}
