import { expect, test, type Page } from '@playwright/test';

async function closeSheet(page: Page): Promise<void> {
  const close = page.getByTestId('fermer');
  if (await close.isVisible()) await close.click();
}

test('parcours complet : carrière, mercato, tactique, match en direct, saison entière, sauvegarde', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?graine=2026');
  await expect(page.locator('.logo')).toContainText('CLUB');

  // nouvelle carrière avec un club de Ligue Horizon
  await page.getByTestId('nouvelle-carriere').click();
  await page.getByTestId('nom-coach').fill('Bot');
  await page.locator('[data-club="16"]').click();
  await page.getByTestId('signer').click();
  await expect(page.getByTestId('lancer-saison')).toBeVisible();

  // tactique : changer de système, de mentalité, échanger deux joueurs
  await page.locator('[data-tab=tactique]').click();
  await page.getByTestId('formation').selectOption('4-3-3');
  await page.getByTestId('mentalite').locator('[data-value=offensive]').click();
  await expect(page.getByTestId('mentalite').locator('.is-on')).toHaveAttribute('data-value', 'offensive');
  await page.locator('.token').nth(10).click();
  await page.locator('.bline').first().click();
  await page.getByTestId('compo-auto').click();

  // mercato : signer un joueur libre
  await page.locator('[data-tab=mercato]').click();
  await page.getByTestId('mercato-vue').locator('[data-value=libres]').click();
  const budgetBefore = await page.getByTestId('budget').textContent();
  await page.getByTestId('resultats-mercato').locator('.pline').first().click();
  await expect(page.getByTestId('fiche-joueur')).toBeVisible();
  await page.getByTestId('signer-joueur').click();
  await expect(page.getByTestId('budget')).not.toHaveText(budgetBefore ?? '');

  // effectif : la recrue apparaît, entraînement réglé
  await page.locator('[data-tab=effectif]').click();
  await expect(page.getByTestId('effectif').locator('.pline')).toHaveCount(26);
  await page.locator('[data-tab=club]').click();
  await page.getByTestId('entrainement').locator('[data-value=jeunes]').click();
  await expect(page.getByTestId('entrainement').locator('.is-on')).toHaveAttribute('data-value', 'jeunes');

  // lancer la saison et jouer le premier match en direct
  await page.locator('[data-tab=bureau]').click();
  await page.getByTestId('lancer-saison').click();
  await page.getByTestId('jouer-direct').click();
  await expect(page.getByTestId('minute')).not.toHaveText("0'", { timeout: 10_000 });
  // Retransmission : tribunes pleines, barre de dynamique, caméra serrée sur téléphone.
  await expect(page.getByTestId('dynamique')).toBeVisible();
  const cam = await page.evaluate(() => (window as unknown as { __kevcam: () => { zoom: number; fans: number; dynamique: number } }).__kevcam());
  expect(cam.fans).toBeGreaterThan(150);
  expect(cam.dynamique).toBeGreaterThanOrEqual(5);
  expect(cam.dynamique).toBeLessThanOrEqual(95);
  const vw = page.viewportSize()?.width ?? 1280;
  if (vw < 640) expect(cam.zoom).toBeGreaterThan(1.2);
  else expect(cam.zoom).toBeCloseTo(1, 1);
  // Ralenti du but : l'action repasse au ralenti, le badge DIRECT s'efface, un toucher le passe.
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => (window as unknown as { __kevralenti: () => boolean }).__kevralenti())).toBe(true);
  await expect(page.locator('.pitch-wrap.is-replay')).toBeVisible();
  await page.locator('.pitch-canvas').dispatchEvent('click');
  await expect(page.locator('.pitch-wrap.is-replay')).toHaveCount(0);
  const rp = await page.evaluate(() => (window as unknown as { __kevcam: () => { replays: number; replaying: boolean } }).__kevcam());
  expect(rp.replays).toBe(1);
  expect(rp.replaying).toBe(false);
  await page.getByTestId('consignes').click();
  await page.getByTestId('live-pressing').locator('[data-value=haut]').click();
  await page.getByTestId('changements').click();
  await page.getByTestId('panneau-changements').locator('[data-out]').nth(5).click();
  await page.getByTestId('panneau-changements').locator('[data-in]').first().click();
  await page.getByText('Reprendre le match').click();
  await page.getByTestId('fin-match').click();
  // Feuille de match : homme du match noté, statistiques en barres, aucun toast par-dessus le verdict.
  await expect(page.getByTestId('homme-du-match')).toBeVisible();
  expect(Number(await page.getByTestId('note-homme').textContent())).toBeGreaterThanOrEqual(3);
  await expect(page.getByTestId('feuille').locator('.feuille__stat')).toHaveCount(3);
  // Nos notes : une pastille par joueur entré en jeu, chacune avec son symbole de palier.
  const pastilles = page.getByTestId('nos-notes').locator('[data-palier]');
  expect(await pastilles.count()).toBeGreaterThanOrEqual(11);
  await expect(page.getByTestId('nos-notes').locator('.est-meilleur')).toHaveCount(1);
  await expect(page.getByTestId('moyenne')).toHaveText(/Moyenne \d+\.\d/);
  expect(await pastilles.first().locator('b i').textContent()).toMatch(/[★▲●▼]/);
  await page.getByTestId('terminer').click();
  await expect(page.getByTestId('resultats-journee')).toBeVisible();
  await closeSheet(page);

  // simuler toute la saison par l'interface
  for (let i = 0; i < 40; i++) {
    if (await page.getByTestId('bilan').isVisible() || await page.getByTestId('limoge').isVisible()) break;
    const quick = page.getByTestId('resultat-rapide');
    if (await quick.isVisible()) await quick.click();
    else await page.getByTestId('avancer').click();
    await closeSheet(page);
  }
  await expect(page.getByTestId('bilan')).toBeVisible();

  // classements remplis
  await page.locator('[data-tab=competitions]').click();
  await expect(page.getByTestId('classement-2').locator('tbody tr')).toHaveCount(12);

  // la partie survit à un rechargement
  await page.reload();
  await page.getByTestId('continuer').click();
  await expect(page.getByTestId('bilan')).toBeVisible();
  await page.getByTestId('saison-suivante').click();
  await expect(page.getByTestId('lancer-saison')).toBeVisible();
  await expect(page.locator('.topbar')).toContainText('Saison 2');

  expect(errors).toEqual([]);
});
