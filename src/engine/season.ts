import { Rng, clamp } from '../core/rng';
import type { CalendarSlot, Fixture, GameState, Player } from '../core/types';
import { weeklyTraining } from './development';
import { CUP_PRIZE, attendance, book, gateIncome, weeklyBooking } from './finance';
import { CUP_ROUNDS, cupWinner, drawCupRound } from './fixtures';
import { addNews, clubById, ensureLineup, squadOf, teamRating, userClub, withRng } from './game';
import { MatchSim, type SideInput } from './match';
import { fullName } from './players';
import { aiRefill, marketTick } from './transfers';

export const currentSlot = (state: GameState): CalendarSlot | undefined => state.calendar[state.slot];

export function slotFixtures(state: GameState, slot = state.slot): Fixture[] {
  return state.fixtures.filter((f) => f.slot === slot);
}

export function userFixture(state: GameState): Fixture | undefined {
  return slotFixtures(state).find((f) => f.home === state.clubId || f.away === state.clubId);
}

/** Prépare la journée : tirage de coupe éventuel et compositions valides. */
export function prepareSlot(state: GameState): Fixture[] {
  const slot = currentSlot(state);
  if (!slot) return [];
  if (slot.type === 'coupe') {
    const drawn = withRng(state, (rng) => drawCupRound(state, rng, slot.round));
    state.fixtures.push(...drawn);
  }
  for (const c of state.clubs) ensureLineup(state, c.id);
  return slotFixtures(state);
}

export function sideInput(state: GameState, clubId: number): SideInput {
  const club = clubById(state, clubId);
  return { clubId, nom: club.nom, tactics: structuredClone(club.tactics), squad: squadOf(state, clubId), controlled: clubId === state.clubId };
}

export function matchSeed(state: GameState, f: Fixture): number {
  return (state.seed ^ Math.imul(f.id + 1, 2654435761) ^ Math.imul(state.saison, 40503)) >>> 0;
}

export function createSim(state: GameState, f: Fixture): MatchSim {
  const final = f.competition === 'coupe' && f.round === CUP_ROUNDS.length;
  return new MatchSim(sideInput(state, f.home), sideInput(state, f.away), {
    seed: matchSeed(state, f),
    knockout: f.competition === 'coupe',
    neutral: final,
  });
}

function applyResult(state: GameState, f: Fixture, sim: MatchSim, rng: Rng): void {
  const home = clubById(state, f.home);
  const away = clubById(state, f.away);
  const cup = f.competition === 'coupe';
  const affluence = attendance(home, away, cup);
  const buteurs = sim.events.filter((e) => e.type === 'but' && e.pid !== undefined).map((e) => ({ pid: e.pid as number, minute: e.minute, club: e.side === 0 ? f.home : f.away }));
  f.result = { hg: sim.sides[0].goals, ag: sim.sides[1].goals, buteurs, affluence, ...(sim.tab ? { tab: sim.tab } : {}) };
  const final = cup && f.round === CUP_ROUNDS.length;
  const gate = gateIncome(home, affluence, cup);
  if (final) {
    book(state, f.home, 'Billetterie', Math.round(gate / 2));
    book(state, f.away, 'Billetterie', Math.round(gate / 2));
  } else book(state, f.home, 'Billetterie', gate);
  if (cup) {
    const w = cupWinner(f);
    if (w !== null) book(state, w, 'Primes de coupe', CUP_PRIZE[f.round - 1] ?? 0);
  }
  const byId = new Map(state.players.map((p) => [p.id, p]));
  sim.sides.forEach((s, i) => {
    const goalsFor = i === 0 ? f.result!.hg : f.result!.ag;
    const goalsAgainst = i === 0 ? f.result!.ag : f.result!.hg;
    const moodDelta = goalsFor > goalsAgainst ? 4 : goalsFor < goalsAgainst ? -4 : 0;
    const club = i === 0 ? home : away;
    club.supporters = clamp(club.supporters + moodDelta / 2, 10, 100);
    for (const pid of s.played) {
      const p = byId.get(pid);
      if (!p) continue;
      p.stats.matchs++;
      p.carriere.matchs++;
      p.stats.notes += s.rating.get(pid) ?? 6;
      p.forme = Math.round(clamp((s.energy.get(pid) ?? 1) * 100, 30, 100));
      p.moral = clamp(p.moral + moodDelta + 1, 0, 100);
    }
    for (const e of sim.events) {
      if ((e.side === 0 ? 0 : 1) !== i) continue;
      const p = e.pid !== undefined ? byId.get(e.pid) : undefined;
      if (!p) continue;
      if (e.type === 'but') {
        p.stats.buts++;
        p.carriere.buts++;
        const a = e.pid2 !== undefined ? byId.get(e.pid2) : undefined;
        if (a) a.stats.passes++;
      } else if (e.type === 'jaune') {
        p.stats.jaunes++;
        p.jaunesCumules++;
        if (p.jaunesCumules >= 4) {
          p.suspension = Math.max(p.suspension, 1);
          p.jaunesCumules = 0;
        }
      } else if (e.type === 'rouge') {
        p.stats.rouges++;
        p.suspension = Math.max(p.suspension, e.texte.startsWith('Deuxième') ? 1 : 3);
      } else if (e.type === 'blessure') {
        p.blessure = Math.max(p.blessure, rng.int(1, 5));
      }
    }
  });
}

