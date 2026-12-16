import { expect,test } from '@playwright/test';

test('navega por cortes de todas las pistas sin crear ediciones',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('.timeline-clip.image').click();await page.locator('.ruler').click({position:{x:280,y:10}});await page.getByRole('button',{name:'Dividir clip en el cabezal (C)'}).click();
  await expect(page.locator('.timeline-clip.image')).toHaveCount(2);await page.getByRole('button',{name:'Ir al inicio',exact:true}).click();
  const time=page.locator('.timecode');await expect(time).toHaveText('00:00:00:00');
  await page.getByRole('button',{name:'Ir al corte siguiente'}).click();await expect(time).toHaveText('00:00:04:00');
  await page.getByRole('button',{name:'Ir al corte siguiente'}).click();await expect(time).toHaveText('00:00:08:00');
  await page.getByRole('button',{name:'Ir al corte anterior'}).click();await expect(time).toHaveText('00:00:04:00');
  await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
});
test('la navegación es accesible y visible en una pantalla estrecha',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  for(const label of ['Ir al corte anterior','Ir al corte siguiente']){const button=page.getByRole('button',{name:label});await expect(button).toBeVisible();const box=await button.boundingBox();expect(box).not.toBeNull();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(390);}
  await page.getByRole('button',{name:'Ir al corte siguiente'}).click();await expect(page.locator('.timecode')).toHaveText('00:00:08:00');
});
