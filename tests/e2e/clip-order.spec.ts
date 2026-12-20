import {expect,test,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';

async function setup(page:Page){
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);const project=JSON.parse(await readFile((await download.path())!,'utf8'));
 const lower=project.clips.find((c:{kind:string})=>c.kind==='image');lower.id='dark';lower.name='Oscuro';lower.duration=2;lower.adjustments={brightness:0,contrast:1,saturation:1,grayscale:0,sepia:0,blur:0};
 const upper={...lower,id:'bright',name:'Luminoso',adjustments:undefined};const text=project.clips.find((c:{kind:string})=>c.kind==='text');text.duration=2;text.text='Texto';project.clips=[lower,upper,text];
 await page.locator('input[accept^=".json"]').setInputFiles({name:'orden.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});await expect(page.getByRole('status').getByText('Proyecto abierto',{exact:false})).toBeVisible();
 await page.locator('.timeline-clip.image').filter({hasText:'Oscuro'}).click();
}
async function top(page:Page){return page.locator('.preview-screen').evaluate(screen=>{const r=screen.getBoundingClientRect(),node=document.elementsFromPoint(r.left+r.width*.5,r.top+r.height*.5).find(node=>node.matches('.preview-media,.preview-text'));return node?.tagName;});}
test('ordena un solo clip, permite deshacer y conserva el orden al reabrir',async({page})=>{
 await setup(page);expect(await top(page)).toBe('BUTTON');await page.getByRole('button',{name:'Colocar clip en primer plano',exact:true}).click();expect(await top(page)).toBe('IMG');
 await expect(page.getByRole('button',{name:'Al frente',exact:true})).toBeDisabled();await page.getByRole('button',{name:'Deshacer',exact:true}).click();expect(await top(page)).toBe('BUTTON');await page.getByRole('button',{name:'Rehacer',exact:true}).click();expect(await top(page)).toBe('IMG');
 await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');await expect.poll(()=>top(page)).toBe('IMG');await page.locator('.timeline-clip.image').filter({hasText:'Oscuro'}).click();await page.getByRole('button',{name:'Colocar clip en último plano',exact:true}).click();expect(await top(page)).toBe('BUTTON');
 await page.getByRole('button',{name:'Restablecer orden de clips'}).click();await expect(page.getByRole('button',{name:'Al frente',exact:true})).toBeEnabled();
});
test('el orden individual cambia el vídeo exportado sin afectar al otro clip de la pista',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Comparación de píxeles realizada en Chromium.');test.setTimeout(120_000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await setup(page);
 async function exportVideo(){await page.getByRole('button',{name:'Exportar',exact:true}).click();const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);return (await readFile((await download.path())!)).toString('base64');}
 const normal=await exportVideo();await page.getByRole('button',{name:'Colocar clip en primer plano',exact:true}).click();const black=await exportVideo();
 const brightness=await page.evaluate(async videos=>{const out=[];for(const video of videos){const bytes=Uint8Array.from(atob(video),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));try{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((yes,no)=>{v.onloadeddata=()=>yes();v.onerror=()=>no(Error('carga'));});await new Promise<void>((yes,no)=>{v.onseeked=()=>yes();v.onerror=()=>no(Error('búsqueda'));v.currentTime=.5;});const c=document.createElement('canvas');c.width=80;c.height=45;const ctx=c.getContext('2d')!;ctx.drawImage(v,0,0);const p=ctx.getImageData(0,0,80,45).data;let sum=0;for(let i=0;i<p.length;i+=4)sum+=p[i]+p[i+1]+p[i+2];out.push(sum/(p.length/4*3));}finally{URL.revokeObjectURL(url);}}return out;},[normal,black]);expect(brightness[0]).toBeGreaterThan(20);expect(brightness[1]).toBeLessThan(5);
});
test('también cambia el orden individual de un vídeo frente al texto',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Cargar video de prueba incluido'}).click();await page.getByRole('button',{name:'Añadir movimiento.webm',exact:true}).click();await page.locator('label').filter({hasText:'Inicio'}).first().locator('input').fill('0');await page.locator('.ruler').click({position:{x:1,y:10}});
 expect(await top(page)).toBe('BUTTON');await page.getByRole('button',{name:'Colocar clip en primer plano',exact:true}).click();await expect.poll(()=>top(page)).toBe('VIDEO');await page.getByRole('button',{name:'Deshacer',exact:true}).click();expect(await top(page)).toBe('BUTTON');
});
