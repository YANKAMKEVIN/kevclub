/**
 * Générateur pseudo-aléatoire déterministe (mulberry32).
 * L'état tient dans un entier 32 bits : il est sauvegardé avec la partie,
 * donc rejouer depuis une sauvegarde donne exactement les mêmes résultats.
 */
export class Rng {
  private s: number;

  constructor(seed: number) {
    this.s = seed >>> 0;
  }

  get state(): number {
    return this.s;
  }

  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Entier dans [min, max] inclus. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(arr: readonly T[]): T {
    if (arr.length === 0) throw new Error('pick sur tableau vide');
    return arr[Math.floor(this.next() * arr.length)] as T;
  }

  /** Approximation gaussienne (somme de 3 uniformes), moyenne m, écart e. */
  gauss(m: number, e: number): number {
    const u = (this.next() + this.next() + this.next() - 1.5) / 0.5;
    return m + u * e;
  }

  /** Choix pondéré : renvoie l'index. */
  weighted(weights: readonly number[]): number {
    const total = weights.reduce((a, b) => a + Math.max(0, b), 0);
    if (total <= 0) return 0;
    let r = this.next() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= Math.max(0, weights[i] ?? 0);
      if (r < 0) return i;
    }
    return weights.length - 1;
  }

  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = arr[i] as T;
      arr[i] = arr[j] as T;
      arr[j] = tmp;
    }
    return arr;
  }
}

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
