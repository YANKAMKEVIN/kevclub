/**
 * Guidage du premier lancement : quoi désigner au joueur selon ce qu'il voit.
 * Module pur : l'interface pose la main fantôme sur la cible renvoyée, rien de plus.
 * Une étape à la fois : un écusson, la signature, le coup d'envoi de la saison, le premier match.
 */
import type { ClubDef, Phase } from '../core/types';

export type CibleGuide = 'ecusson' | 'signer' | 'lancer-saison' | 'jouer-direct';

export interface EtatGuide {
  /** Le premier match a déjà été lancé un jour sur cet appareil : plus aucun guidage. */
  fait: boolean;
  ecran: 'titre' | 'nouvelle' | 'jeu' | 'match';
  /** Onglet affiché en jeu. */
  onglet: string;
  /** Une fiche est ouverte par-dessus : la main se retire. */
  fiche: boolean;
  /** Création de carrière : un écusson est-il déjà choisi ? */
  clubChoisi: boolean;
  /** Phase de la carrière en cours (null sans carrière). */
  phase: Phase | null;
  /** En saison : avons-nous un match à jouer cette journée ? */
  matchAJouer: boolean;
}

/** La cible à désigner, ou null quand le joueur n'a plus besoin de la main. */
export function cibleGuide(e: EtatGuide): CibleGuide | null {
  if (e.fait || e.fiche) return null;
  if (e.ecran === 'nouvelle') return e.clubChoisi ? 'signer' : 'ecusson';
  if (e.ecran !== 'jeu' || e.onglet !== 'bureau') return null;
  if (e.phase === 'preparation') return 'lancer-saison';
  if (e.phase === 'saison' && e.matchAJouer) return 'jouer-direct';
  return null;
}

/** Une consigne courte par étape (une règle à la fois). */
export const CONSIGNES: Record<CibleGuide, string> = {
  ecusson: 'Touche un écusson : chaque club est un défi.',
  signer: 'Ce club te plaît ? Signe ton contrat.',
  'lancer-saison': 'Ton équipe est prête : lance la saison.',
  'jouer-direct': 'Jour de match : dirige ton équipe en direct.',
};

/**
 * L'écusson que la main désigne : le club le plus réputé de la seconde ligue,
 * un départ confortable (favori à son niveau). Le joueur reste libre de toucher n'importe lequel.
 */
export function clubConseille(defs: readonly ClubDef[], parDivision: number): ClubDef {
  const seconde = defs.slice(parDivision);
  const pool = seconde.length > 0 ? seconde : defs;
  return pool.reduce((best, c) => (c.reputation > best.reputation ? c : best));
}

/** Le guidage se termine au premier match lancé (en direct ou en résultat rapide). */
export const guideTermine = (dejaFait: boolean, premierMatchLance: boolean): boolean => dejaFait || premierMatchLance;
