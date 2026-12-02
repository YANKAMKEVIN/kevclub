/**
 * Réalisation du match en direct, façon retransmission télé : terrain vu depuis la tribune (perspective),
 * caméra qui suit le ballon, dynamique du match, célébration de but. Fonctions pures, testées.
 */

export interface Scr {
  x: number;
  y: number;
  /** Échelle locale (1 = largeur de l'écran pour toute la longueur du terrain). */
  s: number;
}

export interface Frame {
  /** Haut du terrain (ligne de touche du fond), en fraction de la hauteur. */
  top: number;
  /** Bas du terrain (ligne de touche proche). */
  bottom: number;
  /** Largeur de la ligne du fond et de la ligne proche, en fraction de la largeur. */
  farW: number;
  nearW: number;
}

/** Cadre du terrain selon le format : en portrait, tribunes plus hautes et terrain plus profond. */
export function frameFor(w: number, h: number): Frame {
  const portrait = h / Math.max(1, w) > 0.7;
  return portrait ? { top: 0.3, bottom: 0.97, farW: 0.78, nearW: 1.12 } : { top: 0.27, bottom: 0.965, farW: 0.74, nearW: 1.02 };
}

/**
 * Projette un point du terrain (px : 0 → 1 dans la longueur, de gauche à droite ; py : 0 = touche du fond,
 * 1 = touche proche) sur l'écran w × h. La profondeur rétrécit les lignes du fond, comme une caméra en tribune.
 */
export function projectPitch(px: number, py: number, w: number, h: number, f: Frame = frameFor(w, h)): Scr {
  // Perspective douce : les rangées du fond sont plus serrées que celles de devant.
  const k = 0.55;
  const t = py / (1 + k * (1 - py));
  const y = h * (f.top + (f.bottom - f.top) * t);
  const rowW = w * (f.farW + (f.nearW - f.farW) * t);
  return { x: w / 2 + (px - 0.5) * rowW, y, s: rowW / w };
}

/** Zoom de la caméra : serré en portrait (on suit l'action), large en paysage. */
export function camZoom(w: number, h: number): number {
  const ratio = h / Math.max(1, w);
  if (ratio < 0.66) return 1;
  return Math.min(1.5, 1 + (ratio - 0.66) * 2);
}

/** Décalage horizontal de la caméra pour suivre le point x (px écran non zoomé), sans montrer les bords. */
export function camPan(zoom: number, x: number, w: number): number {
  const ox = w / 2 - x * zoom;
  return Math.min(0, Math.max(w - w * zoom, ox));
}

/**
 * Dynamique du match, de −1 (l'extérieur domine) à +1 (le domicile domine) : moyenne glissante de la
 * position du ballon, avec un coup de pouce à chaque tir.
 */
export function momentum(prev: number, ballX: number, shotBy: 0 | 1 | null = null): number {
  const push = (ballX - 0.5) * 2;
  let m = prev * 0.85 + push * 0.15;
  if (shotBy !== null) m += shotBy === 0 ? 0.22 : -0.22;
  return Math.max(-1, Math.min(1, m));
}

/** Part de la barre de dynamique tenue par l'équipe à domicile (5 … 95 %). */
export function momentumShare(m: number): number {
  return Math.round(50 + Math.max(-1, Math.min(1, m)) * 45);
}

/** Titre de la célébration : « BUT ! » pour nous, sobre pour l'adversaire ; buteur et minute en dessous. */
export function goalTitle(mine: boolean, scorer: string | null, minute: number, score: [number, number]): { titre: string; ligne: string } {
  const titre = mine ? (score[0] + score[1] === 1 ? 'PREMIER BUT !' : 'BUT !') : 'But adverse';
  const ligne = `${scorer ?? 'But'} · ${minute}'  —  ${score[0]} - ${score[1]}`;
  return { titre, ligne };
}

/** Position du but attaqué par un camp (0 attaque vers la droite). */
export function goalMouth(side: 0 | 1): { x: number; y: number } {
  return { x: side === 0 ? 1 : 0, y: 0.5 };
}

/** Hauteur du ballon (0 … 1) pendant un tir qui dure 1 : une cloche. */
export function shotArc(k: number): number {
  const t = Math.max(0, Math.min(1, k));
  return 4 * t * (1 - t);
}

/**
 * Possession affichée en direct (part du domicile, en %). Chaque minute est attribuée à un camp :
 * à la 4e, trois minutes sur trois donnaient « 100 % - 0 % ». On part donc de 5 minutes fictives
 * de chaque côté, qui s'effacent au fil du match (moins d'un point d'écart à la 90e).
 */
export function possessionShare(home: number, away: number, prior = 5): number {
  return Math.round(((home + prior) / (home + away + 2 * prior)) * 100);
}
