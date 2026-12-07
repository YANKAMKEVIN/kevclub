// Habillage « journal sportif » (version 1.5) : le fil des affiches et les règles de la une.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { affichesDuBandeau } from '../src/ui/components/bandeau';
import { CLUB_DEFS, DIVISION_NAMES } from '../src/data/clubs';

const lire = (f: string): string => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const journal = lire('ui/journal.css');

describe('bandeau des affiches', () => {
  it('chaque ligue a son titre, puis ses clubs deux par deux', () => {
    const a = affichesDuBandeau();
    expect(a[0]).toBe(DIVISION_NAMES[1]);
    expect(a[7]).toBe(DIVISION_NAMES[2]);
    expect(a).toHaveLength(14);
    expect(a[1]).toBe(`${CLUB_DEFS[0]!.court} – ${CLUB_DEFS[1]!.court}`);
    // chaque club paraît une seule fois
    const clubs = a.filter((x) => x.includes('–')).flatMap((x) => x.split(' – '));
    expect(new Set(clubs).size).toBe(CLUB_DEFS.length);
  });
  it('une ligue impaire ne laisse pas de club seul à l\'affiche', () => {
    const a = affichesDuBandeau(CLUB_DEFS.slice(0, 6), 3);
    expect(a).toEqual([DIVISION_NAMES[1], `${CLUB_DEFS[0]!.court} – ${CLUB_DEFS[1]!.court}`, DIVISION_NAMES[2], `${CLUB_DEFS[3]!.court} – ${CLUB_DEFS[4]!.court}`]);
  });
});

describe('la une : vocabulaire et mouvement', () => {
  it('le verbe du jeu est « Coup d\'envoi », plus « Jouer »', () => {
    const titre = lire('ui/screens/title.ts');
    const bureau = lire('ui/screens/office.ts');
    expect(titre).toContain("'Coup d\\'envoi'");
    expect(bureau).toContain("'Coup d\\'envoi ▸'");
    expect(`${titre}\n${bureau}`).not.toMatch(/'(▶ )?Jouer( en direct)?'/);
  });
  it('le fil défile en boucle, et s\'arrête en mouvement réduit', () => {
    expect(journal).toMatch(/\.bandeau__defile \{[^}]*animation: bandeau-defile \d+s linear infinite/);
    expect(journal).toMatch(/@keyframes bandeau-defile \{ to \{ transform: translateX\(-50%\); \} \}/);
    const reduit = journal.slice(journal.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduit).toMatch(/\.bandeau__defile \{ animation: none; transform: none; \}/);
  });
  it('plus de composants génériques : ni pilule dorée, ni bulle, ni pastille ronde au HUD', () => {
    for (const sel of ['btn--primary', 'btn--ghost', 'guide-consigne', 'topbar__money', 'sb__toi', 'pitch-live', 'ctrl', 'sb']) {
      const regle = journal.match(new RegExp(`(?:^|\\n)\\.${sel} \\{([^}]*)\\}`));
      expect(regle, sel).not.toBeNull();
      expect(regle![1], sel).toMatch(/border-radius: 0/);
    }
    expect(journal).not.toMatch(/linear-gradient/);
  });
});
