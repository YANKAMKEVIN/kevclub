import type { GameState } from '../../core/types';
import { CUP_NAME, DIVISION_NAMES } from '../../data/clubs';
import { endSeason, seasonReview, tableFor } from '../../engine/endseason';
import { formatMoney } from '../../engine/finance';
import { clubById, teamRating, userClub } from '../../engine/game';
import { fullName } from '../../engine/players';
import { currentSlot, playSlot, prepareSlot, startSeason, userFixture } from '../../engine/season';
import { rankOf } from '../../engine/table';
import { crest } from '../components/crest';
import { openSheet } from '../components/overlay';
import { afficheMatch, carteVerdict, verdictDuResultat } from '../components/verdict';
import { bar, formPills, hero } from '../components/widgets';
import { h } from '../dom';
import { store } from '../store';

export function officeScreen(): HTMLElement {
  const g = store.game as GameState;
  const club = userClub(g);
  const body: HTMLElement[] = [];
  if (g.phase === 'limoge') body.push(sackedCard(g));
  else if (g.phase === 'bilan') body.push(reviewCard(g));
  else if (g.phase === 'preparation') body.push(preseasonCard(g));
  else body.push(nextMatchCard(g));
  body.push(boardCard(g), newsCard(g));
  const sub = g.phase === 'saison' ? `${DIVISION_NAMES[club.division]} · ${rankOf(tableFor(g, club.division), club.id)}e` : DIVISION_NAMES[club.division];
  return h('div', { class: 'screen' }, hero('bureau', `Coach ${g.manager}`, sub), ...body);
}

function preseasonCard(g: GameState): HTMLElement {
  return h('section', { class: 'card card--paper' },
    h('p', { class: 'kicker' }, `Saison ${g.saison} · préparation`),
    h('h2', { class: 'card__title' }, g.objective.libelle),
    h('p', null, 'Le mercato d\'été est ouvert : renforce l\'effectif, règle ta tactique, choisis le programme d\'entraînement. Quand tout est prêt, lance la saison.'),
    h('button', { class: 'btn btn--primary btn--xl', 'data-testid': 'lancer-saison', 'data-guide': 'lancer-saison', onclick: () => store.commit((s) => startSeason(s)) }, 'Lancer la saison ▸'),
  );
}

function nextMatchCard(g: GameState): HTMLElement {
  prepareSlot(g);
  const f = userFixture(g);
  const slot = currentSlot(g);
  if (!f) {
    return h('section', { class: 'card card--paper' },
      h('p', { class: 'kicker' }, slot?.label ?? ''),
      h('h2', { class: 'card__title' }, 'Pas de match pour nous'),
      h('p', null, slot?.type === 'coupe' ? 'Nous ne sommes plus en lice en coupe. Les autres clubs jouent cette journée.' : 'Journée de repos.'),
      h('button', { class: 'btn btn--primary', 'data-testid': 'avancer', onclick: () => quickPlay() }, 'Avancer ▸'),
    );
  }
  const home = clubById(g, f.home);
  const away = clubById(g, f.away);
  const opp = f.home === g.clubId ? away : home;
  const oppRow = opp.division === userClub(g).division ? tableFor(g, opp.division).find((r) => r.clubId === opp.id) : undefined;
  const mine = teamRating(g, g.clubId);
  const theirs = teamRating(g, opp.id);
  return h('section', { class: 'card card--match', 'data-testid': 'prochain-match' },
    h('p', { class: 'kicker' }, afficheMatch(f)),
    h('div', { class: 'versus' },
      h('div', { class: 'versus__team' }, crest(home, 64), h('strong', null, home.nom)),
      h('div', { class: 'versus__mid' }, h('span', { class: 'versus__vs' }, 'VS'), h('small', null, home.stade)),
      h('div', { class: 'versus__team' }, crest(away, 64), h('strong', null, away.nom)),
    ),
    h('div', { class: 'compare' },
      h('span', null, `Nous ${mine}`), h('div', { class: 'compare__bar' }, h('i', { style: `width:${(mine / (mine + theirs)) * 100}%` })), h('span', null, `${theirs} Eux`),
    ),
    oppRow ? h('p', { class: 'muted center' }, `Forme de ${opp.court} : `, formPills(oppRow.forme)) : null,
    h('div', { class: 'row' },
      h('button', { class: 'btn btn--primary btn--grow', 'data-testid': 'jouer-direct', 'data-guide': 'jouer-direct', onclick: () => { store.terminerGuide(); store.go('match'); } }, 'Coup d\'envoi ▸', h('small', null, 'Match en direct')),
      h('button', { class: 'btn btn--ghost', 'data-testid': 'resultat-rapide', onclick: () => quickPlay() }, 'Résultat'),
    ),
  );
}

/** Simule la journée et affiche les résultats. */
export function quickPlay(): void {
  const g = store.game;
  if (!g) return;
  const slot = g.slot;
  store.terminerGuide();
  store.commit((s) => { playSlot(s); });
  showDayResults(g, slot);
}

