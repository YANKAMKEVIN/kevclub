import { h } from '../dom';

let modalRoot: HTMLElement | null = null;

/** Ouvre une fiche modale (bottom sheet sur mobile). Renvoie la fonction de fermeture. */
export function openSheet(title: string, body: HTMLElement | ((close: () => void) => HTMLElement), opts: { wide?: boolean } = {}): () => void {
  closeSheet();
  const close = (): void => closeSheet();
  const content = typeof body === 'function' ? body(close) : body;
  const sheet = h('div', { class: `sheet${opts.wide ? ' sheet--wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet__head' },
      h('h2', { class: 'sheet__title' }, title),
      h('button', { class: 'icon-btn', 'aria-label': 'Fermer', 'data-testid': 'fermer', onclick: close }, '✕'),
    ),
    h('div', { class: 'sheet__body' }, content),
  );
  modalRoot = h('div', { class: 'backdrop', onclick: (e: MouseEvent) => { if (e.target === modalRoot) close(); } }, sheet);
  document.body.appendChild(modalRoot);
  requestAnimationFrame(() => modalRoot?.classList.add('is-open'));
  return close;
}

/** Une fiche est-elle ouverte ? */
export function sheetOpen(): boolean {
  return !!modalRoot;
}

export function closeSheet(): void {
  modalRoot?.remove();
  modalRoot = null;
}

let toastTimer = 0;
export function toast(message: string, tone: 'bon' | 'mauvais' | 'neutre' = 'neutre'): void {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: `toast toast--${tone}`, role: 'status' }, message);
  document.body.appendChild(el);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.remove(), 2800);
}
