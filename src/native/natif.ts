/**
 * Pont avec l'appli Android (Capacitor). Dans le navigateur, rien ne change. Dans l'appli, le
 * bouton retour suit actionRetour() au lieu de fermer l'appli en plein match, et le match se met
 * en pause (son coupé, carrière sauvegardée) quand l'appli passe derrière.
 */
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { closeSheet, sheetOpen } from '../ui/components/overlay';
import { suspendSound } from '../ui/audio';
import { matchCtl } from '../ui/screens/match';
import { store } from '../ui/store';
import { actionRetour, type ActionRetour, type EtatRetour } from './retour';
import { VERSION } from './version';

/** Vrai dans l'appli Android. */
export const isNative = (): boolean => Capacitor.isNativePlatform();

/** Ce que voit le joueur (bouton retour du téléphone). */
export function etatRetour(): EtatRetour {
  return { ecran: store.screen, fiche: sheetOpen(), onglet: store.tab, match: store.screen === 'match' ? matchCtl.etat() : null };
}

/** Applique l'action du bouton retour (sauf « quitter »). */
export function retour(a: Exclude<ActionRetour, 'quitter'>): void {
  if (a === 'fermer') closeSheet();
  else if (a === 'pause' || a === 'reprendre') matchCtl.basculer();
  else if (a === 'resultats') matchCtl.terminer();
  else if (a === 'bureau') {
    store.go('jeu', 'bureau');
    window.scrollTo(0, 0);
  } else {
    store.persist();
    store.go('titre');
  }
}

/** L'appli passe derrière (true) ou revient (false) : match en pause, son coupé, carrière sauvegardée. */
export function veille(active: boolean): void {
  suspendSound(active);
  if (!active) return;
  if (store.screen === 'match' && matchCtl.etat() === 'cours') matchCtl.basculer();
  store.persist();
}

/** Branche le bouton retour et la mise en arrière-plan (sans effet dans le navigateur). */
export function initNatif(): void {
  if (!isNative()) return;
  document.documentElement.classList.add('natif');
  // Lu par le parcours sur émulateur (e2e/android.mjs).
  (window as unknown as { __kevretour: typeof etatRetour }).__kevretour = etatRetour;
  // Événements envoyés par MainActivity (voir pourquoi là-bas) : retour, arrière-plan, retour au premier plan.
  document.addEventListener('kevretour', () => {
    const a = actionRetour(etatRetour());
    console.info(`KEVCLUB retour : ${a}`);
    if (a === 'quitter') void CapApp.exitApp();
    else retour(a);
  });
  document.addEventListener('kevpause', () => veille(true));
  document.addEventListener('kevreprise', () => veille(false));
  console.info(`KEVCLUB natif prêt v${VERSION}`);
}
