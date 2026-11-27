import { describe, expect, it } from 'vitest';
import { Rng, clamp } from '../src/core/rng';

describe('Rng', () => {
  it('est déterministe pour une même graine', () => {
    const a = new Rng(7); const b = new Rng(7);
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
  });
  it('reprend exactement depuis son état', () => {
    const a = new Rng(99); a.next(); a.next();
    const b = new Rng(a.state);
    expect(b.next()).toBe(a.next());
  });
  it('int reste dans les bornes et couvre tout l\'intervalle', () => {
    const r = new Rng(1); const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) { const v = r.int(3, 8); expect(v).toBeGreaterThanOrEqual(3); expect(v).toBeLessThanOrEqual(8); seen.add(v); }
    expect(seen.size).toBe(6);
  });
  it('weighted respecte les poids nuls', () => {
    const r = new Rng(3);
    for (let i = 0; i < 500; i++) expect(r.weighted([0, 1, 0])).toBe(1);
  });
  it('shuffle conserve les éléments', () => {
    const arr = [1, 2, 3, 4, 5, 6];
    expect(new Rng(5).shuffle([...arr]).sort()).toEqual(arr);
  });
  it('pick refuse un tableau vide', () => {
    expect(() => new Rng(1).pick([])).toThrow();
  });
  it('clamp', () => {
    expect(clamp(5, 0, 3)).toBe(3); expect(clamp(-1, 0, 3)).toBe(0); expect(clamp(2, 0, 3)).toBe(2);
  });
});
