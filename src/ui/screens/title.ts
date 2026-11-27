import type { ClubDef } from '../../core/types';
import { CLUB_DEFS, DIVISION_NAMES, CLUBS_PER_DIVISION } from '../../data/clubs';
import { formatMoney } from '../../engine/finance';
import { newGame, startingBudget } from '../../engine/game';
import { deserialize } from '../../save/save';
import { crest } from '../components/crest';
import { toast } from '../components/overlay';
import { h } from '../dom';
import { store } from '../store';

export function titleScreen(): HTMLElement {
  const saved = store.saves.load();
  const importInput = h('input', { type: 'file', accept: '.json,.kevclub,application/json', class: 'visually-hidden', 'data-testid': 'import-file' });
  importInput.addEventListener('change', () => {
    const file = importInput.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      try {
        store.game = deserialize(text);
        store.persist();
        store.go('jeu', 'bureau');
        toast('Partie importée.', 'bon');
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Fichier illisible.', 'mauvais');
      }
    });
  });
  return h('main', { class: 'title' },
    h('div', { class: 'title__art', style: 'background-image:url(art/titre.webp), var(--fallback)' }),
    h('div', { class: 'title__shade' }),
    h('div', { class: 'title__content' },
      h('p', { class: 'title__kicker' }, 'Manager de football'),
      h('h1', { class: 'logo' }, h('span', null, 'KEV'), 'CLUB'),
      h('p', { class: 'title__tag' }, 'Vingt-quatre clubs. Deux ligues. Une coupe. Un seul banc : le tien.'),
      h('div', { class: 'title__actions' },
        saved
          ? h('button', { class: 'btn btn--primary btn--xl', 'data-testid': 'continuer', onclick: () => { store.game = saved.state; if (saved.fromBackup) toast('Sauvegarde principale abîmée : copie de secours chargée.'); store.go('jeu', 'bureau'); } },
            'Continuer', h('small', null, `${saved.state.manager} · Saison ${saved.state.saison}`))
          : null,
        h('button', { class: `btn ${saved ? 'btn--ghost' : 'btn--primary btn--xl'}`, 'data-testid': 'nouvelle-carriere', onclick: () => store.go('nouvelle') }, 'Nouvelle carrière'),
        h('button', { class: 'btn btn--link', onclick: () => importInput.click() }, 'Importer une sauvegarde'),
        importInput,
      ),
    ),
    h('p', { class: 'title__foot' }, 'Clubs, joueurs et compétitions entièrement fictifs.'),
  );
}

function reputationStars(rep: number): string {
  const n = Math.max(1, Math.min(5, Math.round(rep / 20)));
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

export function newCareerScreen(): HTMLElement {
  let selected: ClubDef | null = null;
  const nameInput = h('input', { class: 'input', placeholder: 'Ton nom de coach', maxlength: '24', value: 'Kevin', 'data-testid': 'nom-coach' });
  const start = h('button', { class: 'btn btn--primary btn--xl', disabled: true, 'data-testid': 'signer' }, 'Choisis un club');
  const detail = h('div', { class: 'pick__detail' }, h('p', { class: 'muted' }, 'Touche un écusson pour voir le club.'));

  const select = (c: ClubDef, btn: HTMLElement): void => {
    selected = c;
    document.querySelectorAll('.pick__club.is-on').forEach((e) => e.classList.remove('is-on'));
    btn.classList.add('is-on');
    start.removeAttribute('disabled');
    start.textContent = `Signer à ${c.nom}`;
    const div = CLUB_DEFS.indexOf(c) < CLUBS_PER_DIVISION ? 1 : 2;
    const difficulty = c.reputation >= 75 ? 'Favori : on attend des titres.' : c.reputation >= 55 ? 'Ambitieux : de quoi bousculer la hiérarchie.' : c.reputation >= 45 ? 'Outsider : un projet à construire.' : 'Petit poucet : défi de taille.';
    detail.replaceChildren(
      h('div', { class: 'pick__head' }, crest(c, 64),
        h('div', null, h('h3', null, c.nom), h('p', { class: 'muted' }, `${DIVISION_NAMES[div as 1 | 2]} · ${c.stade} (${c.capacite.toLocaleString('fr-FR')} places)`))),
      h('dl', { class: 'kv' },
        h('dt', null, 'Prestige'), h('dd', { class: 'stars' }, reputationStars(c.reputation)),
        h('dt', null, 'Budget'), h('dd', null, formatMoney(startingBudget(c.reputation))),
        h('dt', null, 'Défi'), h('dd', null, difficulty),
      ),
    );
  };

  const grid = (div: 1 | 2): HTMLElement => {
    const defs = div === 1 ? CLUB_DEFS.slice(0, CLUBS_PER_DIVISION) : CLUB_DEFS.slice(CLUBS_PER_DIVISION);
    return h('section', null,
      h('h2', { class: 'section-title' }, DIVISION_NAMES[div]),
      h('div', { class: 'pick__grid' }, ...defs.map((c) => {
        const btn: HTMLElement = h('button', { class: 'pick__club', 'data-club': String(c.id), 'aria-label': c.nom, onclick: () => select(c, btn) },
          crest(c, 44), h('span', null, c.court));
        return btn;
      })),
    );
  };

  start.addEventListener('click', () => {
    if (!selected) return;
    const forced = Number(new URLSearchParams(location.search).get('graine'));
    const seed = forced > 0 ? forced : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    store.game = newGame(seed, selected.id, (nameInput.value || 'Coach').slice(0, 24));
    store.persist();
    store.go('jeu', 'bureau');
  });

  return h('main', { class: 'pick' },
    h('div', { class: 'pick__top' },
      h('button', { class: 'icon-btn', 'aria-label': 'Retour', onclick: () => store.go('titre') }, '←'),
      h('h1', { class: 'display' }, 'Choisis ton club'),
    ),
    h('label', { class: 'field' }, h('span', null, 'Coach'), nameInput),
    grid(1), grid(2),
    h('div', { class: 'pick__footer' }, detail, start),
  );
}
