import { describe, expect, it } from 'vitest';
import { MatchSim, MAX_SUBS } from '../src/engine/match';
import { createSim, prepareSlot, sideInput, slotFixtures, startSeason } from '../src/engine/season';
import { squadOf } from '../src/engine/game';
import { fresh } from './helpers';

function sample(n: number) {
  const s = fresh(5);
  startSeason(s);
  let goals = 0; let draws = 0; let homeWins = 0; let cards = 0;
  for (let i = 0; i < n; i++) {
    const sim = new MatchSim(sideInput(s, 1 + (i % 12)), sideInput(s, 1 + ((i + 5) % 12)), { seed: 1000 + i }).runToEnd();
    const [h, a] = sim.sides;
    goals += h.goals + a.goals;
    if (h.goals === a.goals) draws++;
    if (h.goals > a.goals) homeWins++;
    cards += sim.events.filter((e) => e.type === 'jaune').length;
  }
  return { avg: goals / n, draws: draws / n, homeWins: homeWins / n, cards: cards / n };
}

describe('moteur de match', () => {
  it('produit des scores réalistes en moyenne', () => {
    const r = sample(300);
    expect(r.avg).toBeGreaterThan(1.8);
    expect(r.avg).toBeLessThan(3.6);
    expect(r.draws).toBeGreaterThan(0.12);
    expect(r.draws).toBeLessThan(0.38);
    expect(r.cards).toBeGreaterThan(1.5);
    expect(r.cards).toBeLessThan(6);
  });
  it('est déterministe pour une graine donnée', () => {
    const s = fresh(9); startSeason(s);
    const a = new MatchSim(sideInput(s, 1), sideInput(s, 2), { seed: 77 }).runToEnd();
    const b = new MatchSim(sideInput(s, 1), sideInput(s, 2), { seed: 77 }).runToEnd();
    expect(a.events.map((e) => e.texte)).toEqual(b.events.map((e) => e.texte));
  });
  it('le plus fort gagne plus souvent', () => {
    const s = fresh(3); startSeason(s);
    let strong = 0; let weak = 0;
    for (let i = 0; i < 200; i++) {
      const sim = new MatchSim(sideInput(s, 1), sideInput(s, 24), { seed: i, neutral: true }).runToEnd();
      if (sim.sides[0].goals > sim.sides[1].goals) strong++;
      if (sim.sides[0].goals < sim.sides[1].goals) weak++;
    }
    expect(strong).toBeGreaterThan(weak * 2.5);
  });
  it('un match à élimination directe a toujours un vainqueur', () => {
    const s = fresh(4); startSeason(s);
    for (let i = 0; i < 60; i++) {
      const sim = new MatchSim(sideInput(s, 3), sideInput(s, 4), { seed: i, knockout: true }).runToEnd();
      const [h, a] = sim.sides;
      if (h.goals === a.goals) { expect(sim.tab).not.toBeNull(); expect(sim.tab!.h).not.toBe(sim.tab!.a); }
    }
  });
  it('les changements manuels sont limités et appliqués', () => {
    const s = fresh(6); startSeason(s);
    const sim = new MatchSim(sideInput(s, s.clubId), sideInput(s, 1), { seed: 3 });
    for (let i = 0; i < 30; i++) sim.step();
    const side = sim.sides[0];
    const out = side.lineup[5]!;
    const inn = side.bench[1]!;
    const left = side.subsLeft;
    expect(sim.substitute(0, out.id, inn.id)).toBe(true);
    expect(side.lineup[5]!.id).toBe(inn.id);
    expect(side.subsLeft).toBe(left - 1);
    expect(left).toBeLessThanOrEqual(MAX_SUBS);
    expect(sim.substitute(0, out.id, inn.id)).toBe(false);
  });
  it('changer de mentalité en cours de match modifie la force', () => {
    const s = fresh(6); startSeason(s);
    const sim = new MatchSim(sideInput(s, s.clubId), sideInput(s, 1), { seed: 3 });
    const before = sim.sides[0].strength.attaque;
    sim.setTactics(0, { mentalite: 'offensive' });
    expect(sim.sides[0].strength.attaque).toBeGreaterThan(before);
  });
  it('le match se termine entre 91 et 95 minutes avec un événement final', () => {
    const s = fresh(2); startSeason(s);
    const f = prepareSlot(s)[0]!;
    const sim = createSim(s, f).runToEnd();
    expect(sim.minute).toBeGreaterThanOrEqual(91);
    expect(sim.minute).toBeLessThanOrEqual(95);
    expect(sim.events.at(-1)!.type).toBe('fin');
    expect(slotFixtures(s).length).toBe(12);
  });
  it('les notes restent dans [3, 10]', () => {
    const s = fresh(12); startSeason(s);
    const sim = new MatchSim(sideInput(s, 5), sideInput(s, 6), { seed: 12 }).runToEnd();
    for (const side of sim.sides) for (const r of side.rating.values()) { expect(r).toBeGreaterThanOrEqual(3); expect(r).toBeLessThanOrEqual(10); }
    expect(squadOf(s, 5).length).toBeGreaterThan(20);
  });
});
import { autoLineup, FORMATION_IDS, FORMATIONS, swapPlayers, teamStrength, toggleBench } from '../src/engine/tactics';

describe('tactique', () => {
  it('autoLineup remplit 11 postes avec un gardien en premier et 7 remplaçants distincts', () => {
    const s = fresh(1);
    for (const f of FORMATION_IDS) {
      const l = autoLineup(squadOf(s, s.clubId), f);
      expect(l.titulaires.length).toBe(11);
      expect(FORMATIONS[f].length).toBe(11);
      const gk = squadOf(s, s.clubId).find((p) => p.id === l.titulaires[0])!;
      expect(gk.position).toBe('GB');
      expect(new Set([...l.titulaires, ...l.remplacants]).size).toBe(18);
    }
  });
  it('autoLineup écarte blessés et suspendus', () => {
    const s = fresh(1);
    const sq = squadOf(s, s.clubId);
    const best = autoLineup(sq, '4-4-2').titulaires;
    const hurt = sq.find((p) => p.id === best[3])!;
    hurt.blessure = 3;
    expect(autoLineup(sq, '4-4-2').titulaires).not.toContain(hurt.id);
  });
  it('swapPlayers échange titulaire/banc et titulaire/réserve', () => {
    const t = { titulaires: [1, 2, 3], remplacants: [4, 5] };
    swapPlayers(t, 2, 5);
    expect(t).toEqual({ titulaires: [1, 5, 3], remplacants: [4, 2] });
    swapPlayers(t, 1, 99);
    expect(t.titulaires[0]).toBe(99);
    toggleBench(t, 1);
    expect(t.remplacants).toContain(1);
    toggleBench(t, 1);
    expect(t.remplacants).not.toContain(1);
  });
  it('un joueur manquant affaiblit son équipe', () => {
    const s = fresh(1);
    const sq = squadOf(s, s.clubId);
    const l = autoLineup(sq, '4-3-3');
    const players = l.titulaires.map((id) => sq.find((p) => p.id === id)!);
    const t = { formation: '4-3-3' as const, mentalite: 'equilibree' as const, pressing: 'moyen' as const };
    const full = teamStrength(players, t);
    const ten = teamStrength(players.map((p, i) => (i === 10 ? null : p)), t);
    expect(ten.attaque).toBeLessThan(full.attaque);
  });
});
