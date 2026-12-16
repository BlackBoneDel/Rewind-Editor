import {expect,test,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';

async function setup(page:Page){
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
 const project=JSON.parse(await readFile((await download.path())!,'utf8'));const lower=project.clips.find((c:{kind:string})=>c.kind==='image');
 lower.start=0;lower.duration=2;lower.adjustments={brightness:0,contrast:1,saturation:1,grayscale:0,sepia:0,blur:0};
 const top={...lower,id:'transition-upper',trackId:'transition-track',start:1,duration:2,adjustments:undefined};
 project.clips=[lower,top];project.tracks.unshift({id:'transition-track',kind:'video',name:'Superior',muted:false,hidden:false,locked:false});
 await page.locator('input[accept^=".json"]').setInputFiles({name:'transition.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
 await expect(page.getByRole('status').getByText('Proyecto abierto',{exact:false})).toBeVisible();await page.locator('.timeline-clip.image').first().click();await page.getByRole('button',{name:'Transiciones',exact:true}).click();
}
test('se puede preparar una disolución desde la interfaz, sin editar JSON',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.locator('.timeline-clip.text').click();await page.getByRole('button',{name:'Eliminar clip'}).click();
 await page.locator('.timeline-clip.image').click();await page.locator('label').filter({hasText:'Duración'}).first().locator('input').fill('2');await page.getByRole('button',{name:'Duplicar clip al final de la pista'}).click();
 await page.locator('.timeline-clip.image').last().click();await page.locator('label').filter({hasText:'Inicio'}).first().locator('input').fill('1');await page.locator('.add-track-menu').hover();await page.getByRole('button',{name:'Pista de video',exact:true}).click();
 await page.getByLabel('Pista del clip').selectOption({label:'Video 2'});await page.getByRole('button',{name:'Al frente'}).click();await page.getByRole('button',{name:'Transiciones',exact:true}).click();await expect(page.getByText('Solapamiento: 1.00 s')).toBeVisible();await page.getByRole('button',{name:'Aplicar disolución'}).click();await page.locator('.ruler').click({position:{x:105,y:10}});await expect(page.locator('.preview-media').last()).toHaveCSS('opacity','0.5');
});
test('disolución por solapamiento, deshacer, rehacer y guardar',async({page})=>{
 await setup(page);await expect(page.getByText('Solapamiento: 1.00 s')).toBeVisible();await page.getByRole('button',{name:'Aplicar disolución'}).click();
 await page.locator('.ruler').click({position:{x:105,y:10}});await expect(page.locator('.preview-media').last()).toHaveCSS('opacity','0.5');
 await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.locator('.preview-media').last()).toHaveCSS('opacity','1');await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.locator('.preview-media').last()).toHaveCSS('opacity','0.5');
 await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await page.locator('.ruler').click({position:{x:105,y:10}});await expect(page.locator('.preview-media').last()).toHaveCSS('opacity','0.5');
});
test('la disolución aparece en fotogramas del vídeo exportado',async({page,browserName})=>{
 test.setTimeout(120_000);test.skip(browserName!=='chromium','Se miden los píxeles exportados en Chromium.');await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
 await setup(page);await page.getByRole('button',{name:'Aplicar disolución'}).click();await page.getByRole('button',{name:'Exportar',exact:true}).click();const [file]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
 const chunks:Buffer[]=[];for await(const part of await file.createReadStream())chunks.push(Buffer.from(part));
 const values=await page.evaluate(async base64=>{const data=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([data],{type:'video/webm'}));try{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((yes,no)=>{v.onloadeddata=()=>yes();v.onerror=()=>no(Error('No se pudo abrir el vídeo'));});const canvas=document.createElement('canvas');canvas.width=80;canvas.height=45;const ctx=canvas.getContext('2d')!,result=[];for(const time of [.5,1.5,2.5]){await new Promise<void>((yes,no)=>{v.onseeked=()=>yes();v.onerror=()=>no(Error('No se pudo buscar'));v.currentTime=time;});ctx.drawImage(v,0,0,80,45);const p=ctx.getImageData(0,0,80,45).data;let sum=0;for(let i=0;i<p.length;i+=4)sum+=p[i]+p[i+1]+p[i+2];result.push(sum/(p.length/4)/3);}return result;}finally{URL.revokeObjectURL(url);}},Buffer.concat(chunks).toString('base64'));
 expect(values[0]).toBeLessThan(5);expect(values[2]).toBeGreaterThan(20);expect(values[1]/values[2]).toBeGreaterThan(.35);expect(values[1]/values[2]).toBeLessThan(.65);
});
