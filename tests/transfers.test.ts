import { describe, expect, it } from 'vitest';
import { clubById, isWindowOpen, playerById, squadOf, userClub } from '../src/engine/game';
import { overall } from '../src/engine/players';
import { playSlot, startSeason } from '../src/engine/season';
import { acceptOffer, askingPrice, buyPlayer, evaluateBid, MAX_SQUAD, marketTick, playerRefuses, refuseOffer, releasePlayer, renewContract, renewDemand, wageDemand } from '../src/engine/transfers';
import { fresh } from './helpers';

const target = (s: ReturnType<typeof fresh>) =>
  s.players.find((p) => p.clubId !== null && p.clubId !== s.clubId && playerRefuses(s, p) === null && askingPrice(s, p) < userClub(s).budget / 2)!;

describe('mercato', () => {
  it('ouvert en préparation, fermé en début de saison, rouvert en hiver', () => {
    const s = fresh();
    expect(isWindowOpen(s)).toBe(true);
    startSeason(s);
    expect(isWindowOpen(s)).toBe(false);
    s.slot = 13;
    expect(isWindowOpen(s)).toBe(true);
  });
  it('accepte, contre-propose ou refuse selon le montant', () => {
    const s = fresh();
    const p = target(s);
    const ask = askingPrice(s, p);
    expect(evaluateBid(s, p, ask).statut).toBe('acceptee');
    expect(evaluateBid(s, p, Math.round(ask * 0.8)).statut).toBe('contre');
    expect(evaluateBid(s, p, Math.round(ask * 0.3)).statut).toBe('refusee');
  });
  it('un achat déplace le joueur, débite et crédite les budgets', () => {
    const s = fresh();
    const p = target(s);
    const from = p.clubId!;
    const ask = askingPrice(s, p);
    const b0 = userClub(s).budget;
    const f0 = clubById(s, from).budget;
    const r = buyPlayer(s, p.id, ask);
    expect(r.ok).toBe(true);
    expect(p.clubId).toBe(s.clubId);
    expect(userClub(s).budget).toBe(b0 - ask);
    expect(clubById(s, from).budget).toBe(f0 + ask);
    expect(p.salaire).toBeGreaterThan(0);
    expect(squadOf(s, s.clubId).filter((x) => x.numero === p.numero).length).toBe(1);
  });
  it('refuse l\'achat mercato fermé, budget insuffisant ou effectif plein', () => {
    const s = fresh();
    const p = target(s);
    startSeason(s);
    expect(buyPlayer(s, p.id, askingPrice(s, p)).ok).toBe(false);
    const s2 = fresh();
    const p2 = target(s2);
    userClub(s2).budget = 0;
    expect(buyPlayer(s2, p2.id, askingPrice(s2, p2)).message).toMatch(/Budget/);
    const s3 = fresh();
    const pool = s3.players.filter((x) => x.clubId !== s3.clubId).slice(0, MAX_SQUAD);
    for (const x of pool) { if (squadOf(s3, s3.clubId).length >= MAX_SQUAD) break; x.clubId = s3.clubId; }
    expect(buyPlayer(s3, target(s3).id, 1e9).message).toMatch(/complet/);
  });
  it('les stars refusent un club bien moins prestigieux', () => {
    const s = fresh(42, 24);
    const star = s.players.find((p) => p.clubId === 1)!;
    expect(playerRefuses(s, star)).not.toBeNull();
  });
  it('un joueur libre signe sans indemnité de transfert', () => {
    const s = fresh();
    const free = s.players.find((p) => p.clubId === null)!;
    const b0 = userClub(s).budget;
    const prime = wageDemand(s, free) * 4;
    expect(buyPlayer(s, free.id, 0).ok).toBe(true);
    expect(userClub(s).budget).toBe(b0 - prime);
  });
  it('les offres reçues peuvent être acceptées ou refusées', () => {
    const s = fresh(5);
    for (const p of squadOf(s, s.clubId)) p.aVendre = true;
    for (let i = 0; i < 15 && s.offers.length < 2; i++) marketTick(s);
    expect(s.offers.length).toBeGreaterThanOrEqual(2);
    const [o1, o2] = s.offers;
    const p = playerById(s, o1!.playerId)!;
    const b0 = userClub(s).budget;
    expect(acceptOffer(s, o1!.id).ok).toBe(true);
    expect(p.clubId).toBe(o1!.fromClub);
    expect(userClub(s).budget).toBe(b0 + o1!.montant);
    refuseOffer(s, o2!.id);
    expect(s.offers.find((o) => o.id === o2!.id)?.statut).toBe('refusee');
  });
  it('prolongation et libération', () => {
    const s = fresh();
    const [a, b] = squadOf(s, s.clubId).filter((p) => p.age < 33);
    const demand = renewDemand(a!);
    expect(renewContract(s, a!.id, 3).ok).toBe(true);
    expect(a!.contrat).toBe(3);
    expect(a!.salaire).toBe(demand);
    const b0 = userClub(s).budget;
    expect(releasePlayer(s, b!.id).ok).toBe(true);
    expect(b!.clubId).toBeNull();
    expect(userClub(s).budget).toBeLessThan(b0);
  });
  it('le marché IA reste actif en hiver sans casser les effectifs', () => {
    const s = fresh(77);
    startSeason(s);
    while (s.slot < 16) playSlot(s);
    for (const c of s.clubs) expect(squadOf(s, c.id).length).toBeGreaterThanOrEqual(16);
    expect(s.players.every((p) => overall(p) > 0)).toBe(true);
  });
});
