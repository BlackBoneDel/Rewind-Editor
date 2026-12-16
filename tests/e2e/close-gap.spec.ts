import { test, expect } from '@playwright/test';

async function setup(page:import('@playwright/test').Page){
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('.timeline-clip.image').click();
  await page.getByRole('button',{name:'Duplicar clip al final de la pista'}).click();
  await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
}
const button='Cerrar hueco anterior en esta pista';

test('cierra hueco en la pista, deshace, rehace y persiste',async({page})=>{
  await setup(page);
  const start=page.locator('label').filter({hasText:'Inicio'}).locator('input');await start.fill('12');await expect(start).toHaveValue('12');
  await page.getByRole('button',{name:button}).click();await expect(start).toHaveValue('8');
  await expect(page.getByRole('status')).toContainText('Hueco anterior cerrado');
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(start).toHaveValue('12');
  await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(start).toHaveValue('8');
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();
  const clips=page.locator('.timeline-clip.image');await expect(clips).toHaveCount(2);await expect(clips.nth(1)).toHaveCSS('left','560px');
});
test('no cierra cuando hay un clip anterior solapado',async({page})=>{
  await setup(page);const start=page.locator('label').filter({hasText:'Inicio'}).locator('input');await start.fill('4');
  await page.getByRole('button',{name:button}).click();await expect(page.getByRole('status')).toContainText('clips anteriores superpuestos');await expect(start).toHaveValue('4');
});
test('respeta el bloqueo de pista y comunica ausencia de hueco',async({page})=>{
  await setup(page);const start=page.locator('label').filter({hasText:'Inicio'}).locator('input');
  await page.getByRole('button',{name:button}).click();await expect(page.getByRole('status')).toContainText('No hay hueco');
  await start.fill('12');await page.getByRole('button',{name:'Bloquear Video 1'}).click();await page.getByRole('button',{name:button}).click();
  await expect(page.getByRole('status')).toContainText('pista está bloqueada');await expect(start).toHaveValue('12');
});
test('la herramienta puede usarse en una pantalla estrecha',async({page})=>{
  await page.setViewportSize({width:390,height:844});await setup(page);
  const control=page.getByRole('button',{name:button});await expect(control).toBeVisible();
  const box=await control.boundingBox();expect(box).not.toBeNull();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(390);
  await control.click();await expect(page.getByRole('status')).toContainText('No hay hueco');
});
