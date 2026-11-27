import { clamp } from '../core/rng';
import type { Club, GameState } from '../core/types';
import { clubById, squadOf } from './game';

export const TICKET_PRICE: Record<1 | 2, number> = { 1: 14, 2: 8 };
export const TV_MONEY: Record<1 | 2, number> = { 1: 60_000, 2: 20_000 };

export const weeklyWages = (state: GameState, clubId: number): number =>
  squadOf(state, clubId).reduce((s, p) => s + p.salaire, 0);

export const sponsorWeekly = (club: Club): number => Math.round((club.reputation * club.reputation * 6) / 1000) * 1000;

export const upkeepWeekly = (club: Club): number => Math.round((club.capacite * 2) / 500) * 500;

export function attendance(home: Club, away: Club, cup: boolean): number {
  const rate = clamp(0.38 + home.supporters / 220 + away.reputation / 600 + (cup ? 0.1 : 0), 0.3, 1);
  return Math.round(home.capacite * rate);
}

export function gateIncome(home: Club, affluence: number, cup: boolean): number {
  const price = TICKET_PRICE[home.division] * (cup ? 1.2 : 1);
  return Math.round(affluence * price);
}

/** Prime de fin de saison selon le rang. */
export function prizeMoney(division: 1 | 2, rang: number): number {
  const base = division === 1 ? 3_000_000 : 800_000;
  return Math.round((base * (13 - rang)) / 12 / 10_000) * 10_000;
}

export const CUP_PRIZE = [40_000, 80_000, 150_000, 300_000, 600_000];

/** Écrit une ligne de compte (club humain : historisé ; IA : budget seul). */
export function book(state: GameState, clubId: number, libelle: string, montant: number): void {
  const club = clubById(state, clubId);
  club.budget += montant;
  if (clubId === state.clubId && montant !== 0) {
    state.finances.push({ slot: state.slot + state.saison * 100, libelle, montant });
    if (state.finances.length > 400) state.finances.splice(0, state.finances.length - 400);
  }
}

/** Revenus et charges hebdomadaires communs à tous les clubs. */
export function weeklyBooking(state: GameState): void {
  for (const c of state.clubs) {
    book(state, c.id, 'Salaires', -weeklyWages(state, c.id));
    book(state, c.id, 'Sponsors', sponsorWeekly(c));
    book(state, c.id, 'Droits TV', TV_MONEY[c.division]);
    book(state, c.id, 'Fonctionnement', -upkeepWeekly(c));
  }
}

export interface FinanceSummary {
  recettes: number;
  depenses: number;
  parPoste: { libelle: string; montant: number }[];
}

export function summarize(state: GameState, saisonOnly = true): FinanceSummary {
  const lines = saisonOnly
    ? state.finances.filter((l) => Math.floor(l.slot / 100) === state.saison)
    : state.finances;
  const map = new Map<string, number>();
  let recettes = 0;
  let depenses = 0;
  for (const l of lines) {
    map.set(l.libelle, (map.get(l.libelle) ?? 0) + l.montant);
    if (l.montant >= 0) recettes += l.montant;
    else depenses += l.montant;
  }
  const parPoste = [...map.entries()].map(([libelle, montant]) => ({ libelle, montant })).sort((a, b) => b.montant - a.montant);
  return { recettes, depenses, parPoste };
}

export function formatMoney(v: number): string {
  const sign = v < 0 ? '−' : '';
  const a = Math.abs(v);
  if (a >= 1_000_000) return `${sign}${(a / 1_000_000).toFixed(a >= 10_000_000 ? 1 : 2).replace('.', ',')} M€`;
  if (a >= 1_000) return `${sign}${Math.round(a / 1_000)} k€`;
  return `${sign}${Math.round(a)} €`;
}
