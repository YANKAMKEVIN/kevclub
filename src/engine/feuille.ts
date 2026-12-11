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

/** Palier d'une note : porté par un symbole et une couleur, jamais par la couleur seule. */
export type Palier = 'top' | 'bon' | 'moyen' | 'rate';

export function palier(note: number): Palier {
  if (note >= 7.3) return 'top';
  if (note >= 6.4) return 'bon';
  if (note >= 5.8) return 'moyen';
  return 'rate';
}

export const SYMBOLE: Readonly<Record<Palier, string>> = { top: '★', bon: '▲', moyen: '●', rate: '▼' };
export const LIBELLE_PALIER: Readonly<Record<Palier, string>> = { top: 'Grand match', bon: 'Bon match', moyen: 'Correct', rate: 'Match raté' };

export interface NoteJoueur {
  pid: number;
  /** Note sur 10, arrondie au dixième. */
  note: number;
  palier: Palier;
  buts: number;
  passes: number;
  /** Entré en cours de match. */
  remplacant: boolean;
  /** Meilleure note de l'équipe. */
  meilleur: boolean;
}

/**
 * Les notes d'une équipe, dans l'ordre d'entrée en jeu : titulaires du gardien à l'attaque, puis remplaçants
 * (reconnus aux événements « remplacement » de leur équipe).
 */
export function notesEquipe(cote: CoteNotes, events: readonly MatchEvent[], side: 0 | 1): NoteJoueur[] {
  const entres = new Set<number>();
  for (const e of events) if (e.type === 'remplacement' && e.side === side && e.pid !== undefined) entres.add(e.pid);
  const buts = butsPar(events);
  const passes = new Map<number, number>();
  for (const e of events) if (e.type === 'but' && e.side === side && e.pid2 !== undefined) passes.set(e.pid2, (passes.get(e.pid2) ?? 0) + 1);
  const liste: NoteJoueur[] = [...cote.played].map((pid) => {
    const note = Math.round((cote.rating.get(pid) ?? 6) * 10) / 10;
    return { pid, note, palier: palier(note), buts: buts.get(pid) ?? 0, passes: passes.get(pid) ?? 0, remplacant: entres.has(pid), meilleur: false };
  });
  const titu = liste.filter((n) => !n.remplacant);
  const remp = liste.filter((n) => n.remplacant);
  const ordre = [...titu, ...remp];
  const max = Math.max(...ordre.map((n) => n.note));
  const top = ordre.find((n) => n.note === max);
  if (top) top.meilleur = true;
  return ordre;
}

/** Moyenne de l'équipe, arrondie au dixième (0 si personne n'a joué). */
export function moyenneEquipe(notes: readonly NoteJoueur[]): number {
  if (notes.length === 0) return 0;
  return Math.round((notes.reduce((s, n) => s + n.note, 0) / notes.length) * 10) / 10;
}
