import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';

test('recupera la importación si el navegador no entrega metadatos ni error', async ({ page }) => {
  await page.addInitScript(() => {
    const create = document.createElement.bind(document);
    let blockNextMedia = true;
    document.createElement = function (...args: Parameters<Document['createElement']>) {
      const element = create(...args);
      if (blockNextMedia && (args[0] === 'video' || args[0] === 'audio')) {
        blockNextMedia = false;
        // Simula un elemento que nunca termina de cargar, sin depender de un códec real.
        Object.defineProperty(element, 'src', { configurable: true, set() {} });
      }
      return element;
    } as typeof document.createElement;
    const original = window.setTimeout.bind(window);
    (window as unknown as { shortenMetadataTimeout: boolean }).shortenMetadataTimeout = false;
    window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) => {
      if (delay === 15000 && (window as unknown as { shortenMetadataTimeout: boolean }).shortenMetadataTimeout) {
        (window as unknown as { shortenMetadataTimeout: boolean }).shortenMetadataTimeout = false;
        return original(handler, 30, ...args);
      }
      return original(handler, delay, ...args);
    }) as typeof window.setTimeout;
  });
  await page.goto('/?project=legacy');
  await expect(page.locator('.saved')).toContainText('Guardado');
  await page.evaluate(() => { (window as unknown as { shortenMetadataTimeout: boolean }).shortenMetadataTimeout = true; });
  const input = page.locator('input[type=file]').first();
  await input.setInputFiles({ name: 'atascado.webm', mimeType: 'video/webm', buffer: Buffer.from('no metadata') });
  await expect(page.locator('.toast[role=status]')).toContainText('La lectura de atascado.webm tardó demasiado');
  await expect(page.getByRole('button', { name: 'Añadir atascado.webm', exact: true })).toHaveCount(0);
  await input.setInputFiles(resolve('tests/fixtures/tono.wav'));
  await expect(page.locator('.toast[role=status]')).toContainText('“tono.wav” está listo para usar.', { timeout: 30000 });
  await page.getByRole('button', { name: 'Audio', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Añadir tono.wav', exact: true })).toBeVisible();
});
