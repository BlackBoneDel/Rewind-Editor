import {expect,test} from '@playwright/test';
async function configure(page:import('@playwright/test').Page){
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 await page.locator('.timeline-clip.text').click();await page.getByRole('button',{name:'Eliminar clip'}).click();
 await page.locator('.timeline-clip.image').click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('4');
 await page.getByRole('button',{name:'Fundido de entrada y salida'}).click();
}
test('fundido se previsualiza, permite deshacer y persiste sin reemplazar claves',async({page})=>{
 await configure(page);const image=page.locator('.preview-media'),button=page.getByRole('button',{name:'Fundido de entrada y salida'});
 await expect(button).toBeDisabled();await expect(page.locator('.keyframe-marker')).toHaveCount(4);
 await page.locator('.ruler').click({position:{x:35,y:10}});await expect(image).toHaveCSS('opacity','0.5');
 await page.locator('.ruler').click({position:{x:140,y:10}});await expect(image).toHaveCSS('opacity','1');
 await page.locator('.ruler').click({position:{x:245,y:10}});await expect(image).toHaveCSS('opacity','0.5');
 await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(button).toBeEnabled();await expect(image).toHaveCSS('opacity','1');
 await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(button).toBeDisabled();await expect(image).toHaveCSS('opacity','0.5');
 await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.keyframe-marker')).toHaveCount(4);
});
test('el fundido modifica los píxeles del WebM exportado',async({page,browserName})=>{
 test.setTimeout(120_000);test.skip(browserName==='webkit','La búsqueda nativa de vídeo en WebKit automatizado no es fiable en este entorno.');
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await configure(page);
 const supports=await page.evaluate(async()=>{if(typeof VideoEncoder==='undefined')return false;for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000})).supported)return true;}catch{}return false;});
 test.skip(!supports,'El navegador no admite VP8 o VP9 en esta configuración.');
 await page.getByRole('button',{name:'Exportar',exact:true}).click();
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Exportar WebM'}).click()]);
 const stream=await file.createReadStream(),chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));
 const levels=await page.evaluate(async(base64)=>{
   const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));
   try{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((resolve,reject)=>{v.onloadeddata=()=>resolve();v.onerror=()=>reject(new Error('No se pudo abrir WebM'));});const canvas=document.createElement('canvas');canvas.width=80;canvas.height=45;const ctx=canvas.getContext('2d')!;const result=[];
     for(const t of [.5,2,3.5]){await new Promise<void>((resolve,reject)=>{v.onseeked=()=>resolve();v.onerror=()=>reject(new Error('No se pudo buscar'));v.currentTime=t;});ctx.drawImage(v,0,0,80,45);const pixels=ctx.getImageData(0,0,80,45).data;let sum=0;for(let i=0;i<pixels.length;i+=4)sum+=pixels[i]+pixels[i+1]+pixels[i+2];result.push(sum/(pixels.length/4)/3);}return result;
   }finally{URL.revokeObjectURL(url);}
 },Buffer.concat(chunks).toString('base64'));
 expect(levels[1]).toBeGreaterThan(20);expect(levels[0]/levels[1]).toBeGreaterThan(.35);expect(levels[0]/levels[1]).toBeLessThan(.65);expect(levels[2]/levels[1]).toBeGreaterThan(.35);expect(levels[2]/levels[1]).toBeLessThan(.65);
});
