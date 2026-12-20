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

const directions=[
 {kind:'left',axis:'x',visible:0},{kind:'right',axis:'x',visible:1},
 {kind:'down',axis:'y',visible:0},{kind:'up',axis:'y',visible:1},
] as const;
for(const {kind,axis,visible} of directions){
 test(`barrido ${kind} se previsualiza, guarda y se puede quitar`,async({page})=>{
  await setup(page);await page.getByLabel('Dirección del barrido').selectOption(kind);await page.getByRole('button',{name:'Aplicar barrido'}).click();await page.locator('.ruler').click({position:{x:105,y:10}});
  async function sides(){return page.locator('.preview-screen').evaluate((screen,axis)=>{const r=screen.getBoundingClientRect(),media=Array.from(screen.querySelectorAll('.preview-media'));return [.25,.75].map(v=>{const x=r.left+r.width*(axis==='x'?v:.5),y=r.top+r.height*(axis==='y'?v:.5);return media.indexOf(document.elementsFromPoint(x,y).find(node=>node.classList.contains('preview-media'))!);});},axis);}
  const values=await sides();expect(values[visible]).toBe(1);expect(values[1-visible]).toBe(0);
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();expect(await sides()).toEqual([1,1]);await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await page.locator('.ruler').click({position:{x:105,y:10}});expect(await sides()).toEqual(values);
  await page.locator('.timeline-clip.image').first().click();await page.getByRole('button',{name:'Transiciones',exact:true}).click();await page.getByRole('button',{name:'Quitar barrido'}).click();expect(await sides()).toEqual([1,1]);
 });
 test(`barrido ${kind} se observa en el vídeo exportado`,async({page,browserName})=>{
  test.skip(browserName!=='chromium','Comparación de píxeles realizada en Chromium.');test.setTimeout(120_000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await setup(page);await page.getByLabel('Dirección del barrido').selectOption(kind);await page.getByRole('button',{name:'Aplicar barrido'}).click();await page.getByRole('button',{name:'Exportar',exact:true}).click();const [file]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const chunks:Buffer[]=[];for await(const part of await file.createReadStream())chunks.push(Buffer.from(part));
  const values=await page.evaluate(async({base64,axis})=>{const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));try{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((yes,no)=>{v.onloadeddata=()=>yes();v.onerror=()=>no(Error('carga'));});const c=document.createElement('canvas');c.width=160;c.height=90;const ctx=c.getContext('2d')!,out=[];for(const t of [1.5,2.5]){await new Promise<void>((yes,no)=>{v.onseeked=()=>yes();v.onerror=()=>no(Error('búsqueda'));v.currentTime=t;});ctx.drawImage(v,0,0,160,90);const p=ctx.getImageData(0,0,160,90).data;out.push([0,1].map(side=>{let sum=0,count=0;for(let y=9;y<81;y++)for(let x=16;x<144;x++){const pos=axis==='x'?x/160:y/90;if(pos<(side===0?.2:.6)||pos>(side===0?.4:.8))continue;const i=(y*160+x)*4;sum+=p[i]+p[i+1]+p[i+2];count+=3;}return sum/count;}));}return out;}finally{URL.revokeObjectURL(url);}},{base64:Buffer.concat(chunks).toString('base64'),axis});
  expect(values[1][0]).toBeGreaterThan(10);expect(values[1][1]).toBeGreaterThan(10);expect(values[0][visible]/values[1][visible]).toBeGreaterThan(.8);expect(values[0][1-visible]/values[1][1-visible]).toBeLessThan(.12);
 });
}

