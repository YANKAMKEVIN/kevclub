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

## Prise en main (grille « top 10 mobile », version 1.3)
- **Accueil** : un seul gros bouton, sous le pouce (centré à 75,5 % de la hauteur, 68 px de haut) : « Coup d'envoi » pour un nouveau joueur, « Continuer » ensuite. « Nouvelle carrière » et « Importer » sont de simples liens.
- **Premier lancement** : un toucher, et on choisit déjà son club. Une main fantôme montre une étape à la fois (un écusson, la signature, le lancement de la saison, le premier match), éclaire la cible et assombrit le reste ; elle laisse passer les touchers et disparaît pour de bon au premier match (`src/engine/guide.ts`, profil versionné `src/save/profil.ts`).
- **Verdict de match** : huit titres de victoire qui tournent, une phrase qui nomme la performance, la raison d'une défaite, puis ce qui attend le club ; les lignes arrivent en file toutes les 300 ms (`src/engine/praise.ts`).
- **Lisibilité** : cibles d'au moins 44 px, textes à 4,5:1 au moins (mesurés sur les pixels affichés), jamais d'information portée par la couleur seule (★ ▲ ▼ au classement, ≠ hors poste, lettres sur les pastilles), couleurs distinctes en protanopie, deutéranopie et tritanopie (`tests/palette.test.ts`).

## Match en direct, façon retransmission (version 1.4)
- **Le stade** : tribunes pleines aux couleurs des deux clubs (les visiteurs groupés dans leur coin), projecteurs, panneaux publicitaires, terrain vu depuis la tribune en perspective, buts avec filets.
- **Les joueurs** : silhouettes en maillot, short et numéro, qui courent ; le porteur du ballon est cerclé d'or.
- **La caméra** : serrée sur téléphone, elle suit le ballon ; large sur ordinateur. Sur un tir, le ballon part en cloche vers le but.
- **Le but** : le ballon file au fond, puis flash, tremblement, confettis aux couleurs du club, sa tribune qui saute, « BUT ! » avec le buteur, la minute et le score, et le téléphone qui vibre (rien de tout ça en mouvements réduits).
- **La dynamique** : une barre aux couleurs des deux clubs montre qui pousse, comme dans les vrais jeux de gestion (`src/ui/screens/broadcast.ts`, testé dans `tests/broadcast.test.ts`).

## Le journal sportif (version 1.5)
L'interface est imprimée comme la une d'un quotidien sportif (`src/ui/journal.css`) :
- **Matière** : papier journal, filets d'encre, colonnes ; plus de cartes ni de boutons arrondis.
- **Lettrage** : Anton condensée pour les titres, le score, les manchettes.
- **Boutons** : l'action est une *manchette* (pavé jaune de une #F2C230, encre #10241C, double filet, décalée comme un placard collé) ; les choix secondaires sont des *brèves* (papier blanc, filet rouge #C23B22).
- **Vocabulaire** : « Coup d'envoi » à la place de « Jouer », à l'accueil comme au bureau.
- **Mouvement** : en haut de la une, le fil des affiches de la première journée défile lentement (`src/ui/components/bandeau.ts`) ; il s'arrête en mouvements réduits.
- **HUD** : le budget est un encadré jaune, l'onglet actif un pavé de une, le score un encadré de résultats, « Toi » et « Direct » des étiquettes rouges, la consigne de la main fantôme un bandeau « Flash ». Les effets de but (« BUT ! », score qui saute, confettis) sont inchangés.

![Avant / après sur téléphone](docs/captures/mobile-avant-apres.webp)

## Le ralenti du but (version 1.6)

Comme à la télé, quand ton club marque, l'action repasse au ralenti juste après la célébration : caméra plus serrée qui suit le ballon, bandes noires, badge « RALENTI » qui clignote, trace dorée du ballon et barre de lecture. Le rendu garde en mémoire les dernières secondes (ballon et 22 joueurs). Un toucher sur le terrain passe le ralenti. Il ne s'affiche pas pour les buts adverses, en vitesse ×4, avec les mouvements réduits ni quand on saute à la fin du match. Choix et lecture testés dans `tests/replay.test.ts`, parcours vérifié en e2e.

## La feuille de match (version 1.7)

À la fin d'un match en direct, le verdict s'enrichit d'une vraie feuille de match :

- **homme du match** : la meilleure note des deux équipes (sur 10), avec son poste, son club et ce qui la lui a valu (but, doublé, passes décisives, arrêts) ;
- **les buts** : minute, buteur et passeur, du côté de l'équipe qui a marqué ;
- **statistiques** : possession, tirs et tirs cadrés en barres aux couleurs des deux clubs.

Quand on saute à la fin du match, l'expulsion ne s'affiche plus par-dessus le verdict (elle reste dans le fil). Règles testées dans `tests/feuille.test.ts`.

## Appli Android

L'APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevclub/releases/latest/download/kevclub.apk> (l'ouvrir, puis autoriser l'installation).

- Plein écran, écran toujours allumé, icône et écran de démarrage tirés des peintures du jeu (la coupe levée).
- Bouton retour :
  - il referme d'abord la fiche ouverte (joueur, consignes, changements, résultats) ;
  - en plein match, il met en pause, puis reprend ; match terminé, il passe aux résultats de la journée ;
  - dans le jeu, chaque onglet ramène au bureau, le bureau et la création de carrière au titre (carrière sauvegardée) ;
  - au titre, il quitte l'appli.
- Quand l'appli passe derrière, le match se met en pause, le son se coupe et la carrière est sauvegardée.
- Tout est embarqué, polices comprises : l'appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l'APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : carrière signée, onglets, match en direct, bouton retour, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevclub` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Technique
- TypeScript strict + Vite, sans framework (léger sur mobile : ~35 Ko gzip de JS).
- Moteur pur et déterministe (`src/engine`), séparé de l'interface (`src/ui`). Aucun fichier de plus de 450 lignes (règle ESLint).
- Sauvegarde versionnée (`src/save`) : empreinte anti-corruption, copie de secours automatique, migrations, export/import.
- Tests : Vitest (moteur, guide, verdict, palette) + Playwright (parcours complet d'une saison sur mobile et ordinateur, et `e2e/grille.spec.ts` : bouton d'accueil, touchers avant de jouer, main fantôme, verdict, cibles et contrastes sur 412 × 915 et 360 × 640).
- CI GitHub Actions bloquante (types, lint, tests, build, parcours) puis déploiement GitHub Pages.

```bash
npm ci
npm run dev        # jeu en local
npm run qa         # tout : types, lint, tests, build, parcours navigateur
PORT=38417 npm run qa   # idem sur un port au choix (machine partagée)
```

## Illustrations
Peintures gouache « affiche de foot rétro » générées par Codex : `cd art && python3 ecrire_prompts.py && ./tout.sh && ./convertir.sh`.
Sans illustrations, le jeu affiche des dégradés peints en CSS.
