import { describe, expect, it } from 'vitest';
import { camPan, camZoom, frameFor, goalMouth, goalTitle, momentum, momentumShare, possessionShare, projectPitch, shotArc } from '../src/ui/screens/broadcast';

describe('retransmission du match', () => {
  it('perspective : le fond est plus étroit et plus haut que le devant, le centre reste au centre', () => {
    for (const [w, h] of [[412, 330], [1000, 625]] as const) {
      const farL = projectPitch(0, 0, w, h);
      const farR = projectPitch(1, 0, w, h);
      const nearL = projectPitch(0, 1, w, h);
      const nearR = projectPitch(1, 1, w, h);
      expect(farR.x - farL.x).toBeLessThan(nearR.x - nearL.x);
      expect(farL.y).toBeLessThan(nearL.y);
      expect(projectPitch(0.5, 0.5, w, h).x).toBeCloseTo(w / 2);
      expect(farL.y).toBeGreaterThan(h * 0.2); // la tribune garde le haut de l'image
      expect(nearL.y).toBeLessThanOrEqual(h);
    }
  });

  it('les rangées sont de plus en plus espacées vers le devant', () => {
    const ys = [0, 0.25, 0.5, 0.75, 1].map((py) => projectPitch(0.5, py, 412, 330).y);
    const gaps = ys.slice(1).map((y, i) => y - (ys[i] as number));
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1] as number);
  });

  it('caméra : serrée en portrait, large en paysage, sans jamais montrer les bords', () => {
    expect(camZoom(1000, 625)).toBe(1);
    expect(camZoom(412, 330)).toBeGreaterThan(1.2);
    expect(frameFor(412, 330).top).toBeGreaterThan(frameFor(1000, 625).top - 0.01);
    for (const x of [-100, 0, 206, 412, 900]) {
      const z = 1.3;
      const ox = camPan(z, x, 412);
      expect(ox).toBeLessThanOrEqual(0);
      expect(412 * z + ox).toBeGreaterThanOrEqual(412 - 1e-9);
    }
  });

  it('dynamique : suit le ballon, pousse sur un tir, reste bornée', () => {
    let m = 0;
    for (let i = 0; i < 30; i++) m = momentum(m, 0.9);
    expect(m).toBeGreaterThan(0.6);
    expect(momentum(0, 0.5, 1)).toBeLessThan(0);
    for (let i = 0; i < 50; i++) m = momentum(m, 1, 0);
    expect(m).toBeLessThanOrEqual(1);
    expect(momentumShare(1)).toBe(95);
    expect(momentumShare(-1)).toBe(5);
    expect(momentumShare(0)).toBe(50);
  });

  it('célébration : premier but, but suivant, but adverse', () => {
    expect(goalTitle(true, 'K. Mendy', 12, [1, 0]).titre).toBe('PREMIER BUT !');
    expect(goalTitle(true, 'K. Mendy', 60, [2, 1]).titre).toBe('BUT !');
    const adv = goalTitle(false, 'T. Dambrine', 36, [1, 0]);
    expect(adv.titre).toBe('But adverse');
    expect(adv.ligne).toContain('T. Dambrine');
    expect(adv.ligne).toContain("36'");
    expect(adv.ligne).toContain('1 - 0');
  });

  it('tir : le ballon vise le bon but et retombe', () => {
    expect(goalMouth(0).x).toBe(1);
    expect(goalMouth(1).x).toBe(0);
    expect(shotArc(0)).toBe(0);
    expect(shotArc(0.5)).toBe(1);
    expect(shotArc(1)).toBe(0);
  });

  it('possession en direct : jamais 100 % - 0 % en début de match, juste à la fin', () => {
    expect(possessionShare(0, 0)).toBe(50);
    expect(possessionShare(3, 0)).toBeLessThan(70);
    expect(possessionShare(0, 4)).toBeGreaterThan(30);
    expect(Math.abs(possessionShare(54, 36) - 60)).toBeLessThanOrEqual(1);
  });
});