test('la duración del barrido se puede ajustar sin cambiar el solapamiento',async({page})=>{
 await setup(page);await page.locator('label').filter({hasText:'Barrido'}).filter({has:page.locator('input')}).first().locator('input').fill('0.4');await page.getByRole('button',{name:'Aplicar barrido'}).click();await page.locator('.ruler').click({position:{x:84,y:10}});const side=()=>page.locator('.preview-screen').evaluate(screen=>{const r=screen.getBoundingClientRect(),media=Array.from(screen.querySelectorAll('.preview-media'));return media.indexOf(document.elementsFromPoint(r.left+r.width*.75,r.top+r.height*.5).find(node=>node.classList.contains('preview-media'))!);});expect(await side()).toBe(0);await page.locator('.ruler').click({position:{x:105,y:10}});expect(await side()).toBe(1);
});
test('el barrido también se aplica al video incluido',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.locator('.timeline-clip.text').click();await page.getByRole('button',{name:'Eliminar clip'}).click();await page.locator('.timeline-clip.image').click();await page.locator('label').filter({hasText:'Duración'}).first().locator('input').fill('2');
 await page.getByRole('button',{name:'Cargar video de prueba incluido'}).click();await page.getByRole('button',{name:'Añadir movimiento.webm',exact:true}).click();await page.locator('label').filter({hasText:'Inicio'}).first().locator('input').fill('1');await page.locator('.add-track-menu').hover();await page.getByRole('button',{name:'Pista de video',exact:true}).click();await page.getByLabel('Pista del clip').selectOption({label:'Video 2'});await page.getByRole('button',{name:'Al frente'}).click();await page.getByRole('button',{name:'Transiciones',exact:true}).click();await page.getByRole('button',{name:'Aplicar barrido'}).click();await page.locator('.ruler').click({position:{x:105,y:10}});
 await expect(page.locator('video.preview-media')).toHaveCount(1);const points=await page.locator('.preview-screen').evaluate(screen=>{const r=screen.getBoundingClientRect();return [.25,.75].map(v=>document.elementsFromPoint(r.left+r.width*v,r.top+r.height*.5).find(node=>node.classList.contains('preview-media'))?.tagName);});expect(points).toEqual(['VIDEO','IMG']);
});
test('el barrido del video incluido se conserva al exportar',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Comparación de píxeles realizada en Chromium.');test.setTimeout(120_000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.locator('.timeline-clip.text').click();await page.getByRole('button',{name:'Eliminar clip'}).click();await page.locator('.timeline-clip.image').click();await page.locator('label').filter({hasText:'Duración'}).first().locator('input').fill('2');await page.getByRole('button',{name:'Cargar video de prueba incluido'}).click();await page.getByRole('button',{name:'Añadir movimiento.webm',exact:true}).click();await page.locator('label').filter({hasText:'Inicio'}).first().locator('input').fill('1');await page.locator('label').filter({hasText:'Duración'}).first().locator('input').fill('2');await page.locator('.add-track-menu').hover();await page.getByRole('button',{name:'Pista de video',exact:true}).click();await page.getByLabel('Pista del clip').selectOption({label:'Video 2'});await page.getByRole('button',{name:'Al frente'}).click();await page.getByRole('button',{name:'Transiciones',exact:true}).click();await page.getByRole('button',{name:'Aplicar barrido'}).click();
 async function output(){await page.getByRole('button',{name:'Exportar',exact:true}).click();const [file]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const chunks:Buffer[]=[];for await(const part of await file.createReadStream())chunks.push(Buffer.from(part));return Buffer.concat(chunks).toString('base64');}
 const masked=await output();await page.getByRole('button',{name:'Quitar barrido'}).click();const full=await output();const diffs=await page.evaluate(async values=>{async function pixels(value:string){const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));try{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((yes,no)=>{v.onloadeddata=()=>yes();v.onerror=()=>no(Error('carga'));});await new Promise<void>((yes,no)=>{v.onseeked=()=>yes();v.onerror=()=>no(Error('búsqueda'));v.currentTime=1.5;});const c=document.createElement('canvas');c.width=160;c.height=90;const ctx=c.getContext('2d')!;ctx.drawImage(v,0,0,160,90);return ctx.getImageData(0,0,160,90).data;}finally{URL.revokeObjectURL(url);}}const a=await pixels(values[0]),b=await pixels(values[1]);return [0,1].map(side=>{let sum=0,count=0;for(let y=10;y<80;y++)for(let x=side?96:32;x<(side?128:64);x++){const i=(y*160+x)*4;sum+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);count+=3;}return sum/count;});},[masked,full]);expect(diffs[0]).toBeLessThan(4);expect(diffs[1]).toBeGreaterThan(10);
});

