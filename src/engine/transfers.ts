import { clamp } from '../core/rng';
import type { GameState, Offer, Player } from '../core/types';
import { book } from './finance';
import { addNews, clubById, isWindowOpen, playerById, squadOf, withRng } from './game';
import { fairWage, fullName, overall, playerValue, roundMoney } from './players';

export const MAX_SQUAD = 32;
export const MIN_SQUAD = 16;

export interface BidResult {
  statut: 'acceptee' | 'refusee' | 'contre';
  contre?: number;
  raison: string;
}

/** Les 11 meilleurs d'un club sont des cadres : plus chers. */
function isKeyPlayer(state: GameState, p: Player): boolean {
  if (p.clubId === null) return false;
  const best = squadOf(state, p.clubId).sort((a, b) => overall(b) - overall(a)).slice(0, 11);
  return best.some((b) => b.id === p.id);
}

export function askingPrice(state: GameState, p: Player): number {
  if (p.clubId === null) return 0;
  const v = playerValue(p);
  const factor = p.aVendre ? 0.95 : isKeyPlayer(state, p) ? 1.55 : 1.2;
  return roundMoney(v * factor);
}

/** Salaire réclamé pour signer au club humain. */
export function wageDemand(state: GameState, p: Player, toClubId = state.clubId): number {
  const to = clubById(state, toClubId);
  const fromRep = p.clubId !== null ? clubById(state, p.clubId).reputation : to.reputation;
  const prestige = clamp(1 + (fromRep - to.reputation) / 120, 0.85, 1.4);
  return Math.round((Math.max(fairWage(p), p.salaire * 1.1) * prestige) / 50) * 50;
}

export function playerRefuses(state: GameState, p: Player, toClubId = state.clubId): string | null {
  if (p.clubId === null) return null;
  const from = clubById(state, p.clubId);
  const to = clubById(state, toClubId);
  if (to.reputation < from.reputation - 22) return `${fullName(p)} ne veut pas quitter ${from.nom} pour un club moins prestigieux.`;
  return null;
}

export function evaluateBid(state: GameState, p: Player, amount: number): BidResult {
  if (p.clubId === null) return { statut: 'acceptee', raison: 'Joueur libre.' };
  if (squadOf(state, p.clubId).length <= MIN_SQUAD) return { statut: 'refusee', raison: 'Le club refuse : effectif trop juste.' };
  const ask = askingPrice(state, p);
  if (amount >= ask) return { statut: 'acceptee', raison: 'Offre acceptée par le club.' };
  if (amount >= ask * 0.75) return { statut: 'contre', contre: ask, raison: `Le club demande ${ask.toLocaleString('fr-FR')} €.` };
  return { statut: 'refusee', raison: 'Offre jugée insultante.' };
}

export type SignResult = { ok: true; message: string } | { ok: false; message: string };

/** Achat (ou signature d'un joueur libre) par le club humain. */
export function buyPlayer(state: GameState, playerId: number, amount: number): SignResult {
  const p = playerById(state, playerId);
  const club = clubById(state, state.clubId);
  if (!p || p.clubId === state.clubId) return { ok: false, message: 'Joueur introuvable.' };
  if (!isWindowOpen(state)) return { ok: false, message: 'Le mercato est fermé.' };
  if (squadOf(state, state.clubId).length >= MAX_SQUAD) return { ok: false, message: `Effectif complet (${MAX_SQUAD} joueurs max).` };
  const refus = playerRefuses(state, p);
  if (refus) return { ok: false, message: refus };
  const bid = evaluateBid(state, p, amount);
  if (bid.statut !== 'acceptee') return { ok: false, message: bid.raison };
  const paid = p.clubId === null ? 0 : amount;
  const bonus = p.clubId === null ? wageDemand(state, p) * 4 : 0; // prime à la signature
  if (club.budget < paid + bonus) return { ok: false, message: 'Budget insuffisant.' };
  const wage = wageDemand(state, p);
  const from = p.clubId;
  if (from !== null) book(state, from, `Vente de ${fullName(p)}`, paid);
  book(state, state.clubId, p.clubId === null ? `Prime de signature ${fullName(p)}` : `Achat de ${fullName(p)}`, -(paid + bonus));
  movePlayer(state, p, state.clubId, wage);
  addNews(state, `${fullName(p)} signe à ${club.nom}`, from === null ? `Arrivée libre, salaire de ${wage.toLocaleString('fr-FR')} €/sem.` : `Transfert de ${paid.toLocaleString('fr-FR')} €. Salaire : ${wage.toLocaleString('fr-FR')} €/sem.`, 'bon');
  return { ok: true, message: `${fullName(p)} a signé !` };
}

