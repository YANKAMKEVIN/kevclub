/** Types du domaine Kevclub. Tout l'état de jeu est sérialisable en JSON. */

export type Position = 'GB' | 'DEF' | 'MIL' | 'ATT';
export const POSITIONS: readonly Position[] = ['GB', 'DEF', 'MIL', 'ATT'];

export interface Attributes {
  gardien: number;
  defense: number;
  passe: number;
  technique: number;
  finition: number;
  physique: number;
}
export type AttributeKey = keyof Attributes;
export const ATTRIBUTE_KEYS: readonly AttributeKey[] = [
  'gardien',
  'defense',
  'passe',
  'technique',
  'finition',
  'physique',
];

export interface SeasonStats {
  matchs: number;
  buts: number;
  passes: number;
  notes: number; // somme des notes, moyenne = notes / matchs
  jaunes: number;
  rouges: number;
}

export interface Player {
  id: number;
  prenom: string;
  nom: string;
  age: number;
  position: Position;
  attrs: Attributes;
  potentiel: number; // plafond d'overall caché (40-95)
  clubId: number | null; // null = joueur libre
  salaire: number; // € par semaine
  contrat: number; // saisons restantes
  moral: number; // 0-100
  forme: number; // condition physique 0-100
  blessure: number; // journées d'indisponibilité
  suspension: number; // journées de suspension
  jaunesCumules: number;
  numero: number;
  stats: SeasonStats;
  carriere: { matchs: number; buts: number };
  aVendre: boolean;
}

export type Mentalite = 'defensive' | 'equilibree' | 'offensive';
export type Pressing = 'bas' | 'moyen' | 'haut';
export type FormationId = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '5-3-2';

export interface Tactics {
  formation: FormationId;
  mentalite: Mentalite;
  pressing: Pressing;
  titulaires: number[]; // 11 ids, ordre = lignes de la formation (GB, DEF.., MIL.., ATT..)
  remplacants: number[]; // jusqu'à 7 ids
}

export interface ClubDef {
  id: number;
  nom: string;
  court: string; // 3 lettres
  ville: string;
  stade: string;
  capacite: number;
  couleurs: [string, string];
  motif: CrestPattern;
  reputation: number; // 1-100
}

export type CrestPattern = 'plein' | 'bande' | 'rayures' | 'chevron' | 'quartiers' | 'croix' | 'etoile';

export interface Club extends ClubDef {
  division: 1 | 2;
  budget: number; // trésorerie €
  tactics: Tactics;
  supporters: number; // 0-100 ferveur
}

export interface Fixture {
  id: number;
  slot: number; // index de journée dans le calendrier
  competition: 'ligue1' | 'ligue2' | 'coupe';
  round: number; // journée de championnat ou tour de coupe
  home: number;
  away: number;
  result: MatchResultSummary | null;
}

export interface MatchResultSummary {
  hg: number;
  ag: number;
  tab?: { h: number; a: number }; // tirs au but (coupe)
  buteurs: { pid: number; minute: number; club: number }[];
  affluence: number;
}

export interface CalendarSlot {
  index: number;
  type: 'ligue' | 'coupe';
  round: number;
  label: string;
}

export interface Objective {
  type: 'titre' | 'top3' | 'montee' | 'milieu' | 'maintien';
  libelle: string;
  rangCible: number; // rang maximal à atteindre dans sa division
}

export interface NewsItem {
  id: number;
  saison: number;
  slot: number;
  titre: string;
  texte: string;
  ton: 'neutre' | 'bon' | 'mauvais';
  lu: boolean;
}

export interface Offer {
  id: number;
  playerId: number;
  fromClub: number;
  toClub: number;
  montant: number;
  statut: 'attente' | 'acceptee' | 'refusee';
}

export type Entrainement = 'equilibre' | 'attaque' | 'defense' | 'physique' | 'jeunes';

export interface FinanceLine {
  slot: number;
  libelle: string;
  montant: number;
}

export interface HistoryEntry {
  saison: number;
  division: 1 | 2;
  rang: number;
  coupe: string; // tour atteint
  champion1: number;
  champion2: number;
  vainqueurCoupe: number | null;
}

export type Phase = 'preparation' | 'saison' | 'bilan' | 'limoge';

export interface GameState {
  version: number;
  seed: number;
  rngState: number;
  manager: string;
  clubId: number;
  saison: number; // 1, 2, ...
  slot: number; // prochaine journée à jouer
  phase: Phase;
  clubs: Club[];
  players: Player[];
  fixtures: Fixture[];
  calendar: CalendarSlot[];
  objective: Objective;
  confiance: number; // confiance du conseil 0-100
  news: NewsItem[];
  offers: Offer[];
  entrainement: Entrainement;
  finances: FinanceLine[];
  history: HistoryEntry[];
  nextId: number;
  trophees: string[];
}
