/**
 * Parcours complet de l'appli Android de KEVCLUB sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, carrière
 * signée au doigt, onglets, fiche joueur, match en direct (pause, fin, résultats), bouton retour
 * à chaque étape, arrière-plan (match en pause, carrière sauvegardée), paysage, cadence d'images,
 * puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, shot, sh, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const etat = (page) => page.evaluate(() => window.__kevretour());

/** Bouton retour, puis attente de l'état attendu (écran, fiche, onglet, match). */
async function retourVers(page, libelle, attendu) {
  await back();
  const ok = await until(page, libelle, (a) => {
    const e = window.__kevretour();
    return Object.entries(a).every(([k, v]) => e[k] === v);
  }, 8000, attendu);
  if (ok) check(true, libelle);
  else await diag(libelle);
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => !!window.__kevretour && window.__kevretour().ecran === 'titre' && !!document.querySelector('[data-testid=nouvelle-carriere]'), 60000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['400 20px Anton', '600 20px "Barlow Condensed"', '400 20px Barlow'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Anton', 'Barlow Condensed', 'Barlow'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVCLUB natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Nouvelle carrière : le retour ramène au titre ; puis un club est signé au doigt.
  await tapOn(page, '[data-testid=nouvelle-carriere]');
  await until(page, 'création de carrière au toucher', () => window.__kevretour().ecran === 'nouvelle');
  await retourVers(page, 'retour sur la création de carrière : titre', { ecran: 'titre' });
  await tapOn(page, '[data-testid=nouvelle-carriere]');
  await until(page, 'création de carrière', () => !!document.querySelector('[data-club="16"]'));
  await tapOn(page, '[data-club="16"]');
  await until(page, 'club choisi', () => !document.querySelector('[data-testid=signer]')?.disabled);
  await tapOn(page, '[data-testid=signer]');
  await until(page, 'bureau du club signé', () => window.__kevretour().ecran === 'jeu' && !!document.querySelector('[data-testid=lancer-saison]'), 15000);
  await shot('2-bureau');

  // Onglets au doigt ; la fiche joueur se referme au retour, l'onglet ramène au bureau.
  await tapOn(page, '[data-tab=effectif]');
  await until(page, "onglet de l'effectif", () => window.__kevretour().onglet === 'effectif' && !!document.querySelector('[data-testid=effectif] .pline'));
  await tapOn(page, '[data-testid=effectif] .pline');
  await until(page, 'fiche joueur au toucher', () => window.__kevretour().fiche);
  await shot('3-fiche');
  await retourVers(page, 'retour sur la fiche joueur : elle se referme, l’effectif reste', { fiche: false, onglet: 'effectif' });
  await retourVers(page, "retour dans l'effectif : bureau", { ecran: 'jeu', onglet: 'bureau' });

  // Match en direct au doigt : le retour met en pause puis reprend.
  await tapOn(page, '[data-testid=lancer-saison]');
  await until(page, 'saison lancée', () => !!document.querySelector('[data-testid=jouer-direct]'), 15000);
  await tapOn(page, '[data-testid=jouer-direct]');
  await until(page, 'match en direct', () => window.__kevretour().match === 'cours' && document.querySelector('[data-testid=minute]')?.textContent !== "0'", 20000);
  await shot('4-match');
  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en match : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);
  await retourVers(page, "retour en plein match : pause (l'appli ne se ferme pas)", { ecran: 'match', match: 'pause' });
  const minute = await page.evaluate(() => document.querySelector('[data-testid=minute]').textContent);
  await sleep(1500);
  check((await page.evaluate(() => document.querySelector('[data-testid=minute]').textContent)) === minute, `le match est figé en pause (${minute})`);
  await retourVers(page, 'retour en pause : le match reprend', { match: 'cours' });

  // Arrière-plan (bouton accueil) : match en pause, carrière sauvegardée.
  await page.evaluate(() => localStorage.removeItem('kevclub.partie'));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => !!localStorage.getItem('kevclub.partie'));
  const e = await etat(page);
  if (!check(sauve && e.ecran === 'match' && e.match === 'pause', `après un passage en arrière-plan : match en pause, carrière sauvegardée (${sauve}, ${JSON.stringify(e)})`)) await diag('après accueil');

  // Paysage (téléphone tenu à l'horizontale) : terrain et commandes visibles.
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const inside = (sel) => { const el = document.querySelector(sel); el?.scrollIntoView({ block: 'nearest' }); const b = el?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1; };
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, terrain: inside('canvas'), pause: inside('[data-testid=pause-match]'), fin: inside('[data-testid=fin-match]') };
  });
  check(land.landscape && !land.overflow && land.terrain && land.pause && land.fin, `paysage : terrain et commandes visibles (${JSON.stringify(land)})`);
  await shot('5-paysage');
  await rotate(page, 0);

  // Fin du match au doigt ; le retour passe aux résultats, referme leur fiche, puis remonte au titre.
  await tapOn(page, '[data-testid=fin-match]');
  await until(page, 'match terminé', () => window.__kevretour().match === 'fini', 15000);
  await retourVers(page, 'retour sur le match terminé : résultats de la journée', { ecran: 'jeu', fiche: true });
  check(await page.evaluate(() => !!document.querySelector('[data-testid=resultats-journee]')), 'la fiche des résultats de la journée est affichée');
  await retourVers(page, 'retour sur les résultats : bureau', { ecran: 'jeu', fiche: false, onglet: 'bureau' });
  await retourVers(page, 'retour depuis le bureau : titre', { ecran: 'titre' });
  check(await page.evaluate(() => !!localStorage.getItem('kevclub.partie') && !!document.querySelector('[data-testid=continuer]')), 'carrière sauvegardée : « Continuer » proposé au titre');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (err) {
  error = err;
  // Page de la WebView disparue : on garde la trace d'Android (plantage du moteur de rendu ?).
  if (/closed/.test(String(err))) {
    await diag('page de la WebView fermée').catch(() => {});
    console.log((await sh('logcat -d -v time').catch(() => '')).split('\n').filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM/i.test(l)).slice(-40).map((l) => '      | ' + l.trim()).join('\n'));
  }
}
await finish(error);
