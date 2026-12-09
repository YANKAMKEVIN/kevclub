/**
 * Feuille de match : l'homme du match (meilleure note des deux équipes), la raison de sa note,
 * la liste des buts et la part de chaque équipe dans les statistiques. Module pur.
 */
import type { MatchEvent } from './match';

export interface CoteNotes {
  /** Note de chaque joueur entré en jeu (3 … 10). */
  rating: ReadonlyMap<number, number>;
  played: ReadonlySet<number>;
}

export interface Homme {
  side: 0 | 1;
  pid: number;
  /** Note sur 10, arrondie au dixième. */
  note: number;
}

/** Les buts marqués par chaque joueur. */
function butsPar(events: readonly MatchEvent[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const e of events) if (e.type === 'but' && e.pid !== undefined) m.set(e.pid, (m.get(e.pid) ?? 0) + 1);
  return m;
}

/** Meilleure note du match ; à égalité, celui qui a marqué le plus, puis l'équipe qui reçoit. */
export function hommeDuMatch(cotes: readonly [CoteNotes, CoteNotes], events: readonly MatchEvent[]): Homme | null {
  const buts = butsPar(events);
  let best: Homme | null = null;
  let bestButs = -1;
  for (const side of [0, 1] as const) {
    for (const pid of cotes[side].played) {
      const note = cotes[side].rating.get(pid) ?? 6;
      const b = buts.get(pid) ?? 0;
      if (!best || note > best.note + 1e-9 || (Math.abs(note - best.note) < 1e-9 && b > bestButs)) {
        best = { side, pid, note };
        bestButs = b;
      }
    }
  }
  return best ? { ...best, note: Math.round(best.note * 10) / 10 } : null;
}

const NOMBRE = ['', 'But', 'Doublé', 'Triplé', 'Quadruplé'] as const;

/** Ce qui a valu sa note au joueur : buts, passes décisives, arrêts. */
export function raisonNote(pid: number, events: readonly MatchEvent[]): string {
  let buts = 0;
  let passes = 0;
  let arrets = 0;
  for (const e of events) {
    if (e.type === 'but' && e.pid === pid) buts++;
    if (e.type === 'but' && e.pid2 === pid) passes++;
    if (e.type === 'arret' && e.pid2 === pid) arrets++;
  }
  const faits: string[] = [];
  if (buts > 0) faits.push(NOMBRE[Math.min(4, buts)]!);
  if (passes > 0) faits.push(passes > 1 ? `${passes} passes décisives` : 'passe décisive');
  if (arrets > 0) faits.push(arrets > 1 ? `${arrets} arrêts` : '1 arrêt');
  if (faits.length === 0) return 'Partout sur le terrain';
  const s = faits.join(', ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface But {
  minute: number;
  side: 0 | 1;
  pid?: number;
  passeur?: number;
}

/** Les buts du match, dans l'ordre. */
export function butsDuMatch(events: readonly MatchEvent[]): But[] {
  return events.filter((e) => e.type === 'but').map((e) => ({ minute: e.minute, side: e.side, pid: e.pid, passeur: e.pid2 }));
}

/** Part de l'équipe qui reçoit dans une statistique (0 … 100) ; 50 quand aucune n'en a. */
export function part(dom: number, ext: number): number {
  const t = Math.max(0, dom) + Math.max(0, ext);
  return t > 0 ? Math.round((Math.max(0, dom) / t) * 100) : 50;
}
