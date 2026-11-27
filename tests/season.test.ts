import { describe, expect, it } from 'vitest';
import { buildCalendar, CUP_ROUNDS, cupWinner, LEAGUE_ROUNDS, roundRobin } from '../src/engine/fixtures';
import { clubById, squadOf, userClub } from '../src/engine/game';
import { endSeason, seasonReview, tableFor } from '../src/engine/endseason';
import { playSlot, startSeason, userFixture, prepareSlot } from '../src/engine/season';
import { computeTable } from '../src/engine/table';
import { fresh, playSeason } from './helpers';

describe('calendrier', () => {
  it('round robin : chaque équipe affronte chaque autre une fois', () => {
    const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const rounds = roundRobin(ids);
    expect(rounds.length).toBe(11);
    const seen = new Set<string>();
    for (const r of rounds) {
      const inRound = new Set<number>();
      for (const [h, a] of r) { inRound.add(h); inRound.add(a); seen.add([h, a].sort((x, y) => x - y).join('-')); }
      expect(inRound.size).toBe(12);
    }
    expect(seen.size).toBe(66);
  });
  it('refuse un nombre impair', () => expect(() => roundRobin([1, 2, 3])).toThrow());
  it('calendrier : 22 journées + 5 tours de coupe', () => {
    const cal = buildCalendar();
    expect(cal.filter((s) => s.type === 'ligue').length).toBe(LEAGUE_ROUNDS);
    expect(cal.filter((s) => s.type === 'coupe').length).toBe(CUP_ROUNDS.length);
    cal.forEach((s, i) => expect(s.index).toBe(i));
  });
  it('chaque club joue 11 matchs à domicile et 11 à l\'extérieur', () => {
    const s = fresh();
    for (const c of s.clubs) {
      const f = s.fixtures.filter((x) => x.home === c.id || x.away === c.id);
      expect(f.length).toBe(22);
      expect(f.filter((x) => x.home === c.id).length).toBe(11);
    }
  });
});

describe('classement', () => {
  it('trie par points, différence puis buts marqués', () => {
    const t = computeTable([1, 2, 3], [
      { id: 1, slot: 0, competition: 'ligue1', round: 1, home: 1, away: 2, result: { hg: 2, ag: 0, buteurs: [], affluence: 0 } },
      { id: 2, slot: 1, competition: 'ligue1', round: 2, home: 3, away: 1, result: { hg: 1, ag: 1, buteurs: [], affluence: 0 } },
      { id: 3, slot: 2, competition: 'ligue1', round: 3, home: 2, away: 3, result: { hg: 3, ag: 3, buteurs: [], affluence: 0 } },
    ]);
    expect(t.map((r) => r.clubId)).toEqual([1, 3, 2]);
    expect(t[0]!.pts).toBe(4);
    expect(t[0]!.forme).toEqual(['V', 'N']);
  });
});

describe('saison complète', () => {
  it('se joue de bout en bout et aboutit au bilan', () => {
    const s = fresh(21);
    playSeason(s);
    expect(s.phase).toBe('bilan');
    expect(s.fixtures.filter((f) => f.competition !== 'coupe').every((f) => f.result)).toBe(true);
    const t1 = tableFor(s, 1);
    expect(t1.every((r) => r.j === 22)).toBe(true);
    const final = s.fixtures.filter((f) => f.competition === 'coupe' && f.round === 5);
    expect(final.length).toBe(1);
    expect(cupWinner(final[0]!)).not.toBeNull();
    const coupe = s.fixtures.filter((f) => f.competition === 'coupe');
    expect(coupe.length).toBe(8 + 8 + 4 + 2 + 1);
  });
  it('playSlot refuse de jouer hors saison', () => {
    const s = fresh(1);
    expect(() => playSlot(s)).toThrow();
  });
  it('la fin de saison applique montées et descentes et rajeunit les effectifs', () => {
    const s = fresh(22);
    s.confiance = 100;
    playSeason(s);
    const review = seasonReview(s);
    const ages = new Map(s.players.map((p) => [p.id, p.age]));
    endSeason(s);
    expect(s.saison).toBe(2);
    expect(s.phase === 'preparation' || s.phase === 'limoge').toBe(true);
    for (const id of review.promus) expect(clubById(s, id).division).toBe(1);
    for (const id of review.relegues) expect(clubById(s, id).division).toBe(2);
    expect(s.clubs.filter((c) => c.division === 1).length).toBe(12);
    const survivor = s.players.find((p) => ages.has(p.id))!;
    expect(survivor.age).toBe(ages.get(survivor.id)! + 1);
    expect(squadOf(s, s.clubId).some((p) => p.age <= 18)).toBe(true);
    expect(s.fixtures.every((f) => f.result === null)).toBe(true);
    expect(s.history.length).toBe(1);
  });
  it('plusieurs saisons de suite restent cohérentes (effectifs, finances)', () => {
    const s = fresh(31, 1);
    for (let i = 0; i < 3; i++) {
      s.confiance = 100;
      playSeason(s);
      s.confiance = 100;
      endSeason(s);
    }
    expect(s.saison).toBe(4);
    for (const c of s.clubs) {
      const n = squadOf(s, c.id).length;
      expect(n).toBeGreaterThanOrEqual(16);
      expect(n).toBeLessThanOrEqual(34);
      expect(Number.isFinite(c.budget)).toBe(true);
    }
    const budgets = s.clubs.map((c) => c.budget);
    expect(Math.max(...budgets)).toBeLessThan(200_000_000);
  });
  it('le club humain joue chaque journée de championnat', () => {
    const s = fresh(8);
    startSeason(s);
    for (let i = 0; i < 4; i++) {
      prepareSlot(s);
      const slot = s.calendar[s.slot]!;
      if (slot.type === 'ligue') expect(userFixture(s)).toBeDefined();
      playSlot(s);
    }
    expect(userClub(s).division).toBe(2);
  });
  it('les blessés et suspendus finissent par revenir', () => {
    const s = fresh(17);
    startSeason(s);
    const p = squadOf(s, s.clubId)[0]!;
    p.blessure = 2;
    playSlot(s); playSlot(s);
    expect(p.blessure).toBe(0);
  });
});
