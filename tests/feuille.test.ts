import { describe, expect, it } from 'vitest';
import { butsDuMatch, hommeDuMatch, part, raisonNote } from '../src/engine/feuille';
import type { MatchEvent } from '../src/engine/match';

const ev = (o: Partial<MatchEvent>): MatchEvent => ({ minute: 10, type: 'occasion', side: 0, texte: '', ...o });
const cote = (notes: [number, number][]) => ({ rating: new Map(notes), played: new Set(notes.map(([id]) => id)) });

describe('feuille de match', () => {
  it("l'homme du match a la meilleure note des deux équipes, arrondie au dixième", () => {
    const h = hommeDuMatch([cote([[1, 6.2], [2, 7.46]]), cote([[3, 7.1]])], []);
    expect(h).toEqual({ side: 0, pid: 2, note: 7.5 });
    expect(hommeDuMatch([cote([]), cote([])], [])).toBeNull();
  });

  it('à note égale, le buteur passe devant', () => {
    const h = hommeDuMatch([cote([[1, 7]]), cote([[3, 7]])], [ev({ type: 'but', side: 1, pid: 3 })]);
    expect(h?.pid).toBe(3);
    expect(h?.side).toBe(1);
  });

  it('la raison nomme buts, passes décisives et arrêts', () => {
    const e = [ev({ type: 'but', pid: 9, pid2: 8 }), ev({ type: 'but', pid: 9 }), ev({ type: 'but', pid: 7, pid2: 8 }), ev({ type: 'arret', side: 1, pid: 9, pid2: 1 }), ev({ type: 'arret', side: 1, pid: 7, pid2: 1 })];
    expect(raisonNote(9, e)).toBe('Doublé');
    expect(raisonNote(8, e)).toBe('2 passes décisives');
    expect(raisonNote(1, e)).toBe('2 arrêts');
    expect(raisonNote(5, e)).toBe('Partout sur le terrain');
    expect(raisonNote(7, [ev({ type: 'but', pid: 7, pid2: 8 })])).toBe('But');
  });

  it('les buts gardent minute, équipe, buteur et passeur', () => {
    const b = butsDuMatch([ev({ type: 'occasion' }), ev({ type: 'but', minute: 36, side: 1, pid: 4, pid2: 5 })]);
    expect(b).toEqual([{ minute: 36, side: 1, pid: 4, passeur: 5 }]);
  });

  it('la part de chaque équipe tient dans 0 … 100', () => {
    expect(part(7, 5)).toBe(58);
    expect(part(0, 0)).toBe(50);
    expect(part(3, 0)).toBe(100);
    expect(part(-1, 2)).toBe(0);
  });
});