export function showDayResults(g: GameState, slot: number): void {
  const fixtures = g.fixtures.filter((f) => f.slot === slot && f.result);
  const label = g.calendar[slot]?.label ?? '';
  const mineFirst = [...fixtures].sort((a, b) => Number(b.home === g.clubId || b.away === g.clubId) - Number(a.home === g.clubId || a.away === g.clubId));
  const mien = fixtures.find((f) => f.home === g.clubId || f.away === g.clubId);
  const v = mien ? verdictDuResultat(g, mien) : null;
  openSheet(`Résultats · ${label}`, h('div', { class: 'results', 'data-testid': 'resultats-journee' },
    v && mien ? carteVerdict(v, afficheMatch(mien)) : null,
    ...mineFirst.map((f) => {
      const home = clubById(g, f.home);
      const away = clubById(g, f.away);
      const r = f.result!;
      const mine = f.home === g.clubId || f.away === g.clubId;
      return h('div', { class: `result${mine ? ' result--mine' : ''}` },
        h('span', { class: 'result__team' }, home.nom, crest(home, 22)),
        h('span', { class: 'result__score' }, `${r.hg} - ${r.ag}`, r.tab ? h('small', null, `tab ${r.tab.h}-${r.tab.a}`) : null),
        h('span', { class: 'result__team result__team--away' }, crest(away, 22), away.nom),
      );
    }),
  ));
}

function boardCard(g: GameState): HTMLElement {
  const club = userClub(g);
  const tone = g.confiance >= 60 ? 'bon' : g.confiance >= 30 ? 'moyen' : 'mauvais';
  const mood = g.confiance >= 75 ? 'Le président vous adore.' : g.confiance >= 50 ? 'Le conseil est serein.' : g.confiance >= 25 ? 'Le conseil s\'impatiente.' : 'Votre poste est menacé !';
  return h('section', { class: 'card' },
    h('div', { class: 'card__row' },
      h('div', null, h('p', { class: 'kicker' }, 'Conseil d\'administration'), h('h3', null, g.objective.libelle)),
      h('strong', { class: `big-num tone-${tone}`, 'data-testid': 'confiance' }, `${g.confiance}%`),
    ),
    bar(g.confiance, 100, tone),
    h('p', { class: 'muted' }, mood),
    h('dl', { class: 'kv kv--inline' },
      h('dt', null, 'Trésorerie'), h('dd', null, formatMoney(club.budget)),
      h('dt', null, 'Ferveur'), h('dd', null, `${Math.round(club.supporters)}/100`),
      h('dt', null, 'Trophées'), h('dd', null, String(g.trophees.length)),
    ),
  );
}

function newsCard(g: GameState): HTMLElement {
  const items = g.news.slice(0, 8);
  return h('section', { class: 'card' },
    h('h3', { class: 'card__title' }, 'Dernières nouvelles'),
    h('ul', { class: 'news' }, ...items.map((n) => h('li', { class: `news__item news--${n.ton}` }, h('strong', null, n.titre), h('p', null, n.texte)))),
  );
}

function reviewCard(g: GameState): HTMLElement {
  const r = seasonReview(g);
  const club = userClub(g);
  const champion = (id: number): string => clubById(g, id).nom;
  return h('section', { class: 'card card--paper', 'data-testid': 'bilan' },
    hero('trophee', `Bilan saison ${g.saison}`, `${club.nom} termine ${r.rang}e de ${DIVISION_NAMES[club.division]}`),
    h('p', { class: `verdict ${r.objectifAtteint ? 'tone-bon' : 'tone-mauvais'}` }, r.objectifAtteint ? `Objectif atteint : ${g.objective.libelle.toLowerCase()} ✔` : `Objectif manqué : ${g.objective.libelle.toLowerCase()} ✘`),
    h('dl', { class: 'kv' },
      h('dt', null, `Champion ${DIVISION_NAMES[1]}`), h('dd', null, champion(r.champion1)),
      h('dt', null, `Champion ${DIVISION_NAMES[2]}`), h('dd', null, champion(r.champion2)),
      h('dt', null, CUP_NAME), h('dd', null, r.vainqueurCoupe ? champion(r.vainqueurCoupe) : '–'),
      h('dt', null, 'Notre parcours en coupe'), h('dd', null, r.coupe),
      h('dt', null, 'Promus'), h('dd', null, r.promus.map(champion).join(', ')),
      h('dt', null, 'Relégués'), h('dd', null, r.relegues.map(champion).join(', ')),
    ),
    h('h4', null, 'Meilleurs buteurs'),
    h('ol', { class: 'scorers' }, ...r.meilleursButeurs.map((b) => h('li', null, `${fullName(b.player)} (${b.player.clubId ? clubById(g, b.player.clubId).court : 'libre'}) – ${b.buts} buts`))),
    h('button', { class: 'btn btn--primary btn--xl', 'data-testid': 'saison-suivante', onclick: () => store.commit((s) => { endSeason(s); }) }, 'Passer à la saison suivante ▸'),
  );
}

function sackedCard(g: GameState): HTMLElement {
  const club = userClub(g);
  return h('section', { class: 'card card--paper', 'data-testid': 'limoge' },
    hero('conseil', 'Remercié', `${club.nom} se sépare de vous`),
    h('p', null, `Après ${g.saison} saison${g.saison > 1 ? 's' : ''} et ${g.trophees.length} trophée${g.trophees.length > 1 ? 's' : ''}, le conseil a décidé de changer d'entraîneur. Un autre club vous attend peut-être…`),
    h('button', { class: 'btn btn--primary btn--xl', onclick: () => { store.saves.clear(); store.game = null; store.go('nouvelle'); } }, 'Nouvelle carrière'),
  );
}
