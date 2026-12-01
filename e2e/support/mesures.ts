/**
 * Mesures de la grille dans la page : contraste réel des textes (pixels du fond, alpha composé)
 * et taille des cibles tactiles.
 */
import type { Locator, Page } from '@playwright/test';
import sharp from 'sharp';

type Rgb = [number, number, number];

const lin = (v: number): number => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = (c: Rgb): number => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export function contraste(a: Rgb, b: Rgb): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export interface TexteMesure { quoi: string; texte: string; ratio: number }

interface TexteVu { quoi: string; texte: string; couleur: Rgb; alpha: number; boites: [number, number, number, number][] }

/** Hors mesure : écussons (logos), numéros de maillot cernés de sombre, commandes inactives, cible sous la main. */
const HORS_MESURE = '[disabled], .visually-hidden, option, svg, .token__shirt, .pcard__shirt, .guide-cible';

/**
 * Contraste de chaque texte visible (dans la fiche ouverte s'il y en a une, sinon dans la page).
 * Le fond est lu dans une capture où le texte est rendu transparent : dégradés, peintures et voiles
 * sont donc pris tels qu'affichés. La couleur du texte est composée avec son alpha et ses opacités.
 * Renvoie les textes du moins lisible au plus lisible.
 */
export async function contrastes(page: Page): Promise<TexteMesure[]> {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  const vp = page.viewportSize()!;
  const haut = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, innerHeight));
  if (haut > vp.height) await page.setViewportSize({ width: vp.width, height: Math.min(haut, 6000) });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const textes = await page.evaluate((hors): TexteVu[] => {
    const racine = document.querySelector('.backdrop') ?? document.body;
    const out: TexteVu[] = [];
    const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    while (marcheur.nextNode()) {
      const noeud = marcheur.currentNode;
      const contenu = (noeud.textContent ?? '').trim();
      const el = noeud.parentElement;
      if (!contenu || !el || el.closest(hors)) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      let opacite = 1;
      for (let e: Element | null = el; e; e = e.parentElement) opacite *= Number(getComputedStyle(e).opacity);
      const range = document.createRange();
      range.selectNodeContents(noeud);
      const boites = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1).map((r): [number, number, number, number] => [r.left, r.top, r.width, r.height]);
      if (opacite === 0 || boites.length === 0) continue;
      const c = (cs.color.match(/[\d.]+/g) ?? []).map(Number);
      out.push({ quoi: `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`, texte: contenu.slice(0, 24), couleur: [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0], alpha: (c[3] ?? 1) * opacite, boites });
    }
    return out;
  }, HORS_MESURE);
  const style = await page.addStyleTag({ content: '*, *::before, *::after, ::placeholder { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important; animation: none !important; transition: none !important; }' });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const png = await page.screenshot({ scale: 'css' });
  await style.evaluate((e) => (e as HTMLElement).remove());
  await page.setViewportSize(vp);
  await page.evaluate(() => scrollTo(0, 0));
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const pixel = (x: number, y: number): Rgb => { const i = (Math.floor(y) * info.width + Math.floor(x)) * info.channels; return [data[i]!, data[i + 1]!, data[i + 2]!]; };
  const mesures: TexteMesure[] = [];
  for (const t of textes) {
    const ratios: number[] = [];
    for (const [x, y, w, h] of t.boites) {
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 4; j++) {
          const sx = x + (w * (i + 0.5)) / 6;
          const sy = y + (h * (j + 0.5)) / 4;
          if (sx < 0 || sy < 0 || sx >= info.width || sy >= info.height) continue;
          const fond = pixel(sx, sy);
          const encre = t.couleur.map((c, k) => c * t.alpha + fond[k]! * (1 - t.alpha)) as Rgb;
          ratios.push(contraste(encre, fond));
        }
      }
    }
    if (ratios.length === 0) continue;
    ratios.sort((a, b) => a - b);
    // 10e centile : on ignore le grain du papier, pas une zone de fond trop claire
    mesures.push({ quoi: t.quoi, texte: t.texte, ratio: ratios[Math.floor(ratios.length * 0.1)]! });
  }
  return mesures.sort((a, b) => a.ratio - b.ratio);
}

export interface CibleMesure { quoi: string; largeur: number; hauteur: number }

/** Cibles tactiles visibles de moins de 44 × 44 px (une case à cocher compte avec son libellé). */
export function petitesCibles(page: Page): Promise<CibleMesure[]> {
  return page.evaluate(() => {
    const racine = document.querySelector('.backdrop') ?? document.body;
    const out: CibleMesure[] = [];
    for (const el of racine.querySelectorAll('button, a, input:not(.visually-hidden), select, [role=button], label.check')) {
      const etiquette = el.closest('label.check');
      if (etiquette && etiquette !== el) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.width < 43.5 || r.height < 43.5) out.push({ quoi: `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} « ${(el.textContent ?? '').slice(0, 16)} »`, largeur: Math.round(r.width), hauteur: Math.round(r.height) });
    }
    return out;
  });
}

/** Attend que l'élément ne bouge plus (fin de tiroir, de fenêtre ou de file), puis renvoie sa boîte. */
export async function boiteStable(cible: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  await cible.scrollIntoViewIfNeeded();
  let avant = await cible.boundingBox();
  for (let i = 0; i < 80; i++) {
    await cible.page().waitForTimeout(100);
    const apres = await cible.boundingBox();
    const anime = await cible.evaluate((e) => {
      const actives: Animation[] = [];
      for (let n: Element | null = e; n; n = n.parentElement) actives.push(...n.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity));
      return actives.length > 0;
    });
    if (!anime && avant && apres && avant.x === apres.x && avant.y === apres.y && avant.width === apres.width && avant.height === apres.height) return apres;
    avant = apres;
  }
  throw new Error('la cible ne se stabilise pas');
}

/** Un vrai toucher au centre de la cible, une fois les animations d'entrée finies. */
export async function toucher(cible: Locator): Promise<void> {
  let b = await boiteStable(cible);
  const dessus = (): Promise<boolean> => cible.evaluate((e, [x, y]) => { const vu = document.elementFromPoint(x!, y!); return !!vu && (e === vu || e.contains(vu)); }, [b.x + b.width / 2, b.y + b.height / 2]);
  if (!(await dessus())) {
    // cachée par une barre fixe (onglets, fiche du bas) : on la ramène au milieu de l'écran, comme le ferait le pouce
    await cible.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    b = await boiteStable(cible);
    if (!(await dessus())) throw new Error(`la cible est recouverte par ${await cible.evaluate((e, [x, y]) => { const vu = document.elementFromPoint(x!, y!); return `${vu?.tagName}.${vu?.getAttribute('class')} @ ${x},${y} / ${innerWidth}×${innerHeight} / ${JSON.stringify(e.getBoundingClientRect())}`; }, [b.x + b.width / 2, b.y + b.height / 2])} : le toucher tomberait à côté`);
  }
  await cible.page().touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}
