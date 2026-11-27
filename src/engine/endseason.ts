import { clamp } from '../core/rng';
import type { GameState, Player, Position } from '../core/types';
import { DIVISION_NAMES, PROMOTED } from '../data/clubs';
import { retires, seasonDevelopment } from './development';
import { book, prizeMoney } from './finance';
import { cupStageReached, cupWinner, CUP_ROUNDS, leagueFixtures } from './fixtures';
import { addNews, clubById, computeObjective, squadOf, userClub, withRng, youthTarget } from './game';
import { emptyStats, fairWage, fullName, generatePlayer, overall } from './players';
import { computeTable, rankOf, type TableRow } from './table';
import { autoLineup } from './tactics';
import { aiRefill } from './transfers';

export interface SeasonReview {
  saison: number;
  division: 1 | 2;
  rang: number;
  objectifAtteint: boolean;
  table1: TableRow[];
  table2: TableRow[];
  champion1: number;
  champion2: number;
  vainqueurCoupe: number | null;
  coupe: string;
  meilleursButeurs: { player: Player; buts: number }[];
  promus: number[];
  relegues: number[];
}

export function tableFor(state: GameState, division: 1 | 2): TableRow[] {
  const ids = state.clubs.filter((c) => c.division === division).map((c) => c.id);
  return computeTable(ids, state.fixtures.filter((f) => f.competition === (division === 1 ? 'ligue1' : 'ligue2')));
}

export function seasonReview(state: GameState): SeasonReview {
  const club = userClub(state);
  const table1 = tableFor(state, 1);
  const table2 = tableFor(state, 2);
  const table = club.division === 1 ? table1 : table2;
  const rang = rankOf(table, club.id);
  const final = state.fixtures.find((f) => f.competition === 'coupe' && f.round === CUP_ROUNDS.length);
  const meilleursButeurs = state.players
    .filter((p) => p.stats.buts > 0)
    .sort((a, b) => b.stats.buts - a.stats.buts)
    .slice(0, 5)
    .map((player) => ({ player, buts: player.stats.buts }));
  return {
    saison: state.saison,
    division: club.division,
    rang,
    objectifAtteint: rang <= state.objective.rangCible,
    table1,
    table2,
    champion1: table1[0]?.clubId ?? 0,
    champion2: table2[0]?.clubId ?? 0,
    vainqueurCoupe: final ? cupWinner(final) : null,
    coupe: cupStageReached(state, club.id),
    meilleursButeurs,
    relegues: table1.slice(-PROMOTED).map((r) => r.clubId),
    promus: table2.slice(0, PROMOTED).map((r) => r.clubId),
  };
}

/** Clôture la saison et prépare la suivante. Peut aboutir à un limogeage. */
export function endSeason(state: GameState): SeasonReview {
  const review = seasonReview(state);
  const club = userClub(state);
  state.history.push({
    saison: state.saison, division: club.division, rang: review.rang, coupe: review.coupe,
    champion1: review.champion1, champion2: review.champion2, vainqueurCoupe: review.vainqueurCoupe,
  });
  if (review.champion1 === club.id) state.trophees.push(`${DIVISION_NAMES[1]} ${state.saison}`);
  if (review.champion2 === club.id) state.trophees.push(`${DIVISION_NAMES[2]} ${state.saison}`);
  if (review.vainqueurCoupe === club.id) state.trophees.push(`Coupe des Lampions ${state.saison}`);

  for (const [div, table] of [[1, review.table1], [2, review.table2]] as const) {
    table.forEach((row, i) => {
      book(state, row.clubId, 'Prime de classement', prizeMoney(div, i + 1));
      const c = clubById(state, row.clubId);
      c.reputation = clamp(Math.round(c.reputation + (6.5 - (i + 1)) * 0.5 + (div === 1 ? 0.5 : -0.5)), 20, 99);
    });
  }

  // jugement du conseil
  const cible = state.objective.rangCible;
  state.confiance = clamp(
    review.objectifAtteint ? state.confiance + 15 + (cible - review.rang) * 3 : state.confiance - (review.rang - cible) * 9,
    0, 100,
  );
  if (state.confiance <= 0) {
    state.phase = 'limoge';
    addNews(state, 'Limogé', `Objectif manqué (${review.rang}e pour un objectif de ${cible}e place). Le conseil vous remercie.`, 'mauvais');
    return review;
  }

  // montées et descentes
  for (const id of review.relegues) {
    clubById(state, id).division = 2;
    clubById(state, id).reputation = clamp(clubById(state, id).reputation - 3, 20, 99);
  }
  for (const id of review.promus) {
    clubById(state, id).division = 1;
    clubById(state, id).reputation = clamp(clubById(state, id).reputation + 3, 20, 99);
  }
  if (review.promus.includes(club.id)) addNews(state, 'MONTÉE !', `${club.nom} jouera en ${DIVISION_NAMES[1]} la saison prochaine !`, 'bon');
  if (review.relegues.includes(club.id)) addNews(state, 'Relégation', `${club.nom} descend en ${DIVISION_NAMES[2]}.`, 'mauvais');

  playersOffseason(state);
  youthIntake(state);
  const renforts = aiRefill(state);
  if (renforts.length > 0) addNews(state, 'Renforts d\'urgence', `Effectif trop court : le conseil a fait signer ${renforts.join(', ')}.`, 'neutre');

  state.saison++;
  state.slot = 0;
  state.phase = 'preparation';
  state.offers = [];
  withRng(state, (rng) => {
    const fixtures = leagueFixtures(rng, state.clubs, state.calendar, state.nextId);
    state.nextId += fixtures.length;
    state.fixtures = fixtures;
  });
  for (const c of state.clubs) Object.assign(c.tactics, autoLineup(squadOf(state, c.id), c.tactics.formation));
  state.objective = computeObjective(state);
  addNews(state, `Saison ${state.saison}`, `Nouvel objectif du conseil : ${state.objective.libelle.toLowerCase()}. Le mercato d'été est ouvert.`, 'neutre');
  return review;
}

