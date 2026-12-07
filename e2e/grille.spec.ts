// Grille « top 10 mobile », mesurée sur deux téléphones tenus debout (412 × 915 et 360 × 640) :
// un seul gros bouton sous le pouce, un toucher avant le premier geste, main fantôme jusqu'au premier
// match puis plus jamais, verdict en file, cibles d'au moins 44 px, textes à 4,5:1 au moins.
import { expect, test, type Page } from '@playwright/test';
import { boiteStable, contrastes, petitesCibles, toucher } from './support/mesures';

const TELEPHONES = [{ nom: 'grand', width: 412, height: 915 }, { nom: 'petit', width: 360, height: 640 }] as const;

/** Textes lisibles et cibles assez grandes sur l'écran affiché. */
async function ecranConforme(page: Page, ecran: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && innerWidth === screen.width), `${ecran} : la page ne déborde pas en largeur`).toBe(true);
  const cibles = await petitesCibles(page);
  expect(cibles, `${ecran} : cibles de moins de 44 px`).toEqual([]);
  const textes = await contrastes(page);
  expect(textes.length, `${ecran} : des textes sont mesurés`).toBeGreaterThan(0);
  if (process.env.MARGES) console.log(ecran, textes.slice(0, 3).map((t) => `${t.ratio.toFixed(2)} ${t.quoi} «${t.texte}»`).join(' | '));
  const faibles = textes.filter((t) => t.ratio < 4.5).map((t) => `${t.ratio.toFixed(2)} ${t.quoi} « ${t.texte} »`);
  expect(faibles, `${ecran} : textes sous 4,5:1`).toEqual([]);
}