export function movePlayer(state: GameState, p: Player, toClubId: number | null, wage?: number): void {
  p.clubId = toClubId;
  p.aVendre = false;
  if (wage !== undefined) p.salaire = wage;
  p.contrat = toClubId === null ? 0 : Math.max(p.contrat, 3);
  p.moral = clamp(p.moral + 8, 0, 100);
  // nouveau numéro libre
  if (toClubId !== null) {
    const used = new Set(squadOf(state, toClubId).filter((x) => x.id !== p.id).map((x) => x.numero));
    let n = p.numero > 0 ? p.numero : 2;
    while (used.has(n)) n++;
    p.numero = n;
  }
  for (const c of state.clubs) {
    c.tactics.titulaires = c.tactics.titulaires.filter((id) => id !== p.id || c.id === toClubId);
    c.tactics.remplacants = c.tactics.remplacants.filter((id) => id !== p.id || c.id === toClubId);
  }
}

export function acceptOffer(state: GameState, offerId: number): SignResult {
  const o = state.offers.find((x) => x.id === offerId && x.statut === 'attente');
  const p = o ? playerById(state, o.playerId) : undefined;
  if (!o || !p || p.clubId !== state.clubId) return { ok: false, message: 'Offre expirée.' };
  if (squadOf(state, state.clubId).length <= MIN_SQUAD) return { ok: false, message: 'Effectif trop juste pour vendre.' };
  o.statut = 'acceptee';
  book(state, state.clubId, `Vente de ${fullName(p)}`, o.montant);
  book(state, o.fromClub, `Achat de ${fullName(p)}`, -o.montant);
  movePlayer(state, p, o.fromClub, wageDemand(state, p, o.fromClub));
  addNews(state, `${fullName(p)} quitte le club`, `Vendu à ${clubById(state, o.fromClub).nom} pour ${o.montant.toLocaleString('fr-FR')} €.`, 'neutre');
  state.offers = state.offers.filter((x) => x.playerId !== p.id || x.id === o.id);
  return { ok: true, message: `${fullName(p)} est vendu.` };
}

export function refuseOffer(state: GameState, offerId: number): void {
  const o = state.offers.find((x) => x.id === offerId);
  if (!o) return;
  o.statut = 'refusee';
  const p = playerById(state, o.playerId);
  if (p && p.aVendre) p.moral = clamp(p.moral - 6, 0, 100);
}

export function renewDemand(p: Player): number {
  return Math.round((Math.max(fairWage(p), p.salaire) * (p.age <= 23 ? 1.25 : 1.12)) / 50) * 50;
}

export function renewContract(state: GameState, playerId: number, years: number): SignResult {
  const p = playerById(state, playerId);
  if (!p || p.clubId !== state.clubId) return { ok: false, message: 'Joueur introuvable.' };
  if (p.age >= 34 && years > 1) return { ok: false, message: 'À son âge, il ne signe que pour un an.' };
  p.salaire = renewDemand(p);
  p.contrat = clamp(years, 1, 5);
  p.moral = clamp(p.moral + 10, 0, 100);
  return { ok: true, message: `${fullName(p)} prolonge de ${years} an${years > 1 ? 's' : ''}.` };
}