function playersOffseason(state: GameState): void {
  withRng(state, (rng) => {
    const gone: Player[] = [];
    for (const p of state.players) {
      const mine = p.clubId === state.clubId;
      p.age++;
      const delta = seasonDevelopment(rng, p, mine ? state.entrainement : 'equilibre');
      if (mine && Math.abs(delta) >= 3) {
        addNews(state, `${fullName(p)} ${delta > 0 ? 'explose' : 'décline'}`, `Sa note passe à ${overall(p)} (${delta > 0 ? '+' : ''}${delta}).`, delta > 0 ? 'bon' : 'mauvais');
      }
      if (retires(rng, p)) {
        if (mine) addNews(state, `${fullName(p)} prend sa retraite`, `À ${p.age} ans, il raccroche les crampons. Merci pour tout !`);
        gone.push(p);
        continue;
      }
      if (p.clubId !== null) {
        p.contrat--;
        if (p.contrat <= 0) {
          if (mine) {
            addNews(state, `${fullName(p)} part libre`, 'Son contrat est arrivé à terme.', 'mauvais');
            p.clubId = null;
          } else if (rng.chance(0.7) && overall(p) > 45) {
            p.contrat = rng.int(1, 3);
            p.salaire = fairWage(p);
          } else p.clubId = null;
        }
      }
      p.stats = emptyStats();
      p.forme = 100;
      p.suspension = 0;
      p.jaunesCumules = 0;
      p.blessure = Math.max(0, p.blessure - 4);
      p.aVendre = false;
      p.moral = clamp(Math.round((p.moral + 70) / 2), 0, 100);
    }
    const goneIds = new Set(gone.map((p) => p.id));
    state.players = state.players.filter((p) => !goneIds.has(p.id));
    // marché des libres : on garde les 60 meilleurs
    const free = state.players.filter((p) => p.clubId === null).sort((a, b) => overall(b) - overall(a));
    const drop = new Set(free.slice(60).map((p) => p.id));
    state.players = state.players.filter((p) => !drop.has(p.id));
  });
}

function youthIntake(state: GameState): void {
  withRng(state, (rng) => {
    for (const c of state.clubs) {
      const mine = c.id === state.clubId;
      const n = mine ? 3 : 2;
      const names: string[] = [];
      for (let i = 0; i < n; i++) {
        const pos: Position = rng.pick(['GB', 'DEF', 'DEF', 'MIL', 'MIL', 'ATT', 'ATT'] as const);
        const bonus = mine && state.entrainement === 'jeunes' ? 4 : 0;
        const p = generatePlayer(rng, { id: state.nextId++, position: pos, target: youthTarget(c.reputation) + rng.int(-4, 6) + bonus, age: rng.int(16, 18), clubId: c.id });
        p.potentiel = clamp(overall(p) + rng.int(12, 30) + bonus, overall(p), 94);
        p.contrat = 3;
        p.salaire = Math.max(400, Math.round(fairWage(p) * 0.6 / 50) * 50);
        const used = new Set(squadOf(state, c.id).map((x) => x.numero));
        let num = 30;
        while (used.has(num)) num++;
        p.numero = num;
        state.players.push(p);
        names.push(fullName(p));
      }
      if (mine) addNews(state, 'Centre de formation', `Trois jeunes intègrent le groupe pro : ${names.join(', ')}.`, 'bon');
      // les clubs IA restent sous 30 joueurs : on libère les plus faibles
      if (!mine) {
        const sq = squadOf(state, c.id).sort((a, b) => overall(a) - overall(b));
        while (sq.length > 28) {
          const p = sq.shift();
          if (p) p.clubId = null;
        }
      }
    }
  });
}
