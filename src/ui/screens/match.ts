import type { GameState } from '../../core/types';
import { clubById } from '../../engine/game';
import type { MatchEvent, MatchSim } from '../../engine/match';
import { shortName } from '../../engine/players';
import { createSim, playSlot, prepareSlot, userFixture } from '../../engine/season';
import { MENTALITES, PRESSINGS } from '../../engine/tactics';
import { roar, whistle } from '../audio';
import { crest } from '../components/crest';
import { closeSheet, openSheet, toast } from '../components/overlay';
import { afficheMatch, carteVerdict, verdictDuDirect } from '../components/verdict';
import { bar, posTag, segmented } from '../components/widgets';
import { h } from '../dom';
import { store } from '../store';
import { showDayResults } from './office';
import { kitColors, PitchRenderer } from './pitch-renderer';

const ICONS: Partial<Record<MatchEvent['type'], string>> = {
  but: '⚽', arret: '🧤', rate: '↗', jaune: '🟨', rouge: '🟥', blessure: '✚', remplacement: '⇄', 'mi-temps': '⏸', fin: '🏁', tab: '🎯', 'coup-envoi': '▶',
};

let stopLoop: (() => void) | null = null;

/** Commandes du match en direct, pour le bouton retour du téléphone (voir native/retour.ts). */
export const matchCtl = {
  etat: (): 'cours' | 'pause' | 'fini' => 'fini',
  basculer: (): void => {},
  terminer: (): void => {},
};

export function matchScreen(): HTMLElement {
  stopLoop?.();
  const g = store.game as GameState;
  prepareSlot(g);
  const f = userFixture(g);
  if (!f) {
    queueMicrotask(() => store.go('jeu', 'bureau'));
    return h('div');
  }
  const sim = createSim(g, f);
  const me: 0 | 1 = f.home === g.clubId ? 0 : 1;
  const home = clubById(g, f.home);
  const away = clubById(g, f.away);
  let paused = false;
  let speed = store.settings.vitesse;
  let hold = 0;

  const score = h('div', { class: 'sb__score', 'data-testid': 'score' }, '0 - 0');
  const minute = h('div', { class: 'sb__min', 'data-testid': 'minute' }, "0'");
  const stats = h('div', { class: 'mstats' });
  const feed = h('ol', { class: 'feed', 'data-testid': 'commentaires' });
  const canvas = h('canvas', { class: 'pitch-canvas', 'aria-label': 'Terrain en direct' });
  const banner = h('div', { class: 'goal-banner', 'aria-live': 'polite' });
  const togglePause = (): void => {
    paused = !paused;
    pauseBtn.textContent = paused ? '▶' : '⏸';
  };
  const pauseBtn = h('button', { class: 'ctrl', 'aria-label': 'Pause', 'data-testid': 'pause-match', onclick: () => togglePause() }, '⏸');
  const speedBtn = h('button', { class: 'ctrl', 'data-testid': 'vitesse', onclick: () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; speedBtn.textContent = `×${speed}`; } }, `×${speed}`);
  const endBtn = h('button', { class: 'ctrl ctrl--wide', 'data-testid': 'fin-match', onclick: () => finishNow() }, 'Fin ⏭');
  const doneBtn = h('button', { class: 'btn btn--primary btn--xl hidden', 'data-testid': 'terminer', onclick: () => leave() }, 'Résultats de la journée ▸');

  const pushEvent = (e: MatchEvent): void => {
    
    const mine = e.side === me && e.type !== 'mi-temps' && e.type !== 'fin' && e.type !== 'coup-envoi';
    feed.prepend(h('li', { class: `ev ev--${e.type}${mine ? ' ev--mine' : ''}` }, h('b', null, `${e.minute}'`), h('span', { class: 'ev__icon' }, ICONS[e.type] ?? '•'), h('span', null, e.texte)));
    while (feed.children.length > 40) feed.lastElementChild?.remove();
    if (e.type === 'but') {
      renderer.flash = 1;
      roar(e.side === me ? 1.2 : 0.6);
      banner.textContent = e.side === me ? 'BUT !' : 'But adverse…';
      banner.className = `goal-banner is-on ${e.side === me ? 'is-mine' : 'is-them'}`;
      hold = 1300;
      setTimeout(() => { banner.className = 'goal-banner'; }, 1500);
    } else if (e.type === 'mi-temps' || e.type === 'coup-envoi') whistle(false);
    else if (e.type === 'fin') whistle(true);
    else if (e.type === 'rouge') toast(e.texte, 'mauvais');
  };

  const refreshHud = (): void => {
    const [hs, as] = sim.sides;
    score.textContent = `${hs.goals} - ${as.goals}`;
    minute.textContent = sim.finished ? 'Terminé' : `${sim.minute}'`;
    const pos = hs.possession + as.possession;
    const ph = pos > 0 ? Math.round((hs.possession / pos) * 100) : 50;
    stats.replaceChildren(
      h('div', null, h('b', null, `${ph}%`), h('small', null, 'Possession'), h('b', null, `${100 - ph}%`)),
      h('div', null, h('b', null, `${hs.shots} (${hs.onTarget})`), h('small', null, 'Tirs (cadrés)'), h('b', null, `${as.shots} (${as.onTarget})`)),
    );
  };

  const onFinished = (): void => {
    endBtn.classList.add('hidden');
    pauseBtn.classList.add('hidden');
    speedBtn.classList.add('hidden');
    controls.classList.add('hidden');
    refreshHud();
    if (doneBtn.classList.contains('hidden')) {
      doneBtn.classList.remove('hidden');
      // le verdict arrive en file ; le bouton pour continuer entre en dernier, mais reste touchable tout de suite
      const ancre = document.createComment('verdict');
      doneBtn.replaceWith(ancre);
      ancre.replaceWith(carteVerdict(verdictDuDirect(g, f, sim), afficheMatch(f), doneBtn));
    }
  };

  const finishNow = (): void => {
    while (!sim.finished) for (const e of sim.step()) pushEvent(e);
    hold = 0;
    onFinished();
  };

  const leave = (): void => {
    stopLoop?.();
    const slot = g.slot;
    store.commit((s) => { playSlot(s, sim); });
    store.go('jeu', 'bureau');
    showDayResults(g, slot);
  };

  const controls = h('div', { class: 'controls' }, pauseBtn, speedBtn,
    h('button', { class: 'ctrl ctrl--wide', 'data-testid': 'consignes', onclick: () => instructions(sim, me) }, 'Consignes'),
    h('button', { class: 'ctrl ctrl--wide', 'data-testid': 'changements', onclick: () => { paused = true; pauseBtn.textContent = '▶'; subs(sim, me, () => { paused = false; pauseBtn.textContent = '⏸'; }); } }, 'Changements'),
    endBtn);

  matchCtl.etat = () => (sim.finished ? 'fini' : paused ? 'pause' : 'cours');
  matchCtl.basculer = () => {
    if (!sim.finished) togglePause();
  };
  matchCtl.terminer = () => {
    if (sim.finished) leave();
  };

  const renderer = new PitchRenderer(canvas, sim, kitColors(home.couleurs, away.couleurs));
  for (const e of sim.events) pushEvent(e);
  refreshHud();

  let last = performance.now();
  let acc = 0;
  let raf = 0;
  const loop = (t: number): void => {
    const dt = Math.min(100, t - last);
    last = t;
    if (!paused && !sim.finished) {
      if (hold > 0) hold -= dt;
      else {
        acc += dt;
        const msPerMinute = 800 / speed;
        while (acc >= msPerMinute && !sim.finished && hold <= 0) {
          acc -= msPerMinute;
          for (const e of sim.step()) pushEvent(e);
          refreshHud();
        }
        if (sim.finished) onFinished();
      }
    }
    renderer.draw();
    raf = requestAnimationFrame(loop);
  };
  const onResize = (): void => renderer.resize();
  window.addEventListener('resize', onResize);
  stopLoop = () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', onResize);
    stopLoop = null;
  };
  requestAnimationFrame((t) => { last = t; renderer.resize(); loop(t); });

  return h('div', { class: 'match' },
    h('div', { class: 'match__bg', style: 'background-image:url(art/match.webp), var(--fallback)' }),
    h('header', { class: 'sb' },
      h('div', { class: 'sb__team' }, crest(home, 40), h('span', null, home.court)),
      h('div', { class: 'sb__mid' }, score, minute),
      h('div', { class: 'sb__team' }, crest(away, 40), h('span', null, away.court)),
    ),
    h('div', { class: 'pitch-wrap' }, canvas, banner),
    stats,
    controls,
    doneBtn,
    feed,
  );
}

