import { describe, expect, it } from 'vitest';
import {
  issueMatch, PAS_FILE_MS, phrasePerformance, prochaineEtape, raisonDefaite, TITRE_DEFAITE, TITRE_NUL, TITRES_VICTOIRE, titreVerdict, verdict,
  type BilanMatch, type Enjeu,
} from '../src/engine/praise';

const m = (over: Partial<BilanMatch> = {}): BilanMatch => ({ pour: 2, contre: 0, adversaire: 'AS Montbrume', domicile: true, ...over });
const ligue: Enjeu = { competition: 'ligue', tourSuivant: null, objectif: 'Finir dans le top 6' };
const stats = { tirsPour: 10, tirsContre: 8, cadresPour: 5, cadresContre: 3, possession: 50 };

describe('verdict de match', () => {
  it('6 à 8 titres de victoire, tous différents, courts', () => {
    expect(TITRES_VICTOIRE.length).toBeGreaterThanOrEqual(6);
    expect(TITRES_VICTOIRE.length).toBeLessThanOrEqual(8);
    expect(new Set(TITRES_VICTOIRE).size).toBe(TITRES_VICTOIRE.length);
    for (const t of TITRES_VICTOIRE) expect(t.length).toBeLessThanOrEqual(22);
  });
  it('les titres tournent d\'un match à l\'autre et couvrent toute la liste', () => {
    const vus = new Set<string>();
    for (let v = 0; v < TITRES_VICTOIRE.length; v++) vus.add(titreVerdict(m(), 1000 + v));
    expect(vus.size).toBe(TITRES_VICTOIRE.length);
    expect(titreVerdict(m(), 7)).not.toBe(titreVerdict(m(), 8));
    expect(TITRES_VICTOIRE).toContain(titreVerdict(m(), -3));
    expect(TITRES_VICTOIRE).toContain(titreVerdict(m(), 4294967295 + 31));
  });
  it('issue : score, puis tirs au but', () => {
    expect(issueMatch(m())).toBe('victoire');
    expect(issueMatch(m({ pour: 1, contre: 1 }))).toBe('nul');
    expect(issueMatch(m({ pour: 0, contre: 1 }))).toBe('defaite');
    expect(issueMatch(m({ pour: 1, contre: 1, tab: { pour: 4, contre: 3 } }))).toBe('victoire');
    expect(issueMatch(m({ pour: 1, contre: 1, tab: { pour: 2, contre: 4 } }))).toBe('defaite');
    expect(titreVerdict(m({ pour: 1, contre: 1 }), 3)).toBe(TITRE_NUL);
    expect(titreVerdict(m({ pour: 0, contre: 2 }), 3)).toBe(TITRE_DEFAITE);
  });
  it('la phrase nomme la performance : score, adversaire, buteur, cage inviolée', () => {
    expect(phrasePerformance(m({ buteur: { nom: 'L. Garnier', buts: 2 } }))).toBe('2-0 contre AS Montbrume : doublé de L. Garnier, cage inviolée.');
    expect(phrasePerformance(m({ pour: 3, contre: 1, domicile: false, buteur: { nom: 'L. Garnier', buts: 3 }, stats: { ...stats, possession: 61 } })))
      .toBe('3-1 chez AS Montbrume : triplé de L. Garnier, 61 % de possession.');
    expect(phrasePerformance(m({ pour: 2, contre: 1, buteur: { nom: 'A. Petit', buts: 1 }, stats }))).toBe('2-1 contre AS Montbrume : but de A. Petit, 5 tirs cadrés.');
    expect(phrasePerformance(m({ pour: 1, contre: 1, tab: { pour: 5, contre: 4 } }))).toBe('Qualification aux tirs au but (5-4) contre AS Montbrume.');
    expect(phrasePerformance(m({ pour: 0, contre: 0 }))).toContain('la défense a tenu');
    expect(phrasePerformance(m({ pour: 1, contre: 1, buteur: { nom: 'A. Petit', buts: 1 } }))).toBe('1-1 contre AS Montbrume : un point pris, but de A. Petit.');
    expect(phrasePerformance(m({ pour: 0, contre: 2, domicile: false }))).toBe('0-2 chez AS Montbrume.');
  });
  it('la défaite dit pourquoi, en une phrase', () => {
    expect(raisonDefaite(m({ pour: 0, contre: 2, stats: { ...stats, possession: 38 } }))).toContain('38 % de possession');
    expect(raisonDefaite(m({ pour: 0, contre: 1, stats: { ...stats, cadresPour: 1, cadresContre: 6 } }))).toBe('6 tirs cadrés pour eux, 1 pour nous : la défense a trop subi.');
    expect(raisonDefaite(m({ pour: 1, contre: 2, stats: { ...stats, tirsPour: 14, tirsContre: 6 } }))).toBe('14 tirs pour 1 but : la finition a manqué.');
    expect(raisonDefaite(m({ pour: 0, contre: 1, stats: { ...stats, tirsPour: 3, tirsContre: 9, cadresPour: 3, cadresContre: 3 } }))).toContain('trop peu d\'occasions');
    expect(raisonDefaite(m({ pour: 1, contre: 1, tab: { pour: 3, contre: 4 } }))).toContain('tirs au but (3-4)');
    expect(raisonDefaite(m({ pour: 0, contre: 1 }))).toContain('attaque');
    expect(raisonDefaite(m({ pour: 1, contre: 3 }))).toContain('3 buts encaissés');
  });
  it('la suite annonce ce qui attend le joueur', () => {
    expect(prochaineEtape(m(), ligue)).toBe('+3 points au classement. Objectif du conseil : finir dans le top 6.');
    expect(prochaineEtape(m({ pour: 1, contre: 1 }), ligue)).toContain('+1 point');
    expect(prochaineEtape(m({ pour: 0, contre: 1 }), ligue)).toContain('Aucun point');
    expect(prochaineEtape(m(), { competition: 'coupe', tourSuivant: 'Quarts de finale', objectif: '' })).toBe('Prochain tour : quarts de finale.');
    expect(prochaineEtape(m(), { competition: 'coupe', tourSuivant: null, objectif: '' })).toContain('trophée');
    expect(prochaineEtape(m({ pour: 0, contre: 1 }), { competition: 'coupe', tourSuivant: 'Finale', objectif: '' })).toContain('championnat continue');
  });
  it('le verdict assemble tout : la raison seulement en cas de défaite, la suite toujours', () => {
    const gagne = verdict(m(), ligue, 2);
    expect(gagne).toMatchObject({ issue: 'victoire', titre: TITRES_VICTOIRE[2], raison: null });
    expect(gagne.suite.length).toBeGreaterThan(0);
    const perdu = verdict(m({ pour: 0, contre: 1, stats }), ligue, 2);
    expect(perdu.issue).toBe('defaite');
    expect(perdu.raison).not.toBeNull();
    expect(perdu.raison!.length).toBeLessThanOrEqual(110);
    expect(verdict(m({ pour: 1, contre: 1 }), ligue, 2).raison).toBeNull();
    expect(PAS_FILE_MS).toBe(300);
  });
});
