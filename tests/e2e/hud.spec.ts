import {expect,test} from '@playwright/test';

test('mueve el HUD, conserva su posición y permite restablecerlo',async({page})=>{
 await page.setViewportSize({width:1280,height:900});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 const hud=page.locator('.transport'),grip=page.getByRole('button',{name:'Mover controles del visor'});const before=await grip.boundingBox();expect(before).toBeTruthy();
 await page.mouse.move(before!.x+before!.width/2,before!.y+before!.height/2);await page.mouse.down();await page.mouse.move(before!.x-120,before!.y-180,{steps:8});await page.mouse.up();
 await expect(hud).toHaveClass(/transport-floating/);const moved=(await hud.boundingBox())!;expect(moved.y).toBeLessThan(before!.y-100);expect(moved.x).toBeGreaterThanOrEqual(0);
 await page.getByRole('button',{name:'Reproducir',exact:true}).click();await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();await page.getByRole('button',{name:'Pausar',exact:true}).click();
 await page.reload();await expect(hud).toHaveClass(/transport-floating/);const restored=(await hud.boundingBox())!;expect(restored.x).toBeCloseTo(moved.x,0);expect(restored.y).toBeCloseTo(moved.y,0);
 await page.setViewportSize({width:600,height:650});await expect.poll(async()=>{const r=(await hud.boundingBox())!;return r.x+r.width<=601&&r.y+r.height<=651;}).toBe(true);
 await page.getByRole('button',{name:'Restablecer controles del visor'}).click();await expect(hud).not.toHaveClass(/transport-floating/);expect(await page.evaluate(()=>localStorage.getItem('rewind-viewer-hud-position'))).toBeNull();
});
test('el HUD se mueve con teclado sin desplazar el cabezal',async({page})=>{
 await page.setViewportSize({width:1280,height:900});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');const grip=page.getByRole('button',{name:'Mover controles del visor'});await grip.focus();const time=await page.locator('.timecode').textContent();await page.keyboard.press('ArrowUp');const hud=page.locator('.transport');await expect(hud).toHaveClass(/transport-floating/);const first=(await hud.boundingBox())!;await page.keyboard.press('Shift+ArrowUp');const second=(await hud.boundingBox())!;expect(first.y-second.y).toBeCloseTo(50,0);expect(await page.locator('.timecode').textContent()).toBe(time);
});
test('ignora la posición local corrupta',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('rewind-viewer-hud-position','{"x":"mal","y":0}'));await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await expect(page.locator('.transport')).not.toHaveClass(/transport-floating/);await expect(page.getByRole('button',{name:'Mover controles del visor'})).toBeVisible();
});
test('no deja controles fuera de la ventana al pasar a modo flotante',async({page})=>{
 await page.setViewportSize({width:900,height:680});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');const grip=page.getByRole('button',{name:'Mover controles del visor'});const box=(await grip.boundingBox())!;await page.mouse.move(box.x+10,box.y+10);await page.mouse.down();await page.mouse.move(899,679,{steps:5});await page.mouse.up();const hud=page.locator('.transport');await expect(hud).toHaveClass(/transport-floating/);await expect.poll(async()=>{const r=(await hud.boundingBox())!;return r.x>=0&&r.y>=0&&r.x+r.width<=901&&r.y+r.height<=681;}).toBe(true);await expect(page.getByRole('button',{name:'Restablecer controles del visor'})).toBeVisible();
});
test('los controles flotantes siguen accesibles en una pantalla estrecha',async({page})=>{
 await page.setViewportSize({width:320,height:640});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');const grip=page.getByRole('button',{name:'Mover controles del visor'});await grip.focus();await page.keyboard.press('ArrowUp');const hud=page.locator('.transport');await expect(hud).toHaveClass(/transport-floating/);for(const name of ['Mover controles del visor','Reproducir','Restablecer controles del visor']){await page.getByRole('button',{name,exact:true}).scrollIntoViewIfNeeded();const box=(await page.getByRole('button',{name,exact:true}).boundingBox())!;expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(320);}await page.getByRole('button',{name:'Restablecer controles del visor'}).click();await expect(hud).not.toHaveClass(/transport-floating/);
});
