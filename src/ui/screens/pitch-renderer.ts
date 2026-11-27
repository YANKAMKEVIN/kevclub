import type { MatchSim } from '../../engine/match';
import { FORMATIONS } from '../../engine/tactics';

interface Dot {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

/** Rendu canvas du match : terrain peint, 22 joueurs et ballon interpolés. */
export class PitchRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement | null = null;
  private dots = new Map<string, Dot>();
  private ball = { x: 0.5, y: 0.5 };
  private w = 0;
  private hgt = 0;
  private dpr = 1;
  flash = 0; // intensité du flash de but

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
    this.bg = null;
  }

  private drawBackground(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.scale(this.dpr, this.dpr);
    const { w, hgt } = this;
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#2f6f45' : '#2a643f';
      g.fillRect((w / stripes) * i, 0, w / stripes + 1, hgt);
    }
    const grad = g.createRadialGradient(w / 2, hgt / 2, hgt * 0.2, w / 2, hgt / 2, w * 0.75);
    grad.addColorStop(0, 'rgba(255,240,200,0.10)');
    grad.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, hgt);
    g.strokeStyle = 'rgba(243,234,215,0.75)';
    g.lineWidth = 1.6;
    const m = 8;
    g.strokeRect(m, m, w - 2 * m, hgt - 2 * m);
    g.beginPath();
    g.moveTo(w / 2, m);
    g.lineTo(w / 2, hgt - m);
    g.stroke();
    g.beginPath();
    g.arc(w / 2, hgt / 2, hgt * 0.15, 0, Math.PI * 2);
    g.stroke();
    const boxH = hgt * 0.56;
    const boxW = w * 0.14;
    g.strokeRect(m, (hgt - boxH) / 2, boxW, boxH);
    g.strokeRect(w - m - boxW, (hgt - boxH) / 2, boxW, boxH);
    g.strokeRect(m, (hgt - boxH * 0.45) / 2, boxW * 0.38, boxH * 0.45);
    g.strokeRect(w - m - boxW * 0.38, (hgt - boxH * 0.45) / 2, boxW * 0.38, boxH * 0.45);
    g.fillStyle = 'rgba(243,234,215,0.9)';
    g.fillRect(m - 4, hgt / 2 - hgt * 0.07, 4, hgt * 0.14);
    g.fillRect(w - m, hgt / 2 - hgt * 0.07, 4, hgt * 0.14);
    return c;
  }

  /** Met à jour les cibles des joueurs selon la position du ballon. */
  private targets(): void {
    const bx = this.sim.ball.x;
    this.ball.x += (bx - this.ball.x) * 0.06;
    this.ball.y += (this.sim.ball.y - this.ball.y) * 0.06;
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
    const { ctx, w, hgt } = this;
    this.bg ??= this.drawBackground();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.bg, 0, 0);
    ctx.scale(this.dpr, this.dpr);
    this.targets();
    const r = Math.max(7, Math.min(12, w / 42));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(r * 1.05)}px Anton, Impact, sans-serif`;
    for (const [key, d] of this.dots) {
      const side = Number(key[0]) as 0 | 1;
      const idx = Number(key.slice(2));
      const [c1, c2] = this.colors[side];
      const x = 8 + d.x * (w - 16);
      const y = 8 + d.y * (hgt - 16);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(x + 1.5, y + r * 0.8, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = idx === 0 ? '#e9d36b' : c1;
      ctx.strokeStyle = c2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const num = this.sim.sides[side].lineup[idx]?.numero;
      if (num) {
        ctx.fillStyle = idx === 0 ? '#1b2430' : textOn(c1);
        ctx.fillText(String(num), x, y + 0.5);
      }
    }
    const bx = 8 + this.ball.x * (w - 16);
    const by = 8 + this.ball.y * (hgt - 16);
    ctx.fillStyle = '#fffdf5';
    ctx.strokeStyle = '#1b2430';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,236,170,${this.flash * 0.35})`;
      ctx.fillRect(0, 0, w, hgt);
      this.flash = Math.max(0, this.flash - 0.02);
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
