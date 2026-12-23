import {expect,test} from '@playwright/test';

for(const kind of ['scale','rotation','width','position','text-position'] as const)test(`descarta ${kind} si se edita y deshace durante el gesto`,async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 // Ya hay historial para que el botón de deshacer esté habilitado durante el lote.
 await page.getByRole('button',{name:'+ Pista de audio'}).click();await page.locator(`.timeline-clip.${kind==='width'||kind==='text-position'?'text':'image'}`).click();
 const target=kind==='scale'?page.getByRole('button',{name:'Ajustar escala de imagen'}):kind==='rotation'?page.getByRole('button',{name:'Girar imagen'}):kind==='width'?page.getByRole('button',{name:'Ajustar ancho del recuadro de texto'}):kind==='text-position'?page.getByRole('button',{name:'Editar texto A donde nos lleve el viento'}):page.getByRole('button',{name:'Seleccionar imagen Costa dorada.jpg'});
 const value=kind==='scale'?page.getByRole('spinbutton',{name:'Escala %'}):kind==='rotation'?page.getByRole('spinbutton',{name:'Rotación'}):kind==='width'?page.getByLabel('Ancho rápido del recuadro'):page.getByRole('spinbutton',{name:'Posición X'});
 const expected=await value.inputValue(),box=(await target.boundingBox())!,x=kind==='position'||kind==='text-position'?box.x+box.width*.2:box.x+box.width/2,y=kind==='position'||kind==='text-position'?box.y+box.height*.2:box.y+box.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+(kind==='width'?-60:60),y+(kind==='rotation'?60:0));
 await page.evaluate(()=>{const add=Array.from(document.querySelectorAll('button')).find(b=>b.textContent?.trim()==='+ Pista de audio')!;const undo=document.querySelector<HTMLButtonElement>('button[aria-label="Deshacer"]')!;add.click();undo.click();});
 await page.mouse.up();await expect(value).toHaveValue(expected);await expect(page.getByRole('status')).toContainText('cambió durante el');
 await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(value).toHaveValue(expected);await expect(page.getByRole('button',{name:'Deshacer',exact:true})).toBeDisabled();
});
