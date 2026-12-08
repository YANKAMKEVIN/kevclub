import { describe, expect, it } from 'vitest';
import { pickFrames, Recorder, REPLAY_AFTER, REPLAY_BEFORE, REPLAY_SPEED, replayDuration, sampleAt, shouldReplay, slowMo, type Snap } from '../src/ui/screens/replay';

const snap = (t: number, bx = t): Snap => ({ t, bx, by: 0.5, bz: 0, dots: [['0-1', t, 0.5]] });

describe('ralenti du but (1.6)', () => {
  it('seulement nos buts, à vitesse ×1 ou ×2, sans mouvements réduits ni fin accélérée', () => {
    expect(shouldReplay(true, 1, false, false)).toBe(true);
    expect(shouldReplay(true, 2, false, false)).toBe(true);
    expect(shouldReplay(false, 1, false, false)).toBe(false);
    expect(shouldReplay(true, 4, false, false)).toBe(false);
    expect(shouldReplay(true, 1, true, false)).toBe(false);
    expect(shouldReplay(true, 1, false, true)).toBe(false);
  });

  it('dure le temps de l’action, ralentie', () => {
    expect(replayDuration()).toBeCloseTo((REPLAY_BEFORE + REPLAY_AFTER) / REPLAY_SPEED);
    expect(replayDuration()).toBeGreaterThan(3);
    expect(replayDuration()).toBeLessThan(5);
  });

  it('garde l’action autour du but, et la mémoire reste bornée', () => {
    const r = new Recorder();
    for (let i = 0; i <= 600; i++) r.push(snap(i / 60));
    expect(r.history[0]!.t).toBeGreaterThan(10 - 4.6);
    const f = pickFrames(r.history, 8);
    expect(f[0]!.t).toBeGreaterThanOrEqual(8 - REPLAY_BEFORE - 1e-9);
    expect(f[f.length - 1]!.t).toBeLessThanOrEqual(8 + REPLAY_AFTER + 1e-9);
  });

  it('la lecture part du début, finit sur la dernière image et interpole le ballon', () => {
    const frames = [snap(0, 0), snap(1, 1), snap(2, 2)];
    expect(sampleAt(frames, 0)!.bx).toBe(0);
    expect(sampleAt(frames, 1)!.bx).toBe(2);
    expect(sampleAt(frames, 0.5)!.bx).toBeCloseTo(1);
    expect(sampleAt([], 0.5)).toBeNull();
    expect(slowMo(0.25)).toBeLessThan(0.25);
    expect(slowMo(0.75)).toBeGreaterThan(0.75);
  });
});