export interface SlotReport {
  userResult?: { fixture: Fixture; points: number };
}

/** Joue toute la journée. Le match du joueur humain peut être fourni déjà joué en direct. */
export function playSlot(state: GameState, userSim?: MatchSim): SlotReport {
  if (state.phase !== 'saison') throw new Error('La saison n\'est pas lancée.');
  const fixtures = prepareSlot(state);
  const wasOut = new Set(state.players.filter((p) => p.blessure > 0 || p.suspension > 0).map((p) => p.id));
  const report: SlotReport = {};
  withRng(state, (rng) => {
    for (const f of fixtures) {
      if (f.result) continue;
      const isUser = f.home === state.clubId || f.away === state.clubId;
      const sim = isUser && userSim ? userSim : createSim(state, f);
      sim.runToEnd();
      applyResult(state, f, sim, rng);
      if (isUser) report.userResult = { fixture: f, points: pointsFor(f, state.clubId) };
    }
    for (const p of state.players) {
      if (wasOut.has(p.id)) {
        if (p.blessure > 0) p.blessure--;
        if (p.suspension > 0) p.suspension--;
      }
      const recup = 24 + (state.entrainement === 'physique' && p.clubId === state.clubId ? 8 : 0);
      p.forme = Math.min(100, p.forme + recup);
      if (p.clubId === state.clubId) weeklyTraining(rng, p, state.entrainement);
      else if (p.clubId !== null) weeklyTraining(rng, p, 'equilibre');
    }
  });
  weeklyBooking(state);
  if (report.userResult) boardReaction(state, report.userResult.fixture);
  marketTick(state);
  contractReminders(state);
  if (userClub(state).budget < 0) state.confiance = clamp(state.confiance - 2, 0, 100);
  state.slot++;
  if (state.slot >= state.calendar.length) state.phase = 'bilan';
  else if (state.confiance <= 0 && state.slot >= 8) {
    state.phase = 'limoge';
    addNews(state, 'Limogé', 'Le conseil d\'administration a perdu patience. Vous êtes démis de vos fonctions.', 'mauvais');
  }
  return report;
}

export function pointsFor(f: Fixture, clubId: number): number {
  if (!f.result) return 0;
  const mine = f.home === clubId ? f.result.hg : f.result.ag;
  const theirs = f.home === clubId ? f.result.ag : f.result.hg;
  if (f.competition === 'coupe') return cupWinner(f) === clubId ? 3 : 0;
  return mine > theirs ? 3 : mine === theirs ? 1 : 0;
}

function boardReaction(state: GameState, f: Fixture): void {
  const me = state.clubId;
  const opp = f.home === me ? f.away : f.home;
  const diff = teamRating(state, me) - teamRating(state, opp) + (f.home === me ? 2 : -2);
  const expected = clamp(1.35 + diff / 8, 0.3, 2.6);
  const pts = pointsFor(f, me);
  const delta = f.competition === 'coupe' ? (pts === 3 ? 2 : expected > 1.5 ? -4 : 0) : (pts - expected) * 2.5;
  state.confiance = clamp(Math.round(state.confiance + delta), 0, 100);
  const r = f.result;
  if (!r) return;
  const won = pts === 3;
  const oppName = clubById(state, opp).nom;
  const score = f.home === me ? `${r.hg}-${r.ag}` : `${r.ag}-${r.hg}`;
  const scorers = r.buteurs.filter((b) => b.club === me).map((b) => state.players.find((p) => p.id === b.pid)).filter((p): p is Player => !!p);
  const names = [...new Set(scorers.map(fullName))].join(', ');
  const titre = won ? `Victoire ${score} contre ${oppName}` : pts === 1 ? `Nul ${score} face à ${oppName}` : `Défaite ${score} contre ${oppName}`;
  addNews(state, titre, names ? `Buteurs : ${names}.` : 'Aucun but marqué pour nous.', won ? 'bon' : pts === 1 ? 'neutre' : 'mauvais');
}

export function startSeason(state: GameState): void {
  if (state.phase !== 'preparation') return;
  state.phase = 'saison';
  aiRefill(state);
  for (const c of state.clubs) ensureLineup(state, c.id);
  addNews(state, `Saison ${state.saison} : c'est parti !`, 'Le mercato d\'été est fermé. Il rouvrira autour de la mi-saison (journées 12 à 15).', 'neutre');
}

function contractReminders(state: GameState): void {
  if (state.slot !== 16) return;
  const ending = squadOf(state, state.clubId).filter((p) => p.contrat <= 1);
  if (ending.length === 0) return;
  addNews(state, 'Contrats en fin de course', `${ending.map(fullName).join(', ')} ${ending.length > 1 ? 'seront libres' : 'sera libre'} en fin de saison sans prolongation (fiche joueur).`, 'mauvais');
}