const extended=[
 {kind:'horizontal-center',shown:[.5,.5],hidden:[.12,.5]},
 {kind:'vertical-center',shown:[.5,.5],hidden:[.5,.12]},
 {kind:'box-center',shown:[.5,.5],hidden:[.12,.12]},
 {kind:'diag-tl',shown:[.2,.2],hidden:[.8,.8]},
 {kind:'diag-tr',shown:[.8,.2],hidden:[.2,.8]},
 {kind:'diag-bl',shown:[.2,.8],hidden:[.8,.2]},
 {kind:'diag-br',shown:[.8,.8],hidden:[.2,.2]},
 {kind:'iris-center',shown:[.5,.5],hidden:[.12,.12]},
 {kind:'iris-tl',shown:[.2,.2],hidden:[.8,.8]},
 {kind:'iris-tr',shown:[.8,.2],hidden:[.2,.8]},
 {kind:'iris-bl',shown:[.2,.8],hidden:[.8,.2]},
 {kind:'iris-br',shown:[.8,.8],hidden:[.2,.2]},
] as const;
for(const {kind,shown,hidden} of extended){
 test(`barrido ${kind}: visor, persistencia y exportación`,async({page,browserName})=>{
  test.setTimeout(120_000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await setup(page);await page.getByLabel('Dirección del barrido').selectOption(kind);await page.getByRole('button',{name:'Aplicar barrido'}).click();await page.locator('.ruler').click({position:{x:105,y:10}});
  const sides=()=>page.locator('.preview-screen').evaluate((screen,points)=>{const r=screen.getBoundingClientRect(),media=Array.from(screen.querySelectorAll('.preview-media'));return points.map(([x,y])=>media.indexOf(document.elementsFromPoint(r.left+r.width*x,r.top+r.height*y).find(node=>node.classList.contains('preview-media'))!));},[shown,hidden]);
  expect(await sides()).toEqual([1,0]);await page.getByRole('button',{name:'Deshacer',exact:true}).click();expect(await sides()).toEqual([1,1]);await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await page.locator('.ruler').click({position:{x:105,y:10}});expect(await sides()).toEqual([1,0]);
  if(browserName!=='chromium')return; // Comparación de píxeles en Chromium; la máscara CSS se comprueba también en otros motores.
  await page.getByRole('button',{name:'Exportar',exact:true}).click();const [file]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
  const data=(await readFile((await file.path())!)).toString('base64');
  const values=await page.evaluate(async({data,points})=>{const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));try{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((yes,no)=>{v.onloadeddata=()=>yes();v.onerror=()=>no(Error('carga'));});const c=document.createElement('canvas');c.width=160;c.height=90;const ctx=c.getContext('2d')!,out=[];for(const time of [1.5,2.5]){await new Promise<void>((yes,no)=>{v.onseeked=()=>yes();v.onerror=()=>no(Error('búsqueda'));v.currentTime=time;});ctx.drawImage(v,0,0,160,90);out.push(points.map(([x,y])=>{const p=ctx.getImageData(Math.round(x*160)-2,Math.round(y*90)-2,4,4).data;let sum=0;for(let i=0;i<p.length;i+=4)sum+=p[i]+p[i+1]+p[i+2];return sum/48;}));}return out;}finally{URL.revokeObjectURL(url);}},{data,points:[shown,hidden]});
  expect(values[1][0]).toBeGreaterThan(10);expect(values[1][1]).toBeGreaterThan(10);expect(values[0][0]/values[1][0]).toBeGreaterThan(.75);expect(values[0][1]/values[1][1]).toBeLessThan(.15);
 });
}
