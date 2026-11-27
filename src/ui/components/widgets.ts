import type { Player, Position } from '../../core/types';
import { overall, shortName } from '../../engine/players';
import { h } from '../dom';

export const POS_LABEL: Record<Position, string> = { GB: 'Gardien', DEF: 'Défenseur', MIL: 'Milieu', ATT: 'Attaquant' };

export function ratingClass(v: number): string {
  if (v >= 80) return 'r-elite';
  if (v >= 70) return 'r-bon';
  if (v >= 60) return 'r-moyen';
  if (v >= 50) return 'r-faible';
  return 'r-bas';
}

export const rating = (v: number, big = false): HTMLElement =>
  h('span', { class: `rating ${ratingClass(v)}${big ? ' rating--big' : ''}` }, String(Math.round(v)));

export const posTag = (p: Position): HTMLElement => h('span', { class: `pos pos--${p}` }, p);

export function bar(value: number, max = 100, tone?: string): HTMLElement {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const t = tone ?? (pct >= 75 ? 'bon' : pct >= 45 ? 'moyen' : 'mauvais');
  return h('span', { class: `bar bar--${t}` }, h('span', { class: 'bar__fill', style: `width:${pct}%` }));
}

/** Estimation du potentiel en étoiles (le chiffre exact reste caché). */
export function stars(p: Player): HTMLElement {
  const est = Math.round(((p.potentiel - 40) / 55) * 10) / 2; // 0..5
  const n = Math.max(0.5, Math.min(5, Math.round(est * 2) / 2));
  const full = Math.floor(n);
  const half = n - full >= 0.5;
  return h('span', { class: 'stars', 'aria-label': `Potentiel ${n} sur 5` }, '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(5 - full - (half ? 1 : 0)));
}

export function moodIcon(m: number): string {
  if (m >= 75) return '😄';
  if (m >= 55) return '🙂';
  if (m >= 35) return '😐';
  return '😠';
}

export function statusTags(p: Player): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (p.blessure > 0) out.push(h('span', { class: 'tag tag--rouge', title: 'Blessé' }, `✚ ${p.blessure}j`));
  if (p.suspension > 0) out.push(h('span', { class: 'tag tag--rouge', title: 'Suspendu' }, `■ ${p.suspension}j`));
  if (p.aVendre) out.push(h('span', { class: 'tag tag--or' }, 'À vendre'));
  if (p.contrat <= 1 && p.clubId !== null) out.push(h('span', { class: 'tag' }, 'Fin de contrat'));
  return out;
}

export function playerLine(p: Player, onclick?: () => void, extra?: HTMLElement | string): HTMLElement {
  return h('button', { class: 'pline', onclick, 'data-player': String(p.id) },
    h('span', { class: 'pline__num' }, p.numero > 0 ? String(p.numero) : '–'),
    posTag(p.position),
    h('span', { class: 'pline__name' }, h('strong', null, shortName(p)), h('small', null, `${p.age} ans`), ...statusTags(p)),
    h('span', { class: 'pline__forme' }, bar(p.forme)),
    extra ? h('span', { class: 'pline__extra' }, extra) : null,
    rating(overall(p)),
  );
}

/** Bandeau illustré : peinture si disponible, sinon dégradé peint en CSS. */
export function hero(art: string, title: string, subtitle?: string | HTMLElement, extra?: HTMLElement): HTMLElement {
  return h('header', { class: `hero hero--${art}` },
    h('div', { class: 'hero__art', style: `background-image:url(art/${art}.webp), var(--fallback)` }),
    h('div', { class: 'hero__shade' }),
    h('div', { class: 'hero__text' },
      h('h1', { class: 'hero__title' }, title),
      subtitle ? h('p', { class: 'hero__sub' }, subtitle) : null,
      extra ?? null,
    ),
  );
}

export function segmented<T extends string>(options: { id: T; libelle: string }[], current: T, onChange: (v: T) => void, testid?: string): HTMLElement {
  return h('div', { class: 'seg', role: 'tablist', 'data-testid': testid },
    ...options.map((o) => h('button', {
      class: `seg__btn${o.id === current ? ' is-on' : ''}`, role: 'tab', 'aria-selected': o.id === current ? 'true' : 'false',
      'data-value': o.id, onclick: () => onChange(o.id),
    }, o.libelle)),
  );
}

export function formPills(forme: ('V' | 'N' | 'D')[]): HTMLElement {
  return h('span', { class: 'formpills' }, ...forme.map((f) => h('i', { class: `fp fp--${f}` }, f)));
}

export const empty = (msg: string): HTMLElement => h('p', { class: 'empty' }, msg);
