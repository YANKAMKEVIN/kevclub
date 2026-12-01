/**
 * Main fantôme du premier lancement. Elle se pose sur la cible que désigne le module pur
 * `engine/guide`, éclaire sa zone et laisse passer les touchers (pointer-events: none).
 */
import { cibleGuide, CONSIGNES } from '../../engine/guide';
import { userFixture } from '../../engine/season';
import { h, svg } from '../dom';
import { store } from '../store';
import { sheetOpen } from './overlay';

const MAIN = `<svg class="guide-main" data-testid="guide-main" viewBox="0 0 48 54" width="48" height="54" aria-hidden="true">
<path d="M18 3c-2.2 0-4 1.8-4 4v21l-3.4-3.2c-1.600-1.500-4.100-1.400-5.600.2-1.400 1.500-1.400 3.800-.1 5.400l9.600 12.700C17 47.300 21 49.500 25.500 49.500H32c6.600 0 12-5.400 12-12V25.500c0-2.200-1.800-4-4-4-1 0-1.900.4-2.600 1-.5-1.700-2.100-3-3.900-3-1.100 0-2.100.5-2.900 1.200-.6-1.900-2.200-3.200-4.100-3.200-.9 0-1.800.3-2.500.8V7c0-2.200-1.800-4-4-4z" fill="#fbf7ee" stroke="#1b2430" stroke-width="2.600" stroke-linejoin="round"/>
<path d="M24 19v8M30.600 21.500v6M37.400 24v4" stroke="#1b2430" stroke-width="2" stroke-linecap="round" opacity=".45"/>
</svg>`;

function retirer(): void {
  document.querySelectorAll('.guide-main, .guide-consigne').forEach((e) => e.remove());
  document.querySelectorAll('.guide-cible').forEach((e) => e.classList.remove('guide-cible'));
  document.querySelectorAll('.guide-zone').forEach((e) => e.classList.remove('guide-zone'));
  document.querySelectorAll('[data-guide-etape]').forEach((e) => e.removeAttribute('data-guide-etape'));
}

/** À appeler après chaque affichage : pose la main sur la cible du moment, ou la retire. */
export function poserGuide(): void {
  retirer();
  const g = store.game;
  const cible = cibleGuide({
    fait: store.profil.guideFait,
    ecran: store.screen,
    onglet: store.tab,
    fiche: sheetOpen(),
    clubChoisi: !!document.querySelector('.pick__club.is-on'),
    phase: g ? g.phase : null,
    matchAJouer: !!g && g.phase === 'saison' && !!userFixture(g),
  });
  if (!cible) return;
  const el = document.querySelector<HTMLElement>(`[data-guide="${cible}"]`);
  if (!el) return;
  el.classList.add('guide-cible');
  el.appendChild(svg(MAIN));
  const cadre = el.closest('.screen, .pick');
  if (!cadre) return;
  cadre.setAttribute('data-guide-etape', cible);
  for (const zone of Array.from(cadre.children)) {
    if (!zone.contains(el)) continue;
    zone.classList.add('guide-zone');
    zone.insertBefore(h('p', { class: 'guide-consigne', 'data-testid': 'guide-consigne' }, CONSIGNES[cible]), zone.firstChild);
  }
}
