// Comprobación de duración de salida para una imagen estática, no benchmark de proyectos complejos.
import { chromium } from '@playwright/test';
import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';

const fps=Number(process.env.REWIND_STRESS_FPS??1),durationSeconds=Number(process.env.REWIND_STRESS_SECONDS??300);
if(!Number.isInteger(fps)||fps<1||fps>120||!Number.isInteger(durationSeconds)||durationSeconds<1||fps*durationSeconds>5000)throw Error('Parámetros de prueba no válidos');
const launch=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{};
const browser=await chromium.launch(launch);const context=await browser.newContext({acceptDownloads:true});
try{
  const page=await context.newPage();page.setDefaultTimeout(15_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto(process.env.REWIND_URL??'http://127.0.0.1:5174/?project=legacy');await page.locator('.saved').getByText('Guardado localmente').waitFor();
  const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
  const project=JSON.parse(await readFile(await json.path(),'utf8'));project.fps=fps;project.clips=project.clips.filter(c=>c.kind==='image');project.clips[0].duration=durationSeconds;
  await page.locator('input[accept^=".json"]').setInputFiles({name:'stress.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await page.getByRole('status').getByText('Proyecto abierto',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Exportar',exact:true}).click();const start=performance.now();
  const [video]=await Promise.all([page.waitForEvent('download',{timeout:600_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
  const bytes=await readFile(await video.path());const input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});
  let duration;try{const track=await input.getPrimaryVideoTrack();if(!track)throw Error('No hay pista de video');duration=await input.computeDuration();}finally{input.dispose();}
  if(Math.abs(duration-durationSeconds)>1/fps)throw Error(`Duración incorrecta: ${duration}s`);
  const value=await page.evaluate(async({base64,seconds})=>{const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));try{const v=document.createElement('video');v.src=url;await new Promise((ok,fail)=>{v.onloadeddata=ok;v.onerror=fail;});await new Promise((ok,fail)=>{v.onseeked=ok;v.onerror=fail;v.currentTime=seconds/2;});const canvas=document.createElement('canvas');canvas.width=32;canvas.height=18;const ctx=canvas.getContext('2d');ctx.drawImage(v,0,0,32,18);const data=ctx.getImageData(0,0,32,18).data;let sum=0;for(let i=0;i<data.length;i+=4)sum+=data[i]+data[i+1]+data[i+2];return sum/(data.length/4)/3;}finally{URL.revokeObjectURL(url);}},{base64:bytes.toString('base64'),seconds:durationSeconds});
  if(value<10)throw Error(`Frame central negro: ${value}`);
  console.log(JSON.stringify({durationSeconds:duration,fps,resolution:'1280x720',frames:fps*durationSeconds,bytes:bytes.length,midframeMean:value,elapsedSeconds:Math.round((performance.now()-start)/1000)},null,2));
}finally{await context.close();await browser.close();}
