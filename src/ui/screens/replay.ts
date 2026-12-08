/**
 * Le ralenti du but (version 1.6) : comme à la télé, après la célébration, l'action du but repasse au
 * ralenti, caméra plus serrée, bandes noires, badge « RALENTI » et trace du ballon. Le rendu enregistre
 * en continu les dernières secondes (ballon et 22 joueurs) ; un toucher sur le terrain passe le ralenti.
 * Les fonctions de choix et de lecture sont pures, testées dans tests/replay.test.ts.
 */

export interface Snap {
  /** Temps du rendu (s). */
  t: number;
  bx: number;
  by: number;
  bz: number;
  dots: [string, number, number][];
}

/** Secondes d'action montrées avant le but, et après (le ballon au fond des filets). */
export const REPLAY_BEFORE = 1.7;
export const REPLAY_AFTER = 0.35;
/** Vitesse du ralenti. */
export const REPLAY_SPEED = 0.5;
/** Mémoire du rendu (s). */
const KEEP = 4.5;

/** Durée réelle du ralenti (s). */
export function replayDuration(): number {
  return (REPLAY_BEFORE + REPLAY_AFTER) / REPLAY_SPEED;
}

/** On ne montre le ralenti que pour nos buts, en vitesse ×1 ou ×2, sans mouvements réduits ni fin accélérée. */
export function shouldReplay(mine: boolean, speed: number, reduced: boolean, bulk: boolean): boolean {
  return mine && speed < 4 && !reduced && !bulk;
}

/** Les images de l'action : de REPLAY_BEFORE avant le but à REPLAY_AFTER après. */
export function pickFrames(history: readonly Snap[], goalT: number): Snap[] {
  return history.filter((s) => s.t >= goalT - REPLAY_BEFORE && s.t <= goalT + REPLAY_AFTER);
}

/** Progression du ralenti (0 → 1) : démarre doucement, file vers le tir, s'attarde sur le but. */
export function slowMo(k: number): number {
  const t = Math.max(0, Math.min(1, k));
  return t * t * (3 - 2 * t);
}

/** Image à la progression k (0 → 1), ballon interpolé entre deux images enregistrées. */
export function sampleAt(frames: readonly Snap[], k: number): Snap | null {
  if (!frames.length) return null;
  const f = slowMo(k) * (frames.length - 1);
  const i = Math.min(frames.length - 1, Math.floor(f));
  const a = frames[i] as Snap;
  const b = frames[Math.min(frames.length - 1, i + 1)] as Snap;
  const u = f - i;
  return { t: a.t + (b.t - a.t) * u, bx: a.bx + (b.bx - a.bx) * u, by: a.by + (b.by - a.by) * u, bz: a.bz + (b.bz - a.bz) * u, dots: a.dots };
}

/** Mémoire glissante des dernières secondes du rendu. */
export class Recorder {
  history: Snap[] = [];

  push(s: Snap): void {
    this.history.push(s);
    while (this.history.length && (this.history[0] as Snap).t < s.t - KEEP) this.history.shift();
  }
}

/** Trace du ballon : les positions passées, de plus en plus nettes. */
export function drawTrail(ctx: CanvasRenderingContext2D, pts: readonly { x: number; y: number }[], r: number): void {
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i] as { x: number; y: number };
    const k = (i + 1) / pts.length;
    ctx.globalAlpha = 0.5 * k;
    ctx.fillStyle = '#f0c75a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (0.4 + 0.6 * k), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Habillage télé du ralenti : bandes noires, teinte chaude, badge « RALENTI » et barre de lecture. */
export function drawReplayOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, k: number, time: number): void {
  const bar = h * 0.085 * Math.min(1, k * 8, (1 - k) * 8);
  ctx.fillStyle = 'rgba(255,214,140,0.08)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#05080f';
  ctx.fillRect(0, 0, w, bar);
  ctx.fillRect(0, h - bar, w, bar);
  const size = Math.max(12, Math.round(h * 0.045));
  ctx.font = `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const label = 'RALENTI';
  const tw = ctx.measureText(label).width;
  const x = w - tw - size * 2.6;
  const y = bar + size * 1.2;
  ctx.fillStyle = 'rgba(11,20,36,0.85)';
  ctx.fillRect(x - size * 1.4, y - size * 0.75, tw + size * 2.4, size * 1.5);
  // symbole de retour en arrière qui clignote
  ctx.fillStyle = Math.sin(time * 6) > -0.3 ? '#f0c75a' : 'rgba(240,199,90,0.35)';
  ctx.beginPath();
  for (const dx of [0, size * 0.45]) {
    ctx.moveTo(x - size * 0.95 + dx, y);
    ctx.lineTo(x - size * 0.5 + dx, y - size * 0.35);
    ctx.lineTo(x - size * 0.5 + dx, y + size * 0.35);
  }
  ctx.fill();
  ctx.fillStyle = '#fbf7ee';
  ctx.fillText(label, x + size * 0.1, y + 1);
  // barre de lecture
  ctx.fillStyle = 'rgba(251,247,238,0.25)';
  ctx.fillRect(0, h - bar - 3, w, 3);
  ctx.fillStyle = '#f0c75a';
  ctx.fillRect(0, h - bar - 3, w * k, 3);
}
