import {expect,test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function open(page:import('@playwright/test').Page){
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 await page.getByRole('button',{name:'Asistente',exact:true}).click();
 await expect(page.getByText('Prototipo local por reglas, no es IA.')).toBeVisible();
}
test('prepara y confirma una división reversible sin ejecutar texto no reconocido',async({page})=>{
 await open(page);const input=page.getByLabel('Orden');await input.fill('dividir clip y borrar');await page.getByRole('button',{name:'Preparar propuesta'}).click();await expect(page.getByRole('status').filter({hasText:'Orden no reconocida'})).toBeVisible();await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
 await page.locator('.ruler').click({position:{x:140,y:10}});await input.fill('dividir clip');await page.getByRole('button',{name:'Preparar propuesta'}).click();await expect(page.getByText('Propuesta sin aplicar')).toBeVisible();await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
 await page.getByRole('button',{name:'Confirmar propuesta'}).click();await expect(page.locator('.timeline-clip.image')).toHaveCount(2);await expect(page.getByText('Acción aplicada. Puedes deshacerla.')).toBeVisible();await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
});
test('descarta una propuesta obsoleta aunque se deshaga el cambio',async({page})=>{
 await open(page);await page.locator('.ruler').click({position:{x:140,y:10}});await page.getByLabel('Orden').fill('dividir clip');await page.getByRole('button',{name:'Preparar propuesta'}).click();
 const name=page.getByLabel('Nombre del proyecto');await name.fill('Cambio');await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.getByText('La selección, el cabezal o el proyecto cambiaron. Prepara otra propuesta.')).toBeVisible();await expect(page.getByRole('button',{name:'Confirmar propuesta'})).toHaveCount(0);await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
});
test('un marcador requiere confirmación y admite deshacer',async({page})=>{
 await open(page);await page.locator('.ruler').click({position:{x:70,y:10}});await page.getByLabel('Orden').fill('añadir marcador');await page.getByRole('button',{name:'Preparar propuesta'}).click();await expect(page.getByLabel('Seleccionar marcador').locator('option')).toHaveCount(1);await page.getByRole('button',{name:'Confirmar propuesta'}).click();await expect(page.getByLabel('Seleccionar marcador').locator('option')).toHaveCount(2);await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.getByLabel('Seleccionar marcador').locator('option')).toHaveCount(1);
});
test('no divide una pista bloqueada',async({page})=>{
 await open(page);await page.getByRole('button',{name:'Bloquear Video 1'}).click();await page.locator('.ruler').click({position:{x:140,y:10}});await page.getByLabel('Orden').fill('dividir clip');await page.getByRole('button',{name:'Preparar propuesta'}).click();await page.getByRole('button',{name:'Confirmar propuesta'}).click();await expect(page.getByText('No se puede aplicar:',{exact:false})).toBeVisible();await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
});

test('el panel no envía órdenes y es accesible en su alcance comprobado',async({page})=>{
 await open(page);const requests:string[]=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:5174/'))requests.push(r.url());});
 await page.getByLabel('Orden').fill('texto privado de ejemplo');await page.getByRole('button',{name:'Preparar propuesta'}).click();await expect(page.getByText('Orden no reconocida.',{exact:false})).toBeVisible();
 const audit=await new AxeBuilder({page}).include('.assistant-lab').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(audit.violations.filter(v=>v.impact==='serious'||v.impact==='critical')).toEqual([]);expect(requests).toEqual([]);
});

test('acepta una frase de voz concreta sin aceptar órdenes combinadas',async({page})=>{
 await open(page);const input=page.getByLabel('Orden');await input.fill('Divide el clip y añade un marcador.');await page.getByRole('button',{name:'Preparar propuesta'}).click();await expect(page.getByText('Orden no reconocida.',{exact:false})).toBeVisible();await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
 await page.locator('.ruler').click({position:{x:140,y:10}});await input.fill('¡Divide el clip!');await page.getByRole('button',{name:'Preparar propuesta'}).click();await expect(page.getByText('Propuesta sin aplicar')).toBeVisible();await expect(page.locator('.timeline-clip.image')).toHaveCount(1);await page.getByRole('button',{name:'Confirmar propuesta'}).click();await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
});
