import { Rng } from '../core/rng';
import type { Club, GameState, NewsItem, Objective, Player } from '../core/types';
import { CLUB_DEFS, CLUBS_PER_DIVISION } from '../data/clubs';
import { buildCalendar, leagueFixtures } from './fixtures';
import { generatePlayer, generateSquad, overall, targetForReputation } from './players';
import { autoLineup } from './tactics';

export const SAVE_VERSION = 3;

export function createClubs(): Club[] {
  return CLUB_DEFS.map((d, i) => ({
    ...d,
    division: i < CLUBS_PER_DIVISION ? 1 : 2,
    budget: startingBudget(d.reputation),
    supporters: 50 + Math.round(d.reputation / 4),
    tactics: { formation: '4-4-2', mentalite: 'equilibree', pressing: 'moyen', titulaires: [], remplacants: [] },
  }));
}

export const startingBudget = (rep: number): number => Math.round((250_000 + Math.pow(rep, 2.4) * 120) / 50_000) * 50_000;

export function newGame(seed: number, clubId: number, manager: string): GameState {
  const rng = new Rng(seed);
  const clubs = createClubs();
  const players: Player[] = [];
  let nextId = 1;
  for (const c of clubs) {
    const squad = generateSquad(rng, c.id, c.reputation, nextId);
    nextId += squad.length;
    players.push(...squad);
  }
  // quelques joueurs libres sur le marché
  for (let i = 0; i < 30; i++) {
    const pos = rng.pick(['GB', 'DEF', 'DEF', 'MIL', 'MIL', 'ATT'] as const);
    const p = generatePlayer(rng, { id: nextId++, position: pos, target: rng.int(42, 66), clubId: null });
    p.contrat = 0;
    players.push(p);
  }
  for (const c of clubs) {
    c.tactics.formation = rng.pick(['4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2'] as const);
    Object.assign(c.tactics, autoLineup(players.filter((p) => p.clubId === c.id), c.tactics.formation));
  }
  const calendar = buildCalendar();
  const fixtures = leagueFixtures(rng, clubs, calendar, nextId);
  nextId += fixtures.length;
  const state: GameState = {
    version: SAVE_VERSION,
    seed,
    rngState: rng.state,
    manager: manager.trim() || 'Coach',
    clubId,
    saison: 1,
    slot: 0,
    phase: 'preparation',
    clubs,
    players,
    fixtures,
    calendar,
    objective: { type: 'milieu', libelle: '', rangCible: 8 },
    confiance: 60,
    news: [],
    offers: [],
    entrainement: 'equilibre',
    finances: [],
    history: [],
    nextId,
    trophees: [],
  };
  state.objective = computeObjective(state);
  const club = userClub(state);
  addNews(state, `Bienvenue à ${club.ville} !`, `Le conseil d'administration de ${club.nom} vous confie le banc. Objectif de la saison : ${state.objective.libelle.toLowerCase()}. Le mercato d'été est ouvert pendant la préparation.`, 'bon');
  return state;
}

/** Exécute une fonction avec le RNG de la partie puis enregistre son nouvel état. */
export function withRng<T>(state: GameState, fn: (rng: Rng) => T): T {
  const rng = new Rng(state.rngState);
  const out = fn(rng);
  state.rngState = rng.state;
  return out;
}

export function clubById(state: GameState, id: number): Club {
  const c = state.clubs.find((x) => x.id === id);
  if (!c) throw new Error(`club ${id} introuvable`);
  return c;
}

export const userClub = (state: GameState): Club => clubById(state, state.clubId);
export const squadOf = (state: GameState, clubId: number): Player[] => state.players.filter((p) => p.clubId === clubId);
export const playerById = (state: GameState, id: number): Player | undefined => state.players.find((p) => p.id === id);

