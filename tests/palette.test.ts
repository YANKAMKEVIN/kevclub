import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Deficiency, type Rgb, contrast, deltaE, hex, simulate } from './support/vision';

const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');
const grille = readFileSync(new URL('../src/ui/grille.css', import.meta.url), 'utf8');
const journal = readFileSync(new URL('../src/ui/journal.css', import.meta.url), 'utf8');
const jeton = (feuille: string, name: string): Rgb => {
  const m = feuille.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
/** Fond déclaré pour un sélecteur simple (« .pos--GB »). */
const fond = (selecteur: string): Rgb => {
  const m = css.match(new RegExp(`${selecteur.replace(/[.-]/g, '\\$&')} \\{ background: (#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`fond introuvable : ${selecteur}`);
  return hex(m[1]!);
};
/** Une couleur à demi transparente posée sur un fond. */
const sur = (c: Rgb, a: number, bg: Rgb): Rgb => c.map((v, i) => Math.round(v * a + bg[i]! * (1 - a))) as Rgb;
const BLANC: Rgb = [255, 255, 255];
const DALTONISMES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];
const distincts = (noms: string[], couleurs: Rgb[]): void => {
  for (const d of DALTONISMES) {
    for (let i = 0; i < couleurs.length; i++) {
      for (let j = i + 1; j < couleurs.length; j++) {
        expect(deltaE(simulate(couleurs[i]!, d), simulate(couleurs[j]!, d)), `${noms[i]} / ${noms[j]} en ${d}`).toBeGreaterThanOrEqual(10);
      }
    }
  }
};

describe('palette : lisibilité (4,5:1 au moins)', () => {
  it('encres sur le papier crème', () => {
    for (const bg of ['paper', 'paper-2'] as const) {
      for (const fg of ['ink', 'ink-soft', 'gold-ink', 'red-ink', 'ok-ink'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('papier crème et non blanc pur, encre et non noir pur', () => {
    expect(css).not.toMatch(/--paper:\s*#fff(fff)?\b/i);
    expect(css).not.toMatch(/--ink:\s*#000(000)?\b/i);
  });
  it('textes clairs sur la nuit et sur les cartes sombres', () => {
    const carte = sur(BLANC, 0.055, token('night'));
    for (const bg of [token('night'), token('night-2'), carte]) {
      for (const fg of ['chalk', 'paper', 'gold-2', 'ok-light', 'warn-light', 'bad-light'] as const) {
        expect(contrast(token(fg), bg), fg).toBeGreaterThanOrEqual(4.5);
      }
      // textes estompés (.muted à 65 %, onglets à 60 %)
      expect(contrast(sur(token('chalk'), 0.6, bg), bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('bouton d\'action : la manchette, encre sur le jaune de une, une seule couleur d\'action', () => {
    const une = jeton(journal, 'une');
    expect(contrast(jeton(journal, 'une-encre'), une), 'manchette').toBeGreaterThanOrEqual(4.5);
    expect(contrast(jeton(journal, 'une-encre'), jeton(journal, 'une-blanc')), 'brève').toBeGreaterThanOrEqual(4.5);
    expect(contrast(jeton(journal, 'une-blanc'), jeton(journal, 'une-rouge')), 'bandeau Flash, Toi, Direct').toBeGreaterThanOrEqual(4.5);
    // aplat jaune, coins droits : plus de dégradé doré en pilule
    const manchette = journal.match(/\.btn--primary \{([^}]*)\}/)![1]!;
    expect(manchette).toMatch(/background: var\(--une\)/);
    expect(manchette).toMatch(/border-radius: 0/);
  });
  it('texte blanc sur les pastilles de poste et de forme', () => {
    for (const s of ['.pos--GB', '.pos--DEF', '.pos--MIL', '.pos--ATT', '.fp--V', '.fp--N']) {
      expect(contrast(BLANC, fond(s)), s).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(BLANC, token('bad')), 'fp--D').toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('chalk'), token('red')), 'btn--danger').toBeGreaterThanOrEqual(4.5);
  });
});

describe('palette : daltonisme (ΔE ≥ 10 entre deux couleurs qui portent une règle)', () => {
  it('bon / moyen / mauvais, sur la nuit', () => {
    distincts(['bon', 'moyen', 'mauvais'], [token('ok-light'), token('warn-light'), token('bad-light')]);
  });
  it('bon / mauvais, sur le papier', () => {
    distincts(['bon', 'mauvais'], [token('ok-ink'), token('red-ink')]);
  });
  it('victoire / nul / défaite (pastilles de forme)', () => {
    distincts(['V', 'N', 'D'], [fond('.fp--V'), fond('.fp--N'), token('bad')]);
  });
  it('les quatre postes', () => {
    distincts(['GB', 'DEF', 'MIL', 'ATT'], [fond('.pos--GB'), fond('.pos--DEF'), fond('.pos--MIL'), fond('.pos--ATT')]);
  });
  it('zones du classement (titre, montée, relégation) et jauges', () => {
    distincts(['titre', 'montée', 'relégation'], [token('gold'), token('ok'), token('bad')]);
    distincts(['jauge bonne', 'jauge moyenne', 'jauge mauvaise'], [hex('#6cc56a'), hex('#e3b341'), hex('#e0573f')]);
    distincts(['nous', 'eux'], [token('gold-2'), token('red')]);
  });
});

describe('jamais la couleur seule', () => {
  const lire = (f: string): string => readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8');
  it('classement : un signe par zone, repris dans la légende', () => {
    const src = lire('screens/competitions.ts');
    for (const signe of ['★', '▲', '▼']) expect(src.split(signe).length).toBeGreaterThanOrEqual(3);
  });
  it('verdict : un signe par issue ; nouvelles : flèche ; joueur hors de son poste : ≠', () => {
    expect(lire('components/verdict.ts')).toContain("{ victoire: '★', nul: '=', defaite: '✘' }");
    expect(css).toContain(".news--bon strong::before { content: '▲ '");
    expect(css).toContain(".news--mauvais strong::before { content: '▼ '");
    expect(lire('screens/tactics.ts')).toContain("off ? '≠ ' : ''");
  });
  it('pastilles de forme et de poste : toujours une lettre', () => {
    const w = lire('components/widgets.ts');
    expect(w).toContain('h(\'i\', { class: `fp fp--${f}` }, f)');
    expect(w).toContain('h(\'span\', { class: `pos pos--${p}` }, p)');
  });
});

describe('mouvement', () => {
  it('la file avance de 300 ms par rang et la main ne prend aucun toucher', () => {
    expect(grille).toMatch(/\.file \{[^}]*animation-delay: calc\(var\(--i, 0\) \* 0\.3s\)/);
    expect(grille).toMatch(/\.guide-main \{[^}]*pointer-events: none/);
    expect(css).toContain('@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }');
  });
  it('le reste s\'assombrit avec filter, jamais avec opacity', () => {
    expect(grille).toMatch(/\[data-guide-etape\] > :not\(\.guide-zone\) \{ filter: brightness/);
  });
});
