// Polices embarquées (l'appli Android marche hors ligne).
import '@fontsource/anton/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import './ui/styles.css';
import './ui/grille.css';
import './ui/journal.css';
import { setSound } from './ui/audio';
import { clear } from './ui/dom';
import { poserGuide } from './ui/components/guide';
import { closeSheet } from './ui/components/overlay';
import { matchScreen } from './ui/screens/match';
import { shell } from './ui/screens/shell';
import { newCareerScreen, titleScreen } from './ui/screens/title';
import { store } from './ui/store';
import { initNatif } from './native/natif';

const root = document.getElementById('app') as HTMLElement;
let lastScreen = '';

function render(): void {
  // le match en direct gère son propre affichage : on ne le reconstruit pas
  if (store.screen === 'match' && lastScreen === 'match') return;
  if (store.screen !== lastScreen) closeSheet();
  const scrollY = store.screen === lastScreen ? window.scrollY : 0;
  lastScreen = store.screen;
  clear(root);
  const view = store.screen === 'titre' ? titleScreen()
    : store.screen === 'nouvelle' ? newCareerScreen()
      : store.screen === 'match' ? matchScreen()
        : store.game ? shell() : titleScreen();
  root.appendChild(view);
  poserGuide();
  window.scrollTo(0, scrollY);
}

setSound(store.settings.son);
store.subscribe(render);
render();

// accès lecture seule pour le parcours automatisé
(window as unknown as { __kevclub: typeof store }).__kevclub = store;

initNatif();
