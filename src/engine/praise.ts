/**
 * Verdict d'un match : titres de victoire qui varient, phrase qui nomme la performance,
 * raison d'une défaite, et ce qui attend le joueur ensuite. Module pur, sans hasard :
 * la variation vient d'un numéro fourni par l'appelant (graine, saison, journée).
 */

export type Issue = 'victoire' | 'nul' | 'defaite';

export interface BilanMatch {
  pour: number;
  contre: number;
  /** Tirs au but de coupe, s'il y en a eu. */
  tab?: { pour: number; contre: number };
  /** Statistiques du direct (absentes d'un résultat rapide). */
  stats?: { tirsPour: number; tirsContre: number; cadresPour: number; cadresContre: number; possession: number };
  /** Notre meilleur buteur du match. */
  buteur?: { nom: string; buts: number };
  adversaire: string;
  domicile: boolean;
}

export const TITRES_VICTOIRE = [
  'Trois points !',
  'Quelle soirée !',
  'Leçon de football',
  'Le stade chavire',
  'Coup de maître',
  'Mission accomplie',
  'Du grand art',
  'Les tribunes chantent',
] as const;
export const TITRE_NUL = 'Un point partout';
export const TITRE_DEFAITE = 'Soirée sans';

export function issueMatch(b: BilanMatch): Issue {
  if (b.pour !== b.contre) return b.pour > b.contre ? 'victoire' : 'defaite';
  if (b.tab) return b.tab.pour > b.tab.contre ? 'victoire' : 'defaite';
  return 'nul';
}

/** Le titre du verdict. `variation` (graine + saison + journée) fait tourner les titres de victoire. */
export function titreVerdict(b: BilanMatch, variation: number): string {
  const issue = issueMatch(b);
  if (issue === 'nul') return TITRE_NUL;
  if (issue === 'defaite') return TITRE_DEFAITE;
  return TITRES_VICTOIRE[Math.abs(Math.trunc(variation)) % TITRES_VICTOIRE.length]!;
}

const pl = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;
const NOMBRE = ['', '', 'Doublé', 'Triplé', 'Quadruplé'] as const;

function exploit(b: BilanMatch): string | null {
  if (!b.buteur || b.buteur.buts < 1) return null;
  if (b.buteur.buts >= 2) return `${NOMBRE[Math.min(4, b.buteur.buts)]} de ${b.buteur.nom}`;
  return `But de ${b.buteur.nom}`;
}

/** Une phrase qui nomme ce que l'équipe a fait. */
export function phrasePerformance(b: BilanMatch): string {
  const issue = issueMatch(b);
  const lieu = b.domicile ? `contre ${b.adversaire}` : `chez ${b.adversaire}`;
  const but = exploit(b);
  if (issue === 'victoire') {
    if (b.tab) return `Qualification aux tirs au but (${b.tab.pour}-${b.tab.contre}) ${lieu}.`;
    const faits: string[] = [];
    if (but) faits.push(but);
    if (b.contre === 0) faits.push('cage inviolée');
    else if (b.stats && b.stats.possession >= 55) faits.push(`${b.stats.possession} % de possession`);
    else if (b.stats && b.stats.cadresPour > 0) faits.push(pl(b.stats.cadresPour, 'tir cadré', 'tirs cadrés'));
    const detail = faits.length ? ` : ${faits.join(', ').replace(/^./, (c) => c.toLowerCase())}` : '';
    return `${b.pour}-${b.contre} ${lieu}${detail}.`;
  }
  if (issue === 'nul') {
    if (b.pour === 0) return `0-0 ${lieu} : un point pris, la défense a tenu.`;
    return `${b.pour}-${b.contre} ${lieu} : un point pris${but ? `, ${but.replace(/^./, (c) => c.toLowerCase())}` : ''}.`;
  }
  return `${b.pour}-${b.contre} ${lieu}.`;
}

/** Pourquoi le match a été perdu : le fait marquant, puis la piste à travailler. */
export function raisonDefaite(b: BilanMatch): string {
  if (b.tab && b.pour === b.contre) return `Éliminés aux tirs au but (${b.tab.pour}-${b.tab.contre}) : la séance s'est jouée à un tir.`;
  const s = b.stats;
  if (!s) return b.pour === 0 ? 'Aucun but marqué : l\'attaque est à revoir.' : `${pl(b.contre, 'but encaissé', 'buts encaissés')} : la défense est à revoir.`;
  if (s.possession <= 44) return `Seulement ${s.possession} % de possession : le milieu a été dominé. Essaie un pressing plus haut.`;
  if (s.cadresPour < s.cadresContre) return `${pl(s.cadresContre, 'tir cadré', 'tirs cadrés')} pour eux, ${s.cadresPour} pour nous : la défense a trop subi.`;
  if (s.tirsPour >= s.tirsContre) return `${pl(s.tirsPour, 'tir', 'tirs')} pour ${pl(b.pour, 'but', 'buts')} : la finition a manqué.`;
  return `${pl(s.tirsContre, 'tir adverse', 'tirs adverses')} contre ${s.tirsPour} : trop peu d'occasions créées.`;
}

export interface Enjeu {
  competition: 'ligue' | 'coupe';
  /** Coupe : nom du tour suivant, ou null si c'était la finale. */
  tourSuivant: string | null;
  /** Objectif fixé par le conseil (libellé). */
  objectif: string;
}

/** Ce qui attend le joueur : affiché en dernier dans le verdict. */
export function prochaineEtape(b: BilanMatch, e: Enjeu): string {
  const issue = issueMatch(b);
  if (e.competition === 'coupe') {
    if (issue !== 'victoire') return 'La coupe s\'arrête là. Le championnat continue.';
    return e.tourSuivant ? `Prochain tour : ${e.tourSuivant.toLowerCase()}.` : 'Le trophée rejoint la vitrine du club !';
  }
  const points = issue === 'victoire' ? '+3 points' : issue === 'nul' ? '+1 point' : 'Aucun point';
  const objectif = e.objectif ? ` Objectif du conseil : ${e.objectif.replace(/^./, (c) => c.toLowerCase())}.` : '';
  return `${points} au classement.${objectif}`;
}

/** Les lignes du verdict, dans l'ordre où elles arrivent à l'écran (une toutes les 300 ms). */
export interface Verdict {
  issue: Issue;
  titre: string;
  phrase: string;
  /** Défaite seulement : pourquoi. */
  raison: string | null;
  /** Toujours en dernier. */
  suite: string;
}

export function verdict(b: BilanMatch, e: Enjeu, variation: number): Verdict {
  const issue = issueMatch(b);
  return { issue, titre: titreVerdict(b, variation), phrase: phrasePerformance(b), raison: issue === 'defaite' ? raisonDefaite(b) : null, suite: prochaineEtape(b, e) };
}

/** Délai d'entrée de la ligne n du verdict, en millisecondes. */
export const PAS_FILE_MS = 300;
