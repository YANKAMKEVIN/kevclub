import type { ClubDef } from '../../core/types';
import { svg } from '../dom';

const cache = new Map<string, string>();

/** Écusson vectoriel généré à partir des couleurs et du motif du club. */
export function crestMarkup(c: Pick<ClubDef, 'id' | 'court' | 'couleurs' | 'motif'>, size = 40): string {
  const key = `${c.id}-${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [a, b] = c.couleurs;
  const clip = `cl${c.id}`;
  const shield = 'M50 4 L92 16 L92 52 C92 78 72 94 50 102 C28 94 8 78 8 52 L8 16 Z';
  let pattern = '';
  switch (c.motif) {
    case 'bande': pattern = `<rect x="38" y="0" width="24" height="110" fill="${b}"/>`; break;
    case 'rayures': pattern = [14, 38, 62].map((x) => `<rect x="${x}" y="0" width="12" height="110" fill="${b}"/>`).join(''); break;
    case 'chevron': pattern = `<path d="M0 40 L50 70 L100 40 L100 60 L50 90 L0 60 Z" fill="${b}"/>`; break;
    case 'quartiers': pattern = `<rect x="50" y="0" width="50" height="55" fill="${b}"/><rect x="0" y="55" width="50" height="55" fill="${b}"/>`; break;
    case 'croix': pattern = `<rect x="42" y="0" width="16" height="110" fill="${b}"/><rect x="0" y="40" width="100" height="16" fill="${b}"/>`; break;
    case 'etoile': pattern = `<path d="M50 26 L57 44 L76 45 L61 57 L66 76 L50 65 L34 76 L39 57 L24 45 L43 44 Z" fill="${b}"/>`; break;
    default: pattern = `<rect x="0" y="0" width="100" height="22" fill="${b}"/>`;
  }
  const textColor = c.motif === 'etoile' || c.motif === 'plein' ? b : a;
  const label = c.motif === 'etoile' ? '' : `<rect x="20" y="70" width="60" height="20" rx="3" fill="${c.motif === 'bande' || c.motif === 'croix' ? a : b}" opacity=".95"/><text x="50" y="85" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="15" letter-spacing="1" fill="${c.motif === 'bande' || c.motif === 'croix' ? b : textColor}">${c.court}</text>`;
  const out = `<svg class="crest" viewBox="0 0 100 106" width="${size}" height="${Math.round(size * 1.06)}" aria-hidden="true">
<defs><clipPath id="${clip}"><path d="${shield}"/></clipPath></defs>
<g clip-path="url(#${clip})"><rect width="100" height="110" fill="${a}"/>${pattern}${label}</g>
<path d="${shield}" fill="none" stroke="#0d1a14" stroke-width="5"/><path d="${shield}" fill="none" stroke="#f3ead7" stroke-width="1.6" opacity=".55" transform="translate(50 53) scale(.9) translate(-50 -53)"/>
</svg>`;
  cache.set(key, out);
  return out;
}

export const crest = (c: Pick<ClubDef, 'id' | 'court' | 'couleurs' | 'motif'>, size = 40): SVGElement => svg(crestMarkup(c, size));
