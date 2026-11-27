import { describe, expect, it } from 'vitest';
import { attendance, book, formatMoney, gateIncome, prizeMoney, summarize, weeklyWages } from '../src/engine/finance';
import { clubById, userClub } from '../src/engine/game';
import { fresh, playSeason } from './helpers';

describe('finances', () => {
  it('affluence bornée par la capacité', () => {
    const s = fresh();
    const a = attendance(clubById(s, 1), clubById(s, 2), true);
    expect(a).toBeLessThanOrEqual(clubById(s, 1).capacite);
    expect(gateIncome(clubById(s, 1), a, false)).toBeGreaterThan(0);
  });
  it('primes décroissantes avec le rang', () => {
    expect(prizeMoney(1, 1)).toBeGreaterThan(prizeMoney(1, 12));
    expect(prizeMoney(1, 6)).toBeGreaterThan(prizeMoney(2, 6));
  });
  it('book historise uniquement le club humain', () => {
    const s = fresh();
    book(s, s.clubId, 'Test', 1000);
    book(s, 1, 'Test', 1000);
    expect(s.finances.length).toBe(1);
  });
  it('une saison produit un bilan comptable cohérent', () => {
    const s = fresh(9);
    const b0 = userClub(s).budget;
    playSeason(s);
    const sum = summarize(s);
    expect(sum.recettes).toBeGreaterThan(0);
    expect(sum.depenses).toBeLessThan(0);
    expect(userClub(s).budget - b0).toBeCloseTo(sum.recettes + sum.depenses, -3);
    expect(sum.parPoste.some((l) => l.libelle === 'Salaires')).toBe(true);
    expect(weeklyWages(s, s.clubId)).toBeGreaterThan(0);
  });
  it('formatMoney', () => {
    expect(formatMoney(2_500_000)).toBe('2,50 M€');
    expect(formatMoney(-45_000)).toBe('−45 k€');
    expect(formatMoney(800)).toBe('800 €');
  });
});
