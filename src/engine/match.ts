import { Rng, clamp } from '../core/rng';
import type { Player, Position, Tactics } from '../core/types';
import { phrase } from './commentary';
import { shortName } from './players';
import { FORMATIONS, teamStrength, type TeamStrength } from './tactics';

export type EventType =
  | 'coup-envoi' | 'occasion' | 'but' | 'arret' | 'rate' | 'jaune' | 'rouge'
  | 'blessure' | 'remplacement' | 'mi-temps' | 'fin' | 'tab';

export interface MatchEvent {
  minute: number;
  type: EventType;
  side: 0 | 1;
  pid?: number;
  pid2?: number;
  texte: string;
}

export interface SideInput {
  clubId: number;
  nom: string;
  tactics: Tactics;
  squad: Player[]; // tous les joueurs du club
  controlled?: boolean; // contrôlé par le joueur humain (pas de changements auto, sauf blessure)
}

interface SideState {
  input: SideInput;
  lineup: (Player | null)[];
  bench: Player[];
  subsLeft: number;
  energy: Map<number, number>;
  rating: Map<number, number>;
  played: Set<number>;
  yellow: Set<number>;
  red: Set<number>;
  injured: Set<number>;
  goals: number;
  shots: number;
  onTarget: number;
  possession: number;
  strength: TeamStrength;
}

export interface MatchOptions {
  seed: number;
  neutral?: boolean;
  knockout?: boolean; // tirs au but en cas d'égalité
}

export const MAX_SUBS = 5;

export class MatchSim {
  minute = 0;
  finished = false;
  readonly events: MatchEvent[] = [];
  readonly sides: [SideState, SideState];
  ball = { x: 0.5, y: 0.5, side: 0 as 0 | 1 };
  tab: { h: number; a: number } | null = null;
  private readonly rng: Rng;
  private readonly endMinute: number;
  private readonly opts: MatchOptions;

  constructor(home: SideInput, away: SideInput, opts: MatchOptions) {
    this.rng = new Rng(opts.seed);
    this.opts = opts;
    this.sides = [this.makeSide(home), this.makeSide(away)];
    this.endMinute = 90 + this.rng.int(1, 5);
    this.refresh();
    this.push(0, 'coup-envoi', 0, `Coup d'envoi ! ${home.nom} reçoit ${away.nom}.`);
  }

  private makeSide(input: SideInput): SideState {
    const byId = new Map(input.squad.map((p) => [p.id, p]));
    const lineup = input.tactics.titulaires.map((id) => byId.get(id) ?? null);
    while (lineup.length < 11) lineup.push(null);
    const bench = input.tactics.remplacants.map((id) => byId.get(id)).filter((p): p is Player => !!p);
    const s: SideState = {
      input, lineup, bench, subsLeft: MAX_SUBS,
      energy: new Map(), rating: new Map(), played: new Set(), yellow: new Set(), red: new Set(), injured: new Set(),
      goals: 0, shots: 0, onTarget: 0, possession: 0,
      strength: { attaque: 0, milieu: 0, defense: 0, gardien: 0 },
    };
    for (const p of lineup) if (p) this.enter(s, p);
    return s;
  }

  private enter(s: SideState, p: Player): void {
    s.played.add(p.id);
    s.energy.set(p.id, clamp(p.forme / 100, 0.5, 1));
    if (!s.rating.has(p.id)) s.rating.set(p.id, 6.2);
  }

  private refresh(): void {
    this.sides.forEach((s, i) => {
      const fat = (p: Player): number => 0.78 + 0.22 * (s.energy.get(p.id) ?? 1);
      s.strength = teamStrength(s.lineup, s.input.tactics, fat);
      if (i === 0 && !this.opts.neutral) {
        s.strength.attaque *= 1.04;
        s.strength.milieu *= 1.04;
      }
    });
  }

  private push(minute: number, type: EventType, side: 0 | 1, texte: string, pid?: number, pid2?: number): void {
    this.events.push({ minute, type, side, texte, pid, pid2 });
  }

  private adjust(s: SideState, pid: number, delta: number): void {
    s.rating.set(pid, clamp((s.rating.get(pid) ?? 6) + delta, 3, 10));
  }

  private onPitch(s: SideState): Player[] {
    return s.lineup.filter((p): p is Player => !!p);
  }

