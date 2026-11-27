# Kevclub

Jeu de gestion de club de football **original**, jouable sur téléphone et ordinateur.
24 clubs fictifs, deux ligues (Ligue Étoile, Ligue Horizon) avec montées et descentes, la Coupe des Lampions, un mercato vivant et un conseil d'administration qui juge vos résultats.

## Ce qu'on fait dans le jeu
- **Effectif** : 25 joueurs générés (6 attributs, potentiel caché en étoiles, forme, moral, contrat, blessures, suspensions).
- **Tactique** : 5 systèmes, mentalité, pressing, composition au toucher sur le terrain, banc de 7.
- **Match en direct** : moteur minute par minute, terrain animé, commentaires, consignes et changements en cours de match, tirs au but en coupe.
- **Mercato** : offres, contre-propositions, joueurs libres, ventes, prolongations ; fenêtres d'été et d'hiver.
- **Club** : finances détaillées (billetterie, TV, sponsors, salaires), programme d'entraînement, centre de formation, palmarès.
- **Carrière** : saisons enchaînées, objectifs du conseil, limogeage possible.

## Technique
- TypeScript strict + Vite, sans framework (léger sur mobile : ~35 Ko gzip de JS).
- Moteur pur et déterministe (`src/engine`), séparé de l'interface (`src/ui`). Aucun fichier de plus de 450 lignes (règle ESLint).
- Sauvegarde versionnée (`src/save`) : empreinte anti-corruption, copie de secours automatique, migrations, export/import.
- Tests : Vitest (moteur) + Playwright (parcours complet d'une saison sur mobile et ordinateur).
- CI GitHub Actions bloquante (types, lint, tests, build, parcours) puis déploiement GitHub Pages.

```bash
npm ci
npm run dev        # jeu en local
npm run qa         # tout : types, lint, tests, build, parcours navigateur
```

## Illustrations
Peintures gouache « affiche de foot rétro » générées par Codex : `cd art && python3 ecrire_prompts.py && ./tout.sh && ./convertir.sh`.
Sans illustrations, le jeu affiche des dégradés peints en CSS.
