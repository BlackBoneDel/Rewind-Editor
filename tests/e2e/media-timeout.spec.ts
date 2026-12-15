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
    window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) =>
      original(handler, delay === 15000 ? 30 : delay, ...args)) as typeof window.setTimeout;
  });
  await page.goto('/');
  await expect(page.locator('.saved')).toContainText('Guardado');
  const input = page.locator('input[type=file]').first();
  await input.setInputFiles({ name: 'atascado.webm', mimeType: 'video/webm', buffer: Buffer.from('no metadata') });
  await expect(page.locator('.toast[role=status]')).toContainText('La lectura de atascado.webm tardó demasiado');
  await expect(page.getByRole('button', { name: 'Añadir atascado.webm', exact: true })).toHaveCount(0);
  await input.setInputFiles(resolve('tests/fixtures/tono.wav'));
  await page.getByRole('button', { name: 'Audio', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Añadir tono.wav', exact: true })).toBeVisible({ timeout: 30000 });
});