  private posOf(s: SideState, p: Player): Position {
    const i = s.lineup.indexOf(p);
    return FORMATIONS[s.input.tactics.formation][i]?.pos ?? p.position;
  }

  private pickWeighted(s: SideState, w: Record<Position, number>, exclude?: number): Player | null {
    const pool = this.onPitch(s).filter((p) => p.id !== exclude);
    if (pool.length === 0) return null;
    const idx = this.rng.weighted(pool.map((p) => w[this.posOf(s, p)] * (0.5 + p.attrs.finition / 100)));
    return pool[idx] ?? null;
  }

  /** Avance d'une minute. Renvoie les événements produits. */
  step(): MatchEvent[] {
    if (this.finished) return [];
    const before = this.events.length;
    this.minute++;
    const m = this.minute;
    this.fatigue();
    this.refresh();
    const [h, a] = this.sides;
    const k = 2.2;
    const pHome = Math.pow(h.strength.milieu, k) / (Math.pow(h.strength.milieu, k) + Math.pow(a.strength.milieu, k) || 1);
    const side: 0 | 1 = this.rng.chance(pHome) ? 0 : 1;
    const att = this.sides[side];
    const def = this.sides[1 - side] as SideState;
    att.possession++;
    this.ball = { x: side === 0 ? 0.45 + this.rng.next() * 0.3 : 0.25 + this.rng.next() * 0.3, y: 0.2 + this.rng.next() * 0.6, side };

    const ratio = att.strength.attaque / Math.max(1, def.strength.defense);
    const ment = att.input.tactics.mentalite === 'offensive' ? 1.12 : att.input.tactics.mentalite === 'defensive' ? 0.85 : 1;
    const pChance = clamp(0.13 * Math.pow(ratio, 1.6) * ment, 0.02, 0.45);
    if (this.rng.chance(pChance)) this.chance(side, att, def, m);
    else if (this.rng.chance(0.06)) this.push(m, 'occasion', side, phrase(this.rng, 'occasion', { c: att.input.nom }));

    this.discipline(m);
    this.injuries(m);
    this.aiSubs(m);

    if (m === 45) this.push(m, 'mi-temps', 0, `Mi-temps : ${h.input.nom} ${h.goals} - ${a.goals} ${a.input.nom}.`);
    if (m >= this.endMinute) this.finish();
    return this.events.slice(before);
  }

  private chance(side: 0 | 1, att: SideState, def: SideState, m: number): void {
    const penalty = this.rng.chance(0.028);
    const shooter = this.pickWeighted(att, { GB: 0, DEF: 0.6, MIL: 2.4, ATT: 5 });
    if (!shooter) return;
    const gk = def.lineup[0];
    const gkVal = gk ? gk.attrs.gardien * (0.78 + 0.22 * (def.energy.get(gk.id) ?? 1)) : 25;
    const fin = shooter.attrs.finition * 0.75 + shooter.attrs.technique * 0.25;
    att.shots++;
    this.ball = { x: side === 0 ? 0.9 : 0.1, y: 0.35 + this.rng.next() * 0.3, side };
    if (penalty) this.push(m, 'occasion', side, phrase(this.rng, 'penalty', { j: shortName(shooter) }), shooter.id);
    const onTarget = penalty ? this.rng.chance(0.9) : this.rng.chance(clamp(0.42 + (fin - 60) / 220, 0.25, 0.65));
    if (!onTarget) {
      this.adjust(att, shooter.id, -0.05);
      this.push(m, 'rate', side, phrase(this.rng, 'rate', { j: shortName(shooter) }), shooter.id);
      return;
    }
    att.onTarget++;
    const pGoal = penalty ? clamp(0.72 + (fin - gkVal) / 300, 0.55, 0.9) : clamp(0.36 + (fin - gkVal) / 150, 0.12, 0.7);
    if (this.rng.chance(pGoal)) {
      att.goals++;
      this.adjust(att, shooter.id, 1.0);
      let texte = phrase(this.rng, 'but', { j: shortName(shooter) });
      let assist: Player | null = null;
      if (!penalty && this.rng.chance(0.72)) {
        assist = this.pickWeighted(att, { GB: 0.05, DEF: 1, MIL: 4, ATT: 2.2 }, shooter.id);
        if (assist) {
          this.adjust(att, assist.id, 0.6);
          texte += phrase(this.rng, 'passe', { k: shortName(assist) });
        }
      }
      if (gk) this.adjust(def, gk.id, -0.3);
      this.onPitch(def).forEach((p) => {
        if (this.posOf(def, p) === 'DEF') this.adjust(def, p.id, -0.12);
      });
      this.push(m, 'but', side, texte, shooter.id, assist?.id);
    } else {
      this.adjust(att, shooter.id, 0.12);
      if (gk) this.adjust(def, gk.id, 0.28);
      this.push(m, 'arret', side, phrase(this.rng, 'arret', { j: shortName(shooter) }), shooter.id, gk?.id);
    }
  }

