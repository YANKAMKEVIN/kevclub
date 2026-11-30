/** Sons synthétisés (aucun fichier à charger) : sifflet, clameur, clic. */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSound(on: boolean): void {
  enabled = on;
}

/** Appli en arrière-plan : le son est suspendu, puis repris au retour. */
export function suspendSound(on: boolean): void {
  if (!ctx) return;
  if (on) void ctx.suspend();
  else void ctx.resume();
}

function ac(): AudioContext | null {
  if (!enabled) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function whistle(long = false): void {
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const lfo = a.createOscillator();
  const lg = a.createGain();
  const g = a.createGain();
  o.frequency.value = 2900;
  lfo.frequency.value = 38;
  lg.gain.value = 140;
  lfo.connect(lg).connect(o.frequency);
  const t = a.currentTime;
  const d = long ? 0.9 : 0.35;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.08, t + 0.02);
  g.gain.setValueAtTime(0.08, t + d - 0.05);
  g.gain.linearRampToValueAtTime(0, t + d);
  o.connect(g).connect(a.destination);
  o.start(t);
  lfo.start(t);
  o.stop(t + d);
  lfo.stop(t + d);
}

export function roar(intensity = 1): void {
  const a = ac();
  if (!a) return;
  const len = 2.2;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 700;
  f.Q.value = 0.6;
  const g = a.createGain();
  const t = a.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.22 * intensity, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

export function click(): void {
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'triangle';
  o.frequency.value = 520;
  const t = a.currentTime;
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.09);
}
