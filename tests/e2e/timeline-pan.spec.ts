import {expect,test} from '@playwright/test';
test('la mano desplaza ambas barras sin mover ni seleccionar clips',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 await page.getByLabel('Zoom de la línea de tiempo').fill('100');for(let i=0;i<8;i++)await page.getByRole('button',{name:'+ Pista de audio'}).click();
 const scroll=page.locator('.timeline-scroll');await scroll.evaluate(el=>{el.scrollLeft=500;el.scrollTop=70;});const before=await scroll.evaluate(el=>({x:el.scrollLeft,y:el.scrollTop}));expect(before.x).toBeGreaterThan(0);expect(before.y).toBeGreaterThan(0);
 await page.getByRole('button',{name:'Desplazar línea de tiempo'}).click();await expect(page.getByRole('button',{name:'Desplazar línea de tiempo'})).toHaveAttribute('aria-pressed','true');
 const box=(await scroll.boundingBox())!;await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2-100,box.y+box.height/2-40,{steps:5});await page.mouse.up();
 const after=await scroll.evaluate(el=>({x:el.scrollLeft,y:el.scrollTop}));expect(after.x).toBeGreaterThan(before.x+70);expect(after.y).toBeGreaterThan(before.y+20);expect(await page.locator('.track-labels').evaluate(el=>el.scrollTop)).toBe(after.y);
 await page.getByRole('button',{name:'Desplazar línea de tiempo'}).click();await expect(page.getByRole('button',{name:'Desplazar línea de tiempo'})).toHaveAttribute('aria-pressed','false');
});