  private fatigue(): void {
    for (const s of this.sides) {
      const base = s.input.tactics.pressing === 'haut' ? 0.0052 : s.input.tactics.pressing === 'bas' ? 0.003 : 0.004;
      for (const p of this.onPitch(s)) {
        const drop = p.position === 'GB' ? base * 0.3 : base * (1.35 - p.attrs.physique / 160);
        s.energy.set(p.id, Math.max(0.2, (s.energy.get(p.id) ?? 1) - drop));
      }
    }
  }

  private discipline(m: number): void {
    this.sides.forEach((s, i) => {
      const side = i as 0 | 1;
      const pYellow = 0.02 * (s.input.tactics.pressing === 'haut' ? 1.4 : 1);
      if (this.rng.chance(pYellow)) {
        const p = this.pickWeighted(s, { GB: 0.1, DEF: 3, MIL: 2, ATT: 1 });
        if (!p) return;
        if (s.yellow.has(p.id)) this.sendOff(s, side, p, m, true);
        else {
          s.yellow.add(p.id);
          this.adjust(s, p.id, -0.3);
          this.push(m, 'jaune', side, phrase(this.rng, 'jaune', { j: shortName(p) }), p.id);
        }
      } else if (this.rng.chance(0.0006)) {
        const p = this.pickWeighted(s, { GB: 0.1, DEF: 3, MIL: 2, ATT: 1 });
        if (p) this.sendOff(s, side, p, m, false);
      }
    });
  }

  private sendOff(s: SideState, side: 0 | 1, p: Player, m: number, second: boolean): void {
    s.red.add(p.id);
    this.adjust(s, p.id, -1.5);
    const i = s.lineup.indexOf(p);
    if (i >= 0) s.lineup[i] = null;
    const texte = second ? `Deuxième jaune pour ${shortName(p)}, c'est l'expulsion !` : `CARTON ROUGE direct ! ${shortName(p)} est expulsé !`;
    this.push(m, 'rouge', side, texte, p.id);
    // un gardien expulsé est remplacé par un gardien du banc si possible
    if (i === 0) {
      const gb = s.bench.find((b) => b.position === 'GB');
      const victim = s.lineup.findIndex((x, idx) => idx > 0 && !!x);
      if (gb && s.subsLeft > 0 && victim > 0) {
        const out = s.lineup[victim] as Player;
        s.lineup[victim] = null;
        this.doSub(s, side, out, gb, m, 0);
      }
    }
  }

  private injuries(m: number): void {
    this.sides.forEach((s, i) => {
      if (!this.rng.chance(0.0011)) return;
      const p = this.pickWeighted(s, { GB: 0.3, DEF: 1, MIL: 1, ATT: 1 });
      if (!p) return;
      s.injured.add(p.id);
      this.push(m, 'blessure', i as 0 | 1, phrase(this.rng, 'blessure', { j: shortName(p) }), p.id);
      const repl = this.bestBenchFor(s, this.posOf(s, p));
      if (repl && s.subsLeft > 0) this.doSub(s, i as 0 | 1, p, repl, m);
      else {
        const idx = s.lineup.indexOf(p);
        if (idx >= 0) s.lineup[idx] = null;
      }
    });
  }

  private bestBenchFor(s: SideState, pos: Position): Player | undefined {
    const same = s.bench.filter((b) => b.position === pos);
    const pool = same.length > 0 ? same : s.bench.filter((b) => b.position !== 'GB' || pos === 'GB');
    return pool.sort((x, y) => y.attrs[keyAttr(pos)] - x.attrs[keyAttr(pos)])[0];
  }