function instructions(sim: MatchSim, me: 0 | 1): void {
  const t = sim.sides[me].input.tactics;
  openSheet('Consignes', () => h('div', null,
    h('p', { class: 'label' }, 'Mentalité'),
    segmented(MENTALITES, t.mentalite, (v) => { sim.setTactics(me, { mentalite: v }); closeSheet(); toast(`Consigne : ${MENTALITES.find((m) => m.id === v)?.libelle}`); }, 'live-mentalite'),
    h('p', { class: 'label' }, 'Pressing'),
    segmented(PRESSINGS, t.pressing, (v) => { sim.setTactics(me, { pressing: v }); closeSheet(); toast(`Pressing : ${PRESSINGS.find((m) => m.id === v)?.libelle}`); }, 'live-pressing'),
  ));
}

function subs(sim: MatchSim, me: 0 | 1, onClose: () => void): void {
  const side = sim.sides[me];
  let out: number | null = null;
  const render = (): HTMLElement => h('div', { class: 'subs', 'data-testid': 'panneau-changements' },
    h('p', { class: 'muted' }, `Changements restants : ${side.subsLeft}. Choisis le joueur qui sort, puis celui qui entre.`),
    h('h3', { class: 'group-title' }, 'Sur le terrain'),
    ...side.lineup.filter((p) => !!p).map((p) => h('button', { class: `bline${out === p!.id ? ' is-sel' : ''}`, 'data-out': String(p!.id), onclick: () => { out = p!.id; body.replaceChildren(render()); } },
      posTag(p!.position), h('span', { class: 'bline__name' }, shortName(p!)), bar(sim.energyOf(me, p!.id) * 100))),
    h('h3', { class: 'group-title' }, 'Banc'),
    ...side.bench.map((p) => h('button', { class: 'bline', 'data-in': String(p.id), disabled: out === null || side.subsLeft <= 0, onclick: () => {
      if (out !== null && sim.substitute(me, out, p.id)) { toast(`${shortName(p)} entre en jeu.`, 'bon'); out = null; }
      body.replaceChildren(render());
    } }, posTag(p.position), h('span', { class: 'bline__name' }, shortName(p)), bar(p.forme))),
    h('button', { class: 'btn btn--primary btn--block', onclick: () => { closeSheet(); onClose(); } }, 'Reprendre le match'),
  );
  const body = h('div', null, render());
  openSheet('Changements', body);
}
