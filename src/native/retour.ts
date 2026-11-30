/** Ce que fait le bouton retour du téléphone. */
export type ActionRetour = 'quitter' | 'fermer' | 'titre' | 'bureau' | 'pause' | 'reprendre' | 'resultats';

/** Ce que voit le joueur au moment d'appuyer sur retour. */
export interface EtatRetour {
  ecran: 'titre' | 'nouvelle' | 'jeu' | 'match';
  /** Une fiche (joueur, offre, consignes, changements…) est ouverte par-dessus. */
  fiche: boolean;
  /** Onglet affiché en jeu. */
  onglet: string;
  /** Match en direct : en cours, en pause ou terminé. */
  match: 'cours' | 'pause' | 'fini' | null;
}

/**
 * Bouton retour : il referme d'abord la fiche ouverte. En match, il met en pause puis reprend,
 * et une fois le coup de sifflet final donné il passe aux résultats de la journée (jamais de
 * sortie au milieu d'un match). En jeu, il ramène d'un onglet au Bureau, puis du Bureau au titre
 * (la carrière est déjà sauvegardée) ; la création de carrière ramène au titre ; au titre on quitte.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.fiche) return 'fermer';
  switch (e.ecran) {
    case 'titre':
      return 'quitter';
    case 'nouvelle':
      return 'titre';
    case 'match':
      return e.match === 'fini' ? 'resultats' : e.match === 'pause' ? 'reprendre' : 'pause';
    default:
      return e.onglet === 'bureau' ? 'titre' : 'bureau';
  }
}