  private aiSubs(m: number): void {
    if (m < 58 || m > 85) return;
    this.sides.forEach((s, i) => {
      if (s.input.controlled || s.subsLeft <= 0 || !this.rng.chance(0.12)) return;
      const tired = this.onPitch(s)
        .filter((p) => this.posOf(s, p) !== 'GB')
        .sort((x, y) => (s.energy.get(x.id) ?? 1) - (s.energy.get(y.id) ?? 1))[0];
      if (!tired || (s.energy.get(tired.id) ?? 1) > 0.72) return;
      const repl = this.bestBenchFor(s, this.posOf(s, tired));
      if (repl) this.doSub(s, i as 0 | 1, tired, repl, m);
    });
  }

  private doSub(s: SideState, side: 0 | 1, out: Player, inn: Player, m: number, forceSlot?: number): void {
    const idx = forceSlot ?? s.lineup.indexOf(out);
    if (idx < 0 || s.subsLeft <= 0) return;
    s.lineup[idx] = inn;
    s.bench = s.bench.filter((b) => b.id !== inn.id);
    s.subsLeft--;
    this.enter(s, inn);
    this.push(m, 'remplacement', side, phrase(this.rng, 'remplacement', { j: shortName(inn), k: shortName(out) }), inn.id, out.id);
  }

  /** Changement demandé par le joueur humain. */
  substitute(side: 0 | 1, outId: number, inId: number): boolean {
    const s = this.sides[side];
    const out = s.lineup.find((p) => p?.id === outId);
    const inn = s.bench.find((p) => p.id === inId);
    if (!out || !inn || s.subsLeft <= 0 || this.finished) return false;
    this.doSub(s, side, out, inn, this.minute);
    this.refresh();
    return true;
  }

  setTactics(side: 0 | 1, t: Partial<Pick<Tactics, 'mentalite' | 'pressing'>>): void {
    const s = this.sides[side];
    s.input = { ...s.input, tactics: { ...s.input.tactics, ...t } };
    this.refresh();
  }

  energyOf(side: 0 | 1, pid: number): number {
    return this.sides[side].energy.get(pid) ?? 1;
  }

  private finish(): void {
    const [h, a] = this.sides;
    if (this.opts.knockout && h.goals === a.goals) this.shootout();
    const winner = h.goals > a.goals || (this.tab && this.tab.h > this.tab.a) ? 0 : h.goals < a.goals || this.tab ? 1 : -1;
    this.sides.forEach((s, i) => {
      const bonus = winner === -1 ? 0 : winner === i ? 0.3 : -0.2;
      for (const id of s.played) this.adjust(s, id, bonus);
      if (s.lineup[0] && (i === 0 ? a.goals : h.goals) === 0) this.adjust(s, s.lineup[0].id, 0.5);
    });
    this.finished = true;
    const tabTxt = this.tab ? ` (${this.tab.h}-${this.tab.a} aux tirs au but)` : '';
    this.push(this.minute, 'fin', 0, `Coup de sifflet final : ${h.input.nom} ${h.goals} - ${a.goals} ${a.input.nom}${tabTxt}.`);
  }

  private shootout(): void {
    const kick = (s: SideState, opp: SideState, n: number): boolean => {
      const takers = this.onPitch(s).sort((x, y) => y.attrs.finition - x.attrs.finition);
      const t = takers[n % Math.max(1, takers.length)];
      const gk = opp.lineup[0];
      const p = clamp(0.74 + ((t?.attrs.finition ?? 50) - (gk?.attrs.gardien ?? 40)) / 250, 0.55, 0.92);
      return this.rng.chance(p);
    };
    const [h, a] = this.sides;
    let hs = 0;
    let as = 0;
    for (let n = 0; n < 30; n++) {
      if (kick(h, a, n)) hs++;
      if (kick(a, h, n)) as++;
      if (n >= 4 && hs !== as) break;
    }
    this.tab = { h: hs, a: as };
    this.push(this.minute, 'tab', hs > as ? 0 : 1, `Tirs au but : ${hs}-${as} ! ${hs > as ? h.input.nom : a.input.nom} se qualifie.`);
  }

  /** Simule jusqu'au bout (matchs des autres clubs). */
  runToEnd(): this {
    while (!this.finished) this.step();
    return this;
  }
}

export function keyAttr(pos: Position): 'gardien' | 'defense' | 'passe' | 'finition' {
  return pos === 'GB' ? 'gardien' : pos === 'DEF' ? 'defense' : pos === 'MIL' ? 'passe' : 'finition';
}