export function teamRating(state: GameState, clubId: number): number {
  const best = squadOf(state, clubId).map(overall).sort((a, b) => b - a).slice(0, 14);
  if (best.length === 0) return 0;
  return Math.round(best.reduce((a, b) => a + b, 0) / best.length);
}

/** Objectif fixé par le conseil selon le rang de force du club dans sa division. */
export function computeObjective(state: GameState): Objective {
  const club = userClub(state);
  const div = state.clubs.filter((c) => c.division === club.division);
  const ranked = div.map((c) => ({ id: c.id, r: teamRating(state, c.id) })).sort((a, b) => b.r - a.r);
  const pos = ranked.findIndex((x) => x.id === club.id) + 1;
  if (club.division === 2) {
    if (pos <= 3) return { type: 'montee', libelle: 'Monter en Ligue Étoile', rangCible: 2 };
    if (pos <= 8) return { type: 'milieu', libelle: 'Finir dans le top 6', rangCible: 6 };
    return { type: 'maintien', libelle: 'Assurer le maintien', rangCible: 10 };
  }
  if (pos <= 2) return { type: 'titre', libelle: 'Remporter le championnat', rangCible: 1 };
  if (pos <= 4) return { type: 'top3', libelle: 'Finir sur le podium', rangCible: 3 };
  if (pos <= 8) return { type: 'milieu', libelle: 'Finir dans la première moitié', rangCible: 6 };
  return { type: 'maintien', libelle: 'Assurer le maintien', rangCible: 10 };
}

export function addNews(state: GameState, titre: string, texte: string, ton: NewsItem['ton'] = 'neutre'): void {
  state.news.unshift({ id: state.nextId++, saison: state.saison, slot: state.slot, titre, texte, ton, lu: false });
  if (state.news.length > 60) state.news.length = 60;
}

export const isWindowOpen = (state: GameState): boolean =>
  state.phase === 'preparation' || (state.phase === 'saison' && state.slot >= 12 && state.slot <= 15);

export function ensureLineup(state: GameState, clubId: number): void {
  const club = clubById(state, clubId);
  const squad = squadOf(state, clubId);
  const ok = (id: number): boolean => {
    const p = squad.find((x) => x.id === id);
    return !!p && p.blessure <= 0 && p.suspension <= 0;
  };
  const valid = club.tactics.titulaires.length === 11 && club.tactics.titulaires.every(ok);
  if (!valid || clubId !== state.clubId) {
    if (clubId === state.clubId && club.tactics.titulaires.length === 11) {
      // pour le joueur humain : on ne remplace que les absents
      repairLineup(state, clubId);
      return;
    }
    Object.assign(club.tactics, autoLineup(squad, club.tactics.formation));
  } else {
    club.tactics.remplacants = club.tactics.remplacants.filter(ok).filter((id) => !club.tactics.titulaires.includes(id));
  }
}

function repairLineup(state: GameState, clubId: number): void {
  const club = clubById(state, clubId);
  const squad = squadOf(state, clubId);
  const auto = autoLineup(squad, club.tactics.formation);
  const avail = (id: number): boolean => {
    const p = squad.find((x) => x.id === id);
    return !!p && p.blessure <= 0 && p.suspension <= 0;
  };
  const used = new Set(club.tactics.titulaires.filter(avail));
  club.tactics.titulaires = club.tactics.titulaires.map((id, i) => {
    if (avail(id)) return id;
    const candidate = [auto.titulaires[i], ...auto.titulaires, ...auto.remplacants].find(
      (c): c is number => c !== undefined && !used.has(c) && avail(c),
    );
    if (candidate === undefined) return id;
    used.add(candidate);
    return candidate;
  });
  club.tactics.remplacants = [...club.tactics.remplacants, ...auto.remplacants]
    .filter((id, i, arr) => arr.indexOf(id) === i && avail(id) && !used.has(id))
    .slice(0, 7);
}

export const youthTarget = (rep: number): number => Math.round(targetForReputation(rep) - 14);
