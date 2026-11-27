import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { POSITIONS } from '../src/core/types';
import { fairWage, generatePlayer, generateSquad, makeAttributes, overallFor, playerValue, roundMoney, SQUAD_TEMPLATE, targetForReputation } from '../src/engine/players';

describe('joueurs', () => {
  it('makeAttributes vise la note demandée pour chaque poste', () => {
    const rng = new Rng(11);
    for (const pos of POSITIONS) for (const t of [40, 60, 80]) {
      for (let i = 0; i < 20; i++) expect(Math.abs(overallFor(pos, makeAttributes(rng, pos, t)) - t)).toBeLessThanOrEqual(4);
    }
  });
  it('un gardien a un attribut gardien élevé, un joueur de champ non', () => {
    const rng = new Rng(2);
    const gb = generatePlayer(rng, { id: 1, position: 'GB', target: 70, clubId: 1 });
    const att = generatePlayer(rng, { id: 2, position: 'ATT', target: 70, clubId: 1 });
    expect(gb.attrs.gardien).toBeGreaterThan(60);
    expect(att.attrs.gardien).toBeLessThan(41);
  });
  it('le potentiel est toujours >= note actuelle', () => {
    const rng = new Rng(4);
    for (let i = 0; i < 200; i++) {
      const p = generatePlayer(rng, { id: i, position: 'MIL', target: rng.int(35, 85), clubId: 1 });
      expect(p.potentiel).toBeGreaterThanOrEqual(overallFor(p.position, p.attrs));
    }
  });
  it('la valeur croît avec la note et baisse avec l\'âge', () => {
    const rng = new Rng(8);
    const p = generatePlayer(rng, { id: 1, position: 'ATT', target: 70, age: 26, clubId: 1 });
    const better = { ...p, attrs: { ...p.attrs, finition: p.attrs.finition + 10 } };
    expect(playerValue(better)).toBeGreaterThan(playerValue(p));
    expect(playerValue({ ...p, age: 34 })).toBeLessThan(playerValue(p));
  });
  it('salaire plancher', () => {
    const p = generatePlayer(new Rng(1), { id: 1, position: 'DEF', target: 30, clubId: 1 });
    expect(fairWage(p)).toBeGreaterThanOrEqual(400);
  });
  it('roundMoney arrondit proprement', () => {
    expect(roundMoney(1_234_567)).toBe(1_250_000);
    expect(roundMoney(123_456)).toBe(125_000);
    expect(roundMoney(12_345)).toBe(12_000);
  });
  it('generateSquad suit le gabarit et donne des numéros uniques', () => {
    const sq = generateSquad(new Rng(3), 1, 70, 1);
    expect(sq.map((p) => p.position)).toEqual([...SQUAD_TEMPLATE]);
    expect(new Set(sq.map((p) => p.numero)).size).toBe(sq.length);
  });
  it('la réputation fixe le niveau moyen', () => {
    expect(targetForReputation(90)).toBeGreaterThan(targetForReputation(40));
  });
});
