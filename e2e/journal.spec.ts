// La une de Kevclub (version 1.5) : verbe, entrées du menu, boutons accessibles, fil des affiches coupé en mouvement réduit.
import { expect, test } from '@playwright/test';

test('la une : « Coup d\'envoi », entrées du menu et boutons accessibles', async ({ page }) => {
  await page.goto('/?graine=2026');
  const go = page.getByRole('button', { name: /Coup d'envoi/ });
  await expect(go).toBeVisible();
  await expect(go).toHaveAttribute('data-testid', 'nouvelle-carriere');
  await expect(page.getByRole('button', { name: 'Importer une sauvegarde' })).toBeVisible();
  await expect(page.locator('.title button')).toHaveCount(2);
  await expect(page.getByText('Jouer', { exact: true })).toHaveCount(0);
  const b = (await go.boundingBox())!;
  expect(b.height).toBeGreaterThanOrEqual(48);
  // la manchette : aplat jaune de une, coins droits, encre vert-noir
  const style = await go.evaluate((e) => { const s = getComputedStyle(e); return { fond: s.backgroundColor, image: s.backgroundImage, coin: s.borderTopLeftRadius, encre: s.color }; });
  expect(style).toEqual({ fond: 'rgb(242, 194, 48)', image: 'none', coin: '0px', encre: 'rgb(16, 36, 28)' });
  // focus clavier visible
  await page.keyboard.press('Tab');
  await expect(go).toBeFocused();
  expect(await go.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('solid');
  // le fil des affiches est décoratif et défile
  const fil = page.getByTestId('bandeau');
  await expect(fil).toHaveAttribute('aria-hidden', 'true');
  await expect(fil).toContainText('RPA – OVA');
  expect(await fil.locator('.bandeau__defile').evaluate((e) => getComputedStyle(e).animationName)).toBe('bandeau-defile');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // le bureau : coup d'envoi du match, brève à côté
  await go.click();
  await page.locator('.pick__club').first().click();
  await page.getByTestId('signer').click();
  await page.getByTestId('lancer-saison').click();
  const direct = page.getByTestId('jouer-direct');
  await expect(direct).toContainText("Coup d'envoi");
  await expect(direct).toContainText('Match en direct');
  for (const btn of [direct, page.getByTestId('resultat-rapide')]) {
    const r = (await btn.boundingBox())!;
    expect(r.height).toBeGreaterThanOrEqual(48);
    expect(await btn.evaluate((e) => getComputedStyle(e).borderTopLeftRadius)).toBe('0px');
  }
});

test('mouvement réduit : le fil des affiches ne bouge plus', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  const piste = page.getByTestId('bandeau').locator('.bandeau__defile');
  await expect(piste).toBeVisible();
  expect(await piste.evaluate((e) => ({ nom: getComputedStyle(e).animationName, t: getComputedStyle(e).transform }))).toEqual({ nom: 'none', t: 'none' });
  await ctx.close();
});
