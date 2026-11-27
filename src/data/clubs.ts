import type { ClubDef } from '../core/types';

/** 24 clubs entièrement fictifs. Les 12 premiers démarrent en Ligue Étoile, les 12 suivants en Ligue Horizon. */
export const CLUB_DEFS: readonly ClubDef[] = [
  { id: 1, nom: 'Racing Port-Aurel', court: 'RPA', ville: 'Port-Aurel', stade: 'Stade des Docks', capacite: 42000, couleurs: ['#12355b', '#e8c547'], motif: 'bande', reputation: 88 },
  { id: 2, nom: 'Olympique Valcendre', court: 'OVA', ville: 'Valcendre', stade: 'Parc Lumière', capacite: 38000, couleurs: ['#b3202a', '#f4efe3'], motif: 'rayures', reputation: 85 },
  { id: 3, nom: 'AS Montbrume', court: 'ASM', ville: 'Montbrume', stade: 'Le Chaudron Gris', capacite: 30000, couleurs: ['#2b2b2b', '#d9d4c7'], motif: 'chevron', reputation: 79 },
  { id: 4, nom: 'FC Saint-Orvel', court: 'FSO', ville: 'Saint-Orvel', stade: 'Stade de la Rade', capacite: 27000, couleurs: ['#1f6f4a', '#f4efe3'], motif: 'quartiers', reputation: 76 },
  { id: 5, nom: 'Stade Calmeraie', court: 'SCA', ville: 'Calmeraie', stade: 'Les Tilleuls', capacite: 24000, couleurs: ['#5b2a86', '#f2b134'], motif: 'etoile', reputation: 72 },
  { id: 6, nom: 'Union Brévannes', court: 'UBR', ville: 'Brévannes', stade: 'Stade Municipal Hélène-Roux', capacite: 22000, couleurs: ['#d4561c', '#1d1d1d'], motif: 'bande', reputation: 70 },
  { id: 7, nom: 'Sporting Lisière', court: 'SPL', ville: 'Lisière', stade: 'La Clairière', capacite: 21000, couleurs: ['#3a7d2c', '#e9e2c8'], motif: 'rayures', reputation: 68 },
  { id: 8, nom: 'US Ferrandol', court: 'USF', ville: 'Ferrandol', stade: 'Stade des Forges', capacite: 19000, couleurs: ['#7a1e1e', '#c9a227'], motif: 'croix', reputation: 66 },
  { id: 9, nom: 'Amicale Gravelune', court: 'AGL', ville: 'Gravelune', stade: 'Les Falaises', capacite: 17000, couleurs: ['#2f6db5', '#ffffff'], motif: 'chevron', reputation: 63 },
  { id: 10, nom: 'Club Vents-d\'Est', court: 'CVE', ville: 'Vents-d\'Est', stade: 'Stade des Moulins', capacite: 16000, couleurs: ['#0e6e78', '#f0d36b'], motif: 'quartiers', reputation: 61 },
  { id: 11, nom: 'Étoile Roncevaux-sur-Mer', court: 'ERM', ville: 'Roncevaux-sur-Mer', stade: 'Le Phare', capacite: 15000, couleurs: ['#e2b23a', '#13294b'], motif: 'etoile', reputation: 59 },
  { id: 12, nom: 'AC Hautepierre', court: 'ACH', ville: 'Hautepierre', stade: 'Stade du Plateau', capacite: 14000, couleurs: ['#4b4f58', '#c8102e'], motif: 'plein', reputation: 57 },
  { id: 13, nom: 'FC Marais-Blanc', court: 'FMB', ville: 'Marais-Blanc', stade: 'Les Roseaux', capacite: 12000, couleurs: ['#f4efe3', '#1e5aa8'], motif: 'bande', reputation: 55 },
  { id: 14, nom: 'Stade Ardoisière', court: 'STA', ville: 'Ardoisière', stade: 'La Carrière', capacite: 11000, couleurs: ['#384b5a', '#9fc5e8'], motif: 'rayures', reputation: 53 },
  { id: 15, nom: 'Olympique Cendrelac', court: 'OCL', ville: 'Cendrelac', stade: 'Stade du Lac', capacite: 10500, couleurs: ['#1b7f8c', '#f6f1e1'], motif: 'chevron', reputation: 52 },
  { id: 16, nom: 'US Bourg-Lavande', court: 'UBL', ville: 'Bourg-Lavande', stade: 'Les Champs Mauves', capacite: 9000, couleurs: ['#7b5ea7', '#f4efe3'], motif: 'quartiers', reputation: 50 },
  { id: 17, nom: 'Racing Tourmaline', court: 'RTO', ville: 'Tourmaline', stade: 'Stade des Mines', capacite: 9500, couleurs: ['#a61d4c', '#1d1d1d'], motif: 'croix', reputation: 49 },
  { id: 18, nom: 'AS Pont-Céleste', court: 'APC', ville: 'Pont-Céleste', stade: 'Le Viaduc', capacite: 8500, couleurs: ['#6fa8dc', '#13294b'], motif: 'etoile', reputation: 47 },
  { id: 19, nom: 'Jeunesse Cordenac', court: 'JCO', ville: 'Cordenac', stade: 'Stade de la Tannerie', capacite: 8000, couleurs: ['#c55a11', '#f4efe3'], motif: 'bande', reputation: 45 },
  { id: 20, nom: 'FC Val-Sauvage', court: 'FVS', ville: 'Val-Sauvage', stade: 'Les Genêts', capacite: 7500, couleurs: ['#2e5e2a', '#e2b23a'], motif: 'plein', reputation: 44 },
  { id: 21, nom: 'Cercle Noirmoutiers', court: 'CNO', ville: 'Noirmoutiers', stade: 'La Digue', capacite: 7000, couleurs: ['#111111', '#f4efe3'], motif: 'rayures', reputation: 42 },
  { id: 22, nom: 'SC Belle-Ornière', court: 'SBO', ville: 'Belle-Ornière', stade: 'Stade de la Gare', capacite: 6500, couleurs: ['#d9a400', '#2b5c2b'], motif: 'chevron', reputation: 40 },
  { id: 23, nom: 'AS Quatre-Chênes', court: 'AQC', ville: 'Quatre-Chênes', stade: 'Le Bocage', capacite: 6000, couleurs: ['#5a3e1b', '#e9e2c8'], motif: 'quartiers', reputation: 38 },
  { id: 24, nom: 'Entente Pierrefroide', court: 'EPF', ville: 'Pierrefroide', stade: 'Stade du Col', capacite: 5500, couleurs: ['#8fa3b0', '#7a1e1e'], motif: 'croix', reputation: 36 },
];

export const DIVISION_NAMES: Record<1 | 2, string> = { 1: 'Ligue Étoile', 2: 'Ligue Horizon' };
export const CUP_NAME = 'Coupe des Lampions';
export const CLUBS_PER_DIVISION = 12;
export const PROMOTED = 2; // montées / descentes directes
