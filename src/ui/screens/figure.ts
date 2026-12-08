/** Silhouette d'un joueur vue de la tribune : ombre, jambes, short, maillot numéroté, tête. */
export function drawFigure(ctx: CanvasRenderingContext2D, x: number, y: number, H: number, shirt: string, shorts: string, skin: string, num: number | undefined, bob: number, highlight: boolean, numColor: string): void {
  const top = y - H + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y, H * 0.28, H * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  if (highlight) {
    ctx.strokeStyle = 'rgba(240,199,90,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, H * 0.36, H * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Jambes, short, maillot, tête.
  ctx.fillStyle = skin;
  ctx.fillRect(x - H * 0.13, top + H * 0.68, H * 0.09, H * 0.3 - bob);
  ctx.fillRect(x + H * 0.04, top + H * 0.68, H * 0.09, H * 0.3 - bob);
  ctx.fillStyle = shorts;
  ctx.fillRect(x - H * 0.16, top + H * 0.56, H * 0.32, H * 0.16);
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(x - H * 0.2, top + H * 0.22, H * 0.4, H * 0.38, H * 0.08);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(x, top + H * 0.12, H * 0.12, 0, Math.PI * 2);
  ctx.fill();
  if (num && H >= 15) {
    ctx.fillStyle = numColor;
    ctx.font = `${Math.round(H * 0.26)}px Anton, Impact, sans-serif`;
    ctx.fillText(String(num), x, top + H * 0.42);
  }
}
