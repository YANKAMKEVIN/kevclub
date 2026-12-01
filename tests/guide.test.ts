import { describe, expect, it } from 'vitest';
import { CLUB_DEFS, CLUBS_PER_DIVISION } from '../src/data/clubs';
import { cibleGuide, clubConseille, CONSIGNES, guideTermine, type EtatGuide } from '../src/engine/guide';
import { lireProfil, ecrireProfil, migrerProfil, PROFIL_KEY, PROFIL_VERSION } from '../src/save/profil';
import { MemStore } from './helpers';

const base: EtatGuide = { fait: false, ecran: 'titre', onglet: 'bureau', fiche: false, clubChoisi: false, phase: null, matchAJouer: false };

describe('guide du premier lancement', () => {
  it('rien à l\'accueil : le gros bouton suffit', () => {
    expect(cibleGuide(base)).toBeNull();
  });
  it('une étape à la fois : écusson, signature, saison, premier match', () => {
    expect(cibleGuide({ ...base, ecran: 'nouvelle' })).toBe('ecusson');
    expect(cibleGuide({ ...base, ecran: 'nouvelle', clubChoisi: true })).toBe('signer');
    expect(cibleGuide({ ...base, ecran: 'jeu', phase: 'preparation' })).toBe('lancer-saison');
    expect(cibleGuide({ ...base, ecran: 'jeu', phase: 'saison', matchAJouer: true })).toBe('jouer-direct');
  });
  it('la main se retire hors du bureau, sous une fiche, en match et sans match à jouer', () => {
    expect(cibleGuide({ ...base, ecran: 'jeu', phase: 'preparation', onglet: 'tactique' })).toBeNull();
    expect(cibleGuide({ ...base, ecran: 'jeu', phase: 'preparation', fiche: true })).toBeNull();
    expect(cibleGuide({ ...base, ecran: 'match', phase: 'saison', matchAJouer: true })).toBeNull();
    expect(cibleGuide({ ...base, ecran: 'jeu', phase: 'saison', matchAJouer: false })).toBeNull();
    expect(cibleGuide({ ...base, ecran: 'jeu', phase: 'bilan' })).toBeNull();
    expect(cibleGuide({ ...base, ecran: 'jeu', phase: 'limoge' })).toBeNull();
  });
  it('une fois le premier match lancé, plus rien, nulle part', () => {
    for (const ecran of ['titre', 'nouvelle', 'jeu', 'match'] as const) {
      for (const phase of [null, 'preparation', 'saison', 'bilan'] as const) {
        expect(cibleGuide({ ...base, fait: true, ecran, phase, matchAJouer: true, clubChoisi: true })).toBeNull();
      }
    }
    expect(guideTermine(false, true)).toBe(true);
    expect(guideTermine(true, false)).toBe(true);
    expect(guideTermine(false, false)).toBe(false);
  });
  it('chaque étape a une consigne courte, en une phrase', () => {
    for (const texte of Object.values(CONSIGNES)) {
      expect(texte.length).toBeGreaterThan(10);
      expect(texte.length).toBeLessThanOrEqual(48);
    }
  });
  it('l\'écusson conseillé est le favori de la seconde ligue', () => {
    const c = clubConseille(CLUB_DEFS, CLUBS_PER_DIVISION);
    expect(CLUB_DEFS.indexOf(c)).toBeGreaterThanOrEqual(CLUBS_PER_DIVISION);
    for (const autre of CLUB_DEFS.slice(CLUBS_PER_DIVISION)) expect(c.reputation).toBeGreaterThanOrEqual(autre.reputation);
    expect(clubConseille(CLUB_DEFS.slice(0, 3), 12).id).toBe(1);
  });
});

describe('profil versionné', () => {
  it('nouveau joueur : la main est due ; joueur d\'avant la 1.3 avec une carrière : non (migration v0)', () => {
    expect(migrerProfil(null, false)).toEqual({ version: PROFIL_VERSION, guideFait: false });
    expect(migrerProfil(null, true)).toEqual({ version: PROFIL_VERSION, guideFait: true });
  });
  it('aller-retour : le drapeau survit au rechargement et ne revient pas', () => {
    const store = new MemStore();
    expect(lireProfil(store, false).guideFait).toBe(false);
    ecrireProfil(store, { version: PROFIL_VERSION, guideFait: true });
    expect(lireProfil(store, false).guideFait).toBe(true);
    expect(JSON.parse(store.getItem(PROFIL_KEY)!)).toEqual({ version: 1, guideFait: true });
  });
  it('profil abîmé, d\'un autre format ou trop récent : jamais d\'erreur', () => {
    const store = new MemStore();
    store.setItem(PROFIL_KEY, '{pas du json');
    expect(lireProfil(store, false)).toEqual({ version: PROFIL_VERSION, guideFait: false });
    store.setItem(PROFIL_KEY, '[1,2]');
    expect(lireProfil(store, true).guideFait).toBe(true);
    store.setItem(PROFIL_KEY, JSON.stringify({ version: 99, guideFait: false }));
    expect(lireProfil(store, false)).toEqual({ version: PROFIL_VERSION, guideFait: true });
    store.setItem(PROFIL_KEY, JSON.stringify({ version: 1, guideFait: 'oui' }));
    expect(lireProfil(store, false).guideFait).toBe(false);
    store.setItem(PROFIL_KEY, JSON.stringify({ version: 1.5 }));
    expect(lireProfil(store, false).guideFait).toBe(true);
  });
});