export function releasePlayer(state: GameState, playerId: number): SignResult {
  const p = playerById(state, playerId);
  if (!p || p.clubId !== state.clubId) return { ok: false, message: 'Joueur introuvable.' };
  if (squadOf(state, state.clubId).length <= MIN_SQUAD) return { ok: false, message: 'Effectif trop juste.' };
  const indemnite = Math.round(p.salaire * 10 * Math.max(1, p.contrat));
  book(state, state.clubId, `Indemnité de départ ${fullName(p)}`, -indemnite);
  movePlayer(state, p, null);
  return { ok: true, message: `${fullName(p)} est libéré (indemnité ${indemnite.toLocaleString('fr-FR')} €).` };
}

/** Activité du marché à chaque journée de mercato : offres reçues, transferts IA, recrues libres. */
export function marketTick(state: GameState): void {
  if (!isWindowOpen(state)) return;
  withRng(state, (rng) => {
    // offres pour les joueurs du club humain
    const mine = squadOf(state, state.clubId);
    const listed = mine.filter((p) => p.aVendre);
    if (mine.length > MIN_SQUAD && rng.chance(listed.length > 0 ? 0.7 : 0.3)) {
      const target = listed.length > 0 && rng.chance(0.75) ? rng.pick(listed) : rng.pick(mine);
      const value = playerValue(target);
      const amount = roundMoney(value * (0.8 + rng.next() * 0.45));
      const buyers = state.clubs.filter((c) => c.id !== state.clubId && c.budget > amount * 1.3);
      if (buyers.length > 0 && !state.offers.some((o) => o.playerId === target.id && o.statut === 'attente')) {
        const buyer = rng.pick(buyers);
        const offer: Offer = { id: state.nextId++, playerId: target.id, fromClub: buyer.id, toClub: state.clubId, montant: amount, statut: 'attente' };
        state.offers.push(offer);
        addNews(state, `Offre pour ${fullName(target)}`, `${buyer.nom} propose ${amount.toLocaleString('fr-FR')} €. Réponse dans l'onglet Mercato.`, 'neutre');
      }
    }
    // transferts entre clubs IA
    const moves = rng.int(1, 3);
    for (let i = 0; i < moves; i++) {
      const buyer = rng.pick(state.clubs.filter((c) => c.id !== state.clubId));
      const pool = state.players.filter(
        (p) => p.clubId !== null && p.clubId !== buyer.id && p.clubId !== state.clubId &&
          clubById(state, p.clubId).reputation < buyer.reputation && squadOf(state, p.clubId).length > 20,
      );
      if (pool.length === 0) continue;
      const cand = pool.sort((a, b) => overall(b) - overall(a)).slice(0, 40);
      const p = rng.pick(cand);
      const price = askingPrice(state, p);
      if (buyer.budget < price * 1.5 || squadOf(state, buyer.id).length >= 28) continue;
      book(state, buyer.id, 'Achat', -price);
      if (p.clubId !== null) book(state, p.clubId, 'Vente', price);
      const fromName = p.clubId !== null ? clubById(state, p.clubId).nom : '';
      movePlayer(state, p, buyer.id, wageDemand(state, p, buyer.id));
      if (overall(p) >= 68) addNews(state, `Mercato : ${fullName(p)} à ${buyer.nom}`, `${fromName} cède son joueur pour ${price.toLocaleString('fr-FR')} €.`);
    }
  });
  aiRefill(state);
  // les offres non traitées expirent à la fermeture
  state.offers = state.offers.filter((o) => o.statut === 'attente' || o.id > state.nextId - 400);
}

/** Les clubs trop courts recrutent les meilleurs joueurs libres (IA : 20 joueurs, humain : 16 minimum). */
export function aiRefill(state: GameState): string[] {
  const signedForUser: string[] = [];
  for (const c of state.clubs) {
    const min = c.id === state.clubId ? MIN_SQUAD : 20;
    while (squadOf(state, c.id).length < min) {
      const free = state.players.filter((p) => p.clubId === null).sort((a, b) => overall(b) - overall(a))[0];
      if (!free) break;
      movePlayer(state, free, c.id, fairWage(free));
      if (c.id === state.clubId) signedForUser.push(fullName(free));
    }
  }
  return signedForUser;
}