/** Le gros bouton de l'accueil : seul de sa couleur, 240 × 52 au moins, centré entre 72 et 79 % de la hauteur. */
async function boutonPrincipal(page: Page, testid: string): Promise<void> {
  const h = page.viewportSize()!.height;
  await expect(page.locator('.title .btn--primary')).toHaveCount(1);
  const bouton = page.getByTestId(testid);
  await expect(bouton).toHaveClass(/btn--primary/);
  const b = await boiteStable(bouton);
  expect(b.width, 'largeur du bouton principal').toBeGreaterThanOrEqual(240);
  expect(b.height, 'hauteur du bouton principal').toBeGreaterThanOrEqual(52);
  const centre = (b.y + b.height / 2) / h;
  expect(centre, `centre du bouton à ${(centre * 100).toFixed(1)} % de la hauteur`).toBeGreaterThanOrEqual(0.72);
  expect(centre).toBeLessThanOrEqual(0.79);
  expect(parseFloat(await bouton.evaluate((e) => getComputedStyle(e).fontSize)), 'texte du bouton : 20 px au moins').toBeGreaterThanOrEqual(20);
  // le reste est discret : des liens soulignés, pas des boutons pleins
  const autres = page.locator('.title button:not(.btn--primary)');
  for (let i = 0; i < await autres.count(); i++) await expect(autres.nth(i)).toHaveClass(/btn--link/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

const mainSur = (page: Page, cible: string) => page.locator(`[data-guide="${cible}"] [data-testid=guide-main]`);

for (const tel of TELEPHONES) {
  test(`grille sur ${tel.nom} téléphone (${tel.width} × ${tel.height})`, async ({ browser }, info) => {
    test.skip(info.project.name !== 'mobile', 'la grille se mesure sur téléphone, une seule fois');
    const ctx = await browser.newContext({ viewport: { width: tel.width, height: tel.height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    let t0 = Date.now();
    await page.goto('/?graine=2026');

    // 1. Accueil : pas de logo de studio, un seul gros bouton.
    await expect(page.locator('.logo')).toBeVisible();
    expect(Date.now() - t0, 'accueil jouable en moins de 4 s').toBeLessThan(4000);
    await boutonPrincipal(page, 'nouvelle-carriere');
    await expect(page.getByTestId('nouvelle-carriere')).toContainText("Coup d'envoi");
    await ecranConforme(page, 'accueil');

    // Chronomètre du premier geste : on repart d'un lancement neuf (les mesures ci-dessus ne comptent pas).
    t0 = Date.now();
    await page.reload();
    await expect(page.getByTestId('nouvelle-carriere')).toBeVisible();

    // 2. Un seul toucher, et le joueur choisit déjà son club : la main lui montre un écusson.
    let touchers = 0;
    await toucher(page.getByTestId('nouvelle-carriere')); touchers++;
    const main = mainSur(page, 'ecusson');
    await expect(main).toBeVisible();
    expect(await main.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    await expect(page.getByTestId('guide-consigne')).toHaveText('Touche un écusson : chaque club est un défi.');
    // cible éclairée, reste assombri (avec filter)
    expect(await page.locator('.pick__top').evaluate((e) => getComputedStyle(e).filter)).toContain('brightness');
    expect(await page.locator('[data-guide=ecusson]').evaluate((e) => getComputedStyle(e).filter)).toBe('none');
    // toucher « à travers » la main : le doigt tombe sur le dessin de la main, l'écusson répond
    const ecusson = page.locator('[data-guide=ecusson]');
    const be = await boiteStable(ecusson);
    const bm = (await main.boundingBox())!;
    const x = Math.min(bm.x + bm.width * 0.45, be.x + be.width - 4);
    const y = Math.min(bm.y + bm.height * 0.5, be.y + be.height - 4);
    expect(await page.evaluate(([px, py]) => document.elementFromPoint(px!, py!)?.closest('[data-guide]')?.getAttribute('data-guide') ?? null, [x, y])).toBe('ecusson');
    expect(touchers, 'touchers avant le premier geste de jeu').toBeLessThanOrEqual(2);
    await page.touchscreen.tap(x, y);
    await expect(ecusson).toHaveClass(/is-on/);
    expect(Date.now() - t0, 'premier geste en moins de 10 s').toBeLessThan(10_000);

    // 3. Une étape à la fois : signature, coup d'envoi de la saison, premier match.
    await expect(main).toHaveCount(0);
    await expect(mainSur(page, 'signer')).toBeVisible();
    await expect(page.getByTestId('guide-main')).toHaveCount(1);
    await toucher(page.getByTestId('signer'));
    await expect(mainSur(page, 'lancer-saison')).toBeVisible();
    await expect(page.getByTestId('guide-consigne')).toHaveText('Ton équipe est prête : lance la saison.');
    // la main ne suit pas le joueur dans les autres onglets
    await toucher(page.locator('[data-tab=effectif]'));
    await expect(page.getByTestId('guide-main')).toHaveCount(0);
    await toucher(page.locator('[data-tab=bureau]'));
    await toucher(page.getByTestId('lancer-saison'));
    await expect(mainSur(page, 'jouer-direct')).toBeVisible();
    await toucher(page.getByTestId('jouer-direct'));
    await expect(page.getByTestId('minute')).not.toHaveText("0'", { timeout: 10_000 });
    await expect(page.getByTestId('guide-main')).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kevclub.profil') ?? '{}'))).toEqual({ version: 1, guideFait: true });
    // en pause, le temps de mesurer (les commentaires arrivent en fondu)
    await toucher(page.getByTestId('pause-match'));
    await boiteStable(page.getByTestId('commentaires').locator('li').first());
    await ecranConforme(page, 'match en direct');
    // Écart 2 du comparatif : glisser le doigt sur les commentaires ne surligne rien. Ton club est repéré au tableau.
    const fil = await page.getByTestId('commentaires').boundingBox();
    await page.mouse.move(fil!.x + 10, fil!.y + 10);
    await page.mouse.down();
    await page.mouse.move(fil!.x + fil!.width - 10, fil!.y + fil!.height - 10, { steps: 6 });
    await page.mouse.up();
    expect(await page.evaluate(() => getSelection()?.toString() ?? ''), 'aucun texte surligné au glisser').toBe('');
    await expect(page.getByTestId('mon-club')).toContainText('Toi');
    await toucher(page.getByTestId('pause-match'));

    // 4. Coup de sifflet final : le verdict arrive en file, toutes les 300 ms, la suite puis le bouton en dernier.
    if (tel.nom === 'petit') await page.emulateMedia({ reducedMotion: 'reduce' });
    await toucher(page.getByTestId('fin-match'));
    const verdict = page.getByTestId('verdict');
    await expect(verdict).toBeVisible();
    const file = await verdict.locator('.file').evaluateAll((els) => els.map((e) => ({ rang: Number(getComputedStyle(e).getPropertyValue('--i')), delai: getComputedStyle(e).animationDelay, nom: getComputedStyle(e).animationName, id: e.getAttribute('data-testid') })));
    expect(file.map((f) => f.rang)).toEqual(file.map((_, i) => i));
    expect(file.at(-1)!.id).toBe('terminer');
    expect(file.at(-2)!.id).toBe('verdict-suite');
    if (tel.nom === 'petit') expect(file.every((f) => f.nom === 'none'), 'mouvement réduit : aucune attente').toBe(true);
    else expect(file.map((f) => f.delai)).toEqual(file.map((_, i) => (i === 0 ? '0s' : `${(i * 0.3).toFixed(1).replace(/\.0$/, '')}s`)));
    const issue = await verdict.getAttribute('data-issue');
    expect(['victoire', 'nul', 'defaite']).toContain(issue);
    await expect(page.getByTestId('verdict-phrase')).toContainText(/\d+-\d+|tirs au but/);
    // l'échec dit pourquoi ; la victoire et le nul n'ont pas de reproche
    await expect(page.getByTestId('verdict-raison')).toHaveCount(issue === 'defaite' ? 1 : 0);
    await boiteStable(page.getByTestId('terminer'));
    await ecranConforme(page, 'verdict');
    // on repart en un toucher
    await toucher(page.getByTestId('terminer'));
    await expect(page.getByTestId('resultats-journee')).toBeVisible();
    await boiteStable(page.locator('.sheet'));
    await expect(page.locator('.backdrop')).toHaveClass(/is-open/);
    await expect(page.getByTestId('resultats-journee').getByTestId('verdict')).toBeVisible();
    await boiteStable(page.getByTestId('resultats-journee').getByTestId('verdict-suite'));
    await ecranConforme(page, 'résultats de la journée');
    await toucher(page.getByTestId('fermer'));
    await expect(page.locator('.backdrop')).toHaveCount(0);

    // 5. Tous les onglets : cibles et textes.
    await ecranConforme(page, 'bureau');
    for (const onglet of ['effectif', 'tactique', 'mercato', 'competitions', 'club'] as const) {
      await toucher(page.locator(`[data-tab=${onglet}]`));
      await expect(page.locator(`[data-tab=${onglet}]`)).toHaveAttribute('aria-current', 'page');
      await ecranConforme(page, onglet);
    }
    await toucher(page.locator('[data-tab=effectif]'));
    await toucher(page.getByTestId('effectif').locator('.pline').first());
    await expect(page.getByTestId('fiche-joueur')).toBeVisible();
    await boiteStable(page.locator('.sheet'));
    await ecranConforme(page, 'fiche joueur');
    await toucher(page.getByTestId('fermer'));

    // 6. Au retour : « Continuer » est le seul gros bouton, et la main ne revient plus, même pour une nouvelle carrière.
    await page.reload();
    await boutonPrincipal(page, 'continuer');
    await ecranConforme(page, 'accueil avec une carrière');
    await toucher(page.getByTestId('continuer'));
    await expect(page.getByTestId('prochain-match').or(page.getByTestId('avancer'))).toBeVisible();
    await expect(page.getByTestId('guide-main')).toHaveCount(0);
    await page.reload();
    await toucher(page.getByTestId('nouvelle-carriere'));
    await expect(page.locator('[data-club="16"]')).toBeVisible();
    await expect(page.getByTestId('guide-main')).toHaveCount(0);
    await ecranConforme(page, 'choix du club');
    await toucher(page.locator('[data-club="16"]'));
    await expect(page.getByTestId('signer')).toBeEnabled();
    await ecranConforme(page, 'club choisi');

    expect(erreurs).toEqual([]);
    await ctx.close();
  });
}
