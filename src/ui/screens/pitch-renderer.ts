import type { MatchSim } from '../../engine/match';
import { FORMATIONS } from '../../engine/tactics';
import { camPan, camZoom, frameFor, goalMouth, projectPitch, shotArc, type Frame } from './broadcast';
import { drawFigure } from './figure';
import { drawReplayOverlay, drawTrail, pickFrames, Recorder, replayDuration, sampleAt, type Snap } from './replay';

interface Dot {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

interface Fan { x: number; y: number; r: number; color: string; side: 0 | 1 | -1; phase: number }
interface Bit { x: number; y: number; vx: number; vy: number; life: number; color: string; rot: number }

const SKINS = ['#3b2519', '#5a3825', '#7a4d31', '#a8714a', '#d1a07a'];

/** Petit générateur déterministe (le public reste le même d'un match à l'autre). */
function lcg(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Rendu canvas du match, façon retransmission : tribunes pleines aux couleurs des deux clubs, projecteurs,
 * terrain en perspective, 22 joueurs en silhouettes, caméra qui suit le ballon (serrée en portrait),
 * tir en cloche vers le but, et sur un but : flash, tremblement, confettis et tribune qui saute.
 */
export class PitchRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement | null = null;
  private dots = new Map<string, Dot>();
  private ball = { x: 0.5, y: 0.5, z: 0 };
  private shotAnim: { fx: number; fy: number; tx: number; ty: number; k: number } | null = null;
  private fans: Fan[] = [];
  private bits: Bit[] = [];
  private cheer = { side: -1 as 0 | 1 | -1, t: 0 };
  private pan = Number.NaN;
  private last = 0;
  private time = 0;
  private w = 0;
  private hgt = 0;
  private dpr = 1;
  private zoom = 1;
  private frame: Frame = frameFor(16, 9);
  private readonly recorder = new Recorder();
  private goalT = Number.NaN;
  private replay: { frames: Snap[]; t: number; dur: number; saved: Snap } | null = null;
  private replays = 0;
  /** Appelé quand le ralenti se termine (ou qu'on le passe). */
  onReplayEnd: (() => void) | null = null;
  flash = 0; // intensité du flash de but
  shake = 0;
  /** Mouvements réduits : ni tremblement, ni confettis, caméra fixe. */
  reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly sim: MatchSim, private readonly colors: [[string, string], [string, string]]) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponible');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(200, rect.width);
    this.hgt = Math.max(120, rect.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.hgt * this.dpr);
    this.frame = frameFor(this.w, this.hgt);
    this.zoom = this.reduced ? 1 : camZoom(this.w, this.hgt);
    this.bg = null;
    this.fans = this.makeFans();
  }

  /** Vue de l'extérieur (parcours automatisé). */
  get view(): { zoom: number; pan: number; fans: number; replays: number; replaying: boolean } {
    return { zoom: this.zoom, pan: Number.isNaN(this.pan) ? 0 : this.pan, fans: this.fans.length, replays: this.replays, replaying: !!this.replay };
  }

  private p(px: number, py: number): { x: number; y: number; s: number } {
    return projectPitch(px, py, this.w, this.hgt, this.frame);
  }

  private makeFans(): Fan[] {
    const { w, hgt } = this;
    const rnd = lcg(7919 + Math.round(w));
    const fans: Fan[] = [];
    const standBottom = hgt * this.frame.top - hgt * 0.045;
    const rows = 7;
    for (let r = 0; r < rows; r++) {
      const y = hgt * 0.05 + ((standBottom - hgt * 0.05) * (r + 0.5)) / rows;
      const rad = Math.max(1.6, (hgt * 0.012) * (0.7 + (r / rows) * 0.5));
      const step = rad * 2.5;
      for (let x = rad + rnd() * step; x < w; x += step * (0.85 + rnd() * 0.3)) {
        const v = rnd();
        // Plus de supporters du club qui reçoit ; les visiteurs sont groupés à droite.
        const side: 0 | 1 | -1 = x > w * 0.72 ? (v < 0.75 ? 1 : -1) : v < 0.7 ? 0 : v < 0.82 ? 1 : -1;
        const color = side === -1 ? (v < 0.9 ? '#d9d2c3' : '#3a3f4a') : this.colors[side][rnd() < 0.7 ? 0 : 1];
        fans.push({ x, y: y + (rnd() - 0.5) * rad, r: rad, color, side, phase: rnd() * Math.PI * 2 });
      }
    }
    return fans;
  }

  private drawBackground(): HTMLCanvasElement {
    const scale = this.dpr * this.zoom;
    const c = document.createElement('canvas');
    c.width = Math.round(this.w * scale);
    c.height = Math.round(this.hgt * scale);
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.scale(scale, scale);
    const { w, hgt } = this;
    const f = this.frame;
    const top = hgt * f.top;

    // Ciel du soir et tribune.
    const sky = g.createLinearGradient(0, 0, 0, top);
    sky.addColorStop(0, '#0b1424');
    sky.addColorStop(1, '#1c2333');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, hgt);
    g.fillStyle = '#141820';
    g.fillRect(0, hgt * 0.035, w, top - hgt * 0.035);
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 1;
    for (let r = 0; r < 8; r++) {
      const y = hgt * 0.035 + ((top - hgt * 0.08) * r) / 7;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    // Toit et projecteurs.
    g.fillStyle = '#0a0d13';
    g.fillRect(0, 0, w, hgt * 0.035);
    for (const fx of [0.12, 0.38, 0.62, 0.88]) {
      const x = w * fx;
      const glow = g.createRadialGradient(x, hgt * 0.02, 0, x, hgt * 0.02, w * 0.16);
      glow.addColorStop(0, 'rgba(255,248,220,0.55)');
      glow.addColorStop(1, 'rgba(255,248,220,0)');
      g.fillStyle = glow;
      g.fillRect(x - w * 0.16, 0, w * 0.32, hgt * 0.3);
      g.fillStyle = '#fffbe8';
      g.fillRect(x - w * 0.025, hgt * 0.012, w * 0.05, hgt * 0.014);
    }

    // Panneaux publicitaires devant la tribune.
    const adY = top - hgt * 0.045;
    g.fillStyle = '#0f1a2b';
    g.fillRect(0, adY, w, hgt * 0.04);
    g.font = `${Math.round(hgt * 0.026)}px Anton, Impact, sans-serif`;
    g.textBaseline = 'middle';
    const ads = ['KEVCLUB', 'LIGUE ÉTOILE', 'COUPE DES LAMPIONS', 'LIGUE HORIZON'];
    let ax = 6;
    let i = 0;
    while (ax < w) {
      const txt = ads[i % ads.length] as string;
      g.fillStyle = i % 2 === 0 ? '#f0c75a' : '#7fd3ff';
      g.fillText(txt, ax, adY + hgt * 0.021);
      ax += g.measureText(txt).width + w * 0.06;
      i++;
    }

    // Pelouse autour du terrain.
    const grass = g.createLinearGradient(0, top - hgt * 0.005, 0, hgt);
    grass.addColorStop(0, '#1d4a31');
    grass.addColorStop(1, '#2c6b43');
    g.fillStyle = grass;
    g.fillRect(0, top - hgt * 0.005, w, hgt - top);

    // Bandes de tonte, dans la longueur, qui convergent vers le fond.
    const bands = 14;
    for (let b = 0; b < bands; b++) {
      const a0 = this.p(b / bands, 0);
      const a1 = this.p((b + 1) / bands, 0);
      const b1 = this.p((b + 1) / bands, 1);
      const b0 = this.p(b / bands, 1);
      g.fillStyle = b % 2 === 0 ? '#2f7246' : '#2a6840';
      g.beginPath();
      g.moveTo(a0.x, a0.y);
      g.lineTo(a1.x, a1.y);
      g.lineTo(b1.x, b1.y);
      g.lineTo(b0.x, b0.y);
      g.closePath();
      g.fill();
    }
    // Lumière des projecteurs au centre, ombre sur les bords.
    const light = g.createRadialGradient(w / 2, hgt * 0.62, hgt * 0.05, w / 2, hgt * 0.62, w * 0.7);
    light.addColorStop(0, 'rgba(255,245,210,0.12)');
    light.addColorStop(1, 'rgba(0,0,0,0.28)');
    g.fillStyle = light;
    g.fillRect(0, top, w, hgt - top);

    // Lignes.
    g.strokeStyle = 'rgba(243,234,215,0.85)';
    g.lineWidth = 1.5;
    const path = (pts: [number, number][], close = false): void => {
      g.beginPath();
      pts.forEach(([x, y], k) => {
        const q = this.p(x, y);
        if (k === 0) g.moveTo(q.x, q.y);
        else g.lineTo(q.x, q.y);
      });
      if (close) g.closePath();
      g.stroke();
    };
    path([[0, 0], [1, 0], [1, 1], [0, 1]], true);
    path([[0.5, 0], [0.5, 1]]);
    const circle: [number, number][] = [];
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      circle.push([0.5 + Math.cos(a) * 0.087, 0.5 + Math.sin(a) * 0.143]);
    }
    path(circle);
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 0 : 1;
      const dir = side === 0 ? 1 : -1;
      path([[x0, 0.2], [x0 + dir * 0.157, 0.2], [x0 + dir * 0.157, 0.8], [x0, 0.8]]);
      path([[x0, 0.37], [x0 + dir * 0.052, 0.37], [x0 + dir * 0.052, 0.63], [x0, 0.63]]);
      const spot = this.p(x0 + dir * 0.105, 0.5);
      g.fillStyle = 'rgba(243,234,215,0.85)';
      g.beginPath();
      g.arc(spot.x, spot.y, 1.6, 0, Math.PI * 2);
      g.fill();
    }

    // Buts : poteaux, transversale et filet.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 0 : 1;
      const back = side === 0 ? -0.022 : 0.022;
      const a = this.p(x0, 0.45);
      const b = this.p(x0, 0.55);
      const ab = this.p(x0 + back, 0.45);
      const bb = this.p(x0 + back, 0.55);
      const hA = w * 0.032 * a.s;
      const hB = w * 0.032 * b.s;
      g.fillStyle = 'rgba(240,240,240,0.16)';
      g.beginPath();
      g.moveTo(a.x, a.y - hA);
      g.lineTo(ab.x, ab.y - hA * 0.8);
      g.lineTo(bb.x, bb.y - hB * 0.8);
      g.lineTo(b.x, b.y - hB);
      g.lineTo(b.x, b.y);
      g.lineTo(bb.x, bb.y);
      g.lineTo(ab.x, ab.y);
      g.lineTo(a.x, a.y);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 0.6;
      for (let k = 1; k < 6; k++) {
        const t = k / 6;
        g.beginPath();
        g.moveTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - (hA + (hB - hA) * t));
        g.lineTo(ab.x + (bb.x - ab.x) * t, ab.y + (bb.y - ab.y) * t);
        g.stroke();
      }
      g.strokeStyle = '#fbf7ee';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(a.x, a.y - hA);
      g.lineTo(b.x, b.y - hB);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    return c;
  }

  /** Un tir part vers le but attaqué par `side` : le ballon monte en cloche. */
  shot(side: 0 | 1): void {
    const m = goalMouth(side);
    this.shotAnim = { fx: this.ball.x, fy: this.ball.y, tx: m.x, ty: 0.46 + Math.random() * 0.08, k: 0 };
  }

  /** But de `side` : flash, tremblement, confettis aux couleurs du club, sa tribune saute. */
  goal(side: 0 | 1): void {
    this.goalT = this.time;
    this.flash = 1;
    this.cheer = { side, t: 3 };
    if (this.reduced) return;
    this.shake = 1;
    const m = goalMouth(side);
    const q = this.p(m.x, 0.5);
    const [c1, c2] = this.colors[side];
    for (let i = 0; i < 90; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const sp = 80 + Math.random() * 220;
      this.bits.push({ x: q.x, y: q.y - 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.6 + Math.random() * 0.6, color: [c1, c2, '#f0c75a', '#fbf7ee'][i % 4] as string, rot: Math.random() * 6 });
    }
  }

  /** Lance le ralenti du dernier but ; faux s'il n'y a pas assez d'images. */
  replayGoal(): boolean {
    const frames = pickFrames(this.recorder.history, this.goalT);
    if (frames.length < 5) return false;
    this.replay = { frames, t: 0, dur: replayDuration(), saved: this.snap() };
    this.replays++;
    this.bits = [];
    return true;
  }

  /** Passe le ralenti en cours. */
  skipReplay(): void {
    if (!this.replay) return;
    this.apply(this.replay.saved);
    this.replay = null;
    this.onReplayEnd?.();
  }

  private snap(): Snap {
    return { t: this.time, bx: this.ball.x, by: this.ball.y, bz: this.ball.z, dots: [...this.dots].map(([k, d]) => [k, d.x, d.y]) };
  }

  private apply(s: Snap): void {
    this.ball = { x: s.bx, y: s.by, z: s.bz };
    for (const [k, x, y] of s.dots) this.dots.set(k, { x, y, tx: x, ty: y });
  }

  /** Met à jour les cibles des joueurs selon la position du ballon. */
  private targets(): void {
    if (this.shotAnim) {
      const a = this.shotAnim;
      this.ball.x = a.fx + (a.tx - a.fx) * a.k;
      this.ball.y = a.fy + (a.ty - a.fy) * a.k;
      this.ball.z = shotArc(a.k);
    } else {
      this.ball.x += (this.sim.ball.x - this.ball.x) * 0.06;
      this.ball.y += (this.sim.ball.y - this.ball.y) * 0.06;
      this.ball.z *= 0.8;
    }
    this.sim.sides.forEach((s, side) => {
      const slots = FORMATIONS[s.input.tactics.formation];
      s.lineup.forEach((p, i) => {
        const slot = slots[i];
        const key = `${side}-${i}`;
        if (!p || !slot) {
          this.dots.delete(key);
          return;
        }
        // x terrain : l'équipe 0 attaque vers la droite
        const baseX = side === 0 ? slot.x : 1 - slot.x;
        const shift = (this.ball.x - 0.5) * (slot.pos === 'GB' ? 0.08 : 0.42);
        const tx = Math.min(0.97, Math.max(0.03, baseX * 0.92 + 0.04 + shift));
        const pull = slot.pos === 'GB' ? 0 : 0.18;
        const ty = slot.y + (this.ball.y - slot.y) * pull;
        const d = this.dots.get(key) ?? { x: tx, y: ty, tx, ty };
        d.tx = tx;
        d.ty = ty;
        d.x += (d.tx - d.x) * 0.05;
        d.y += (d.ty - d.y) * 0.05;
        this.dots.set(key, d);
      });
    });
  }



  draw(): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
    this.last = now;
    this.time += dt;
    const { ctx, w, hgt, dpr } = this;
    this.bg ??= this.drawBackground();
    const rp = this.replay;
    if (rp) {
      rp.t += dt;
      const cur = sampleAt(rp.frames, rp.t / rp.dur);
      if (cur) this.apply(cur);
      if (rp.t >= rp.dur) this.skipReplay();
    } else {
      this.targets();
      if (this.shotAnim) {
        this.shotAnim.k += dt / 0.55;
        if (this.shotAnim.k >= 1) this.shotAnim = null;
      }
      this.recorder.push(this.snap());
    }
    // Pendant le ralenti, la caméra se rapproche de l'action.
    const zoom = rp ? this.zoom * 1.35 : this.zoom;

    // Caméra : suit le ballon à l'horizontale, cadre le terrain à la verticale.
    const bp = this.p(this.ball.x, this.ball.y);
    const target = camPan(zoom, bp.x, w);
    this.pan = Number.isNaN(this.pan) ? target : this.pan + (target - this.pan) * Math.min(1, dt * 2.5);
    const midY = hgt * (this.frame.top + this.frame.bottom) / 2;
    const oy = Math.min(0, Math.max(hgt - hgt * zoom, rp ? hgt * 0.5 - bp.y * zoom : hgt * 0.64 - midY * zoom));
    const sh = this.shake * 7;
    const sx = sh ? (Math.random() - 0.5) * sh : 0;
    const sy = sh ? (Math.random() - 0.5) * sh : 0;
    this.shake = Math.max(0, this.shake - dt * 2);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1424';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, (this.pan + sx) * dpr, (oy + sy) * dpr);
    ctx.drawImage(this.bg, 0, 0, w, hgt);

    // Public : il ondule, et la tribune du club qui marque saute.
    this.cheer.t = Math.max(0, this.cheer.t - dt);
    const jump = Math.min(1, this.cheer.t);
    for (const f of this.fans) {
      const up = f.side === this.cheer.side && jump > 0 ? Math.max(0, Math.sin(this.time * 11 + f.phase)) * f.r * 2.2 * jump : Math.sin(this.time * 1.5 + f.phase) * f.r * 0.12;
      const y = f.y - up;
      ctx.fillStyle = f.color;
      ctx.fillRect(f.x - f.r * 0.9, y, f.r * 1.8, f.r * 1.6);
      ctx.fillStyle = '#2b1d16';
      ctx.beginPath();
      ctx.arc(f.x, y - f.r * 0.35, f.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // Joueurs, du fond vers l'avant.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const order = [...this.dots.entries()].sort((a, b) => a[1].y - b[1].y);
    for (const [key, d] of order) {
      const side = Number(key[0]) as 0 | 1;
      const idx = Number(key.slice(2));
      const [c1, c2] = this.colors[side];
      const q = this.p(d.x, d.y);
      const moving = Math.hypot(d.tx - d.x, d.ty - d.y) > 0.004;
      const H = w * 0.05 * q.s;
      const bob = moving && !this.reduced ? Math.abs(Math.sin(this.time * 11 + idx * 1.7)) * H * 0.06 : 0;
      const player = this.sim.sides[side].lineup[idx];
      const skin = SKINS[(player?.id ?? idx) % SKINS.length] as string;
      const near = Math.hypot(d.x - this.ball.x, (d.y - this.ball.y) * 0.6) < 0.05;
      const shirt = idx === 0 ? '#e9d36b' : c1;
      drawFigure(ctx, q.x, q.y, H, shirt, idx === 0 ? '#1b2430' : c2, skin, player?.numero, bob, near, textOn(shirt));
    }

    // Ballon (ombre au sol, puis le ballon en l'air pendant un tir).
    const lift = this.ball.z * w * 0.06 * bp.s;
    const r = Math.max(2.2, w * 0.0075 * bp.s);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(bp.x, bp.y, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (rp) {
      const k = rp.t / rp.dur;
      const pts = rp.frames.filter((f) => f.t <= (sampleAt(rp.frames, k)?.t ?? 0)).slice(-14)
        .map((f) => { const q = this.p(f.bx, f.by); return { x: q.x, y: q.y - r - f.bz * w * 0.06 * q.s }; });
      drawTrail(ctx, pts, r);
    }
    ctx.fillStyle = '#fffdf5';
    ctx.strokeStyle = '#1b2430';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y - r - lift, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Confettis.
    for (const b of this.bits) {
      b.life -= dt;
      b.vy += 260 * dt;
      b.vx *= 0.99;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += dt * 8;
      ctx.fillStyle = b.color;
      ctx.globalAlpha = Math.max(0, Math.min(1, b.life));
      ctx.fillRect(b.x, b.y, 3.2, 1.8 + Math.abs(Math.sin(b.rot)) * 2.4);
    }
    ctx.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.life > 0 && b.y < hgt + 20);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Vignette télé.
    const v = ctx.createRadialGradient(w / 2, hgt / 2, hgt * 0.3, w / 2, hgt / 2, Math.max(w, hgt) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, hgt);
    if (rp) drawReplayOverlay(ctx, w, hgt, Math.min(1, rp.t / rp.dur), this.time);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,236,170,${this.flash * 0.4})`;
      ctx.fillRect(0, 0, w, hgt);
      this.flash = Math.max(0, this.flash - dt * 1.4);
    }
  }
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Couleur de texte lisible sur un fond donné. */
export function textOn(hex: string): string {
  const [r, g, b] = rgb(hex);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#1b2430' : '#fbf7ee';
}

/** Si les maillots se ressemblent trop, l'équipe extérieure inverse ses couleurs. */
export function kitColors(home: [string, string], away: [string, string]): [[string, string], [string, string]] {
  const d = (a: string, b: string): number => {
    const [r1, g1, b1] = rgb(a);
    const [r2, g2, b2] = rgb(b);
    return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
  };
  if (d(home[0], away[0]) < 120) return [home, [away[1], away[0]]];
  return [home, away];
}
