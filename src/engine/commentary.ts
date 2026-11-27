import type { Rng } from '../core/rng';

/** Phrases de commentaire. `{j}` = joueur, `{k}` = second joueur, `{c}` = club. */
const PHRASES = {
  but: [
    'BUUUT ! {j} trompe le gardien d\'une frappe sèche !',
    'BUT ! {j} surgit au second poteau et pousse le ballon au fond !',
    'BUT ! Quelle reprise de {j}, le stade explose !',
    'BUT ! {j} ajuste tranquillement à ras de terre.',
    'BUT ! Une tête rageuse de {j}, imparable !',
    'BUT ! {j} enroule dans la lucarne, c\'est magnifique !',
  ],
  passe: [' Service parfait de {k}.', ' Sur un caviar de {k}.', ' {k} avait tout vu.', ' Bien lancé par {k}.'],
  arret: [
    'Arrêt réflexe du gardien devant {j} !',
    '{j} frappe fort, le gardien se couche bien.',
    'Le portier claque en corner la tentative de {j}.',
    '{j} croit marquer, mais le gardien sort une parade décisive.',
  ],
  rate: [
    '{j} manque le cadre de peu.',
    'La frappe de {j} passe au-dessus.',
    '{j} trouve le poteau ! Le public a cru au but.',
    '{j} dévisse complètement sa reprise.',
    '{j} hésite et se fait contrer au dernier moment.',
  ],
  occasion: [
    '{c} accélère sur le côté droit…',
    'Joli mouvement collectif de {c}.',
    '{c} installe le pressing dans le camp adverse.',
    'Longue possession de {c}, qui cherche la faille.',
    'Contre-attaque rapide pour {c} !',
  ],
  jaune: ['Carton jaune pour {j}, tacle en retard.', '{j} est averti pour une faute tactique.', 'L\'arbitre sort le jaune : {j} a trop protesté.'],
  rouge: ['CARTON ROUGE ! {j} est expulsé !', 'Deuxième jaune pour {j}, c\'est l\'expulsion !'],
  blessure: ['{j} reste au sol, il se tient la cuisse… il ne pourra pas continuer.', '{j} grimace, touché à la cheville.'],
  penalty: ['Penalty ! Faute dans la surface, {j} s\'élance…'],
  remplacement: ['Changement : {j} entre à la place de {k}.'],
} as const;

export type PhraseKey = keyof typeof PHRASES;

export function phrase(rng: Rng, key: PhraseKey, vars: { j?: string; k?: string; c?: string }): string {
  const base = rng.pick(PHRASES[key]);
  return base
    .replace('{j}', vars.j ?? '')
    .replace('{k}', vars.k ?? '')
    .replace('{c}', vars.c ?? '');
}
