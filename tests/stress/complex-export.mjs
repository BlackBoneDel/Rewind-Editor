// Prueba sintética de varias pistas; no sustituye mediciones en hardware o proyectos reales.
import { chromium } from '@playwright/test';
import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';

const seconds=Number(process.env.REWIND_COMPLEX_SECONDS??30),fps=30,timeoutMs=Number(process.env.REWIND_COMPLEX_TIMEOUT_MS??600000);
if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1000||timeoutMs>1800000)throw Error('Usa REWIND_COMPLEX_TIMEOUT_MS entre 1000 y 1800000.');
if(!Number.isInteger(seconds)||seconds<3||seconds>120||seconds%3!==0)throw Error('Usa duración entera entre 3 y 120, múltiplo de 3.');
const options=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{};
const browser=await chromium.launch(options),context=await browser.newContext({acceptDownloads:true});let progressTimer;
try {
  const page=await context.newPage();page.setDefaultTimeout(15_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto(process.env.REWIND_URL??'http://127.0.0.1:5174/?project=legacy');await page.locator('.saved').getByText('Guardado localmente').waitFor();
  await page.locator('input[type=file]').first().setInputFiles([resolve('tests/fixtures/vfr-audio.webm'),resolve('tests/fixtures/tono.wav')]);
  await page.getByRole('button',{name:'Añadir vfr-audio.webm',exact:true}).waitFor();
  await page.getByRole('button',{name:'Audio',exact:true}).first().click();await page.getByRole('button',{name:'Añadir tono.wav',exact:true}).waitFor();
  const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
  const p=JSON.parse(await readFile(await json.path(),'utf8'));const video=p.assets.find(a=>a.name==='vfr-audio.webm'),audio=p.assets.find(a=>a.name==='tono.wav');
  if(!video||!audio)throw Error('Faltan medios sintéticos');
  p.fps=fps;p.assets=p.assets.filter(a=>a.id===video.id||a.id===audio.id);p.clips=[];
  for(let i=0;i<seconds/1.5;i++)p.clips.push({id:`v-${i}`,assetId:video.id,kind:'video',trackId:'video-1',start:i*1.5,duration:1.5,offset:0,name:'Video VFR',x:0,y:0,scale:1,rotation:0,opacity:1,volume:.65,keyframes:{opacity:[{at:0,value:.8},{at:1.5,value:1}]},adjustments:{brightness:1.05,contrast:1.05,saturation:1,grayscale:0,sepia:0,blur:0}});
  for(let i=0;i<seconds;i++)p.clips.push({id:`a-${i}`,assetId:audio.id,kind:'audio',trackId:'audio-1',start:i,duration:1,offset:0,name:'Tono WAV',x:0,y:0,scale:1,rotation:0,opacity:1,volume:.65});
  p.clips.push({id:'text',kind:'text',trackId:'text-1',start:0,duration:seconds,offset:0,name:'Título',text:'Rewind',x:0,y:0,scale:1,rotation:0,opacity:1,volume:1,color:'#ffffff',fontSize:54});
  await page.locator('input[accept^=".json"]').setInputFiles({name:'complex.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await page.getByRole('status').getByText('Proyecto abierto',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Exportar',exact:true}).click();const start=performance.now();
  if(process.env.REWIND_COMPLEX_REPORT==='1')progressTimer=setInterval(()=>{void (async()=>{try{const processing=await page.locator('.modal p').filter({hasText:'Procesando video'}).allTextContents(),notice=await page.locator('.modal-notice').allTextContents();console.log('Estado de exportación:',JSON.stringify({seconds:Math.round((performance.now()-start)/1000),processing,notice}));}catch(error){console.log('No se pudo consultar el estado:',String(error));}})();},30000);
  let download;try{[download]=await Promise.all([page.waitForEvent('download',{timeout:timeoutMs}),page.getByRole('button',{name:'Exportar WebM'}).click()]);}catch(error){const modal=await page.locator('.modal').allTextContents().catch(()=>[]);throw new Error(`Exportación incompleta; estado ${JSON.stringify(modal)}; ${error}`);}
  if(progressTimer){clearInterval(progressTimer);progressTimer=undefined;}
  const bytes=await readFile(await download.path()),input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});
  let duration,frameCount,width,height;try{const track=await input.getPrimaryVideoTrack();if(!track||!await input.getPrimaryAudioTrack())throw Error('Falta una pista de salida');duration=await input.computeDuration();frameCount=(await track.computePacketStats()).packetCount;width=await track.getDisplayWidth();height=await track.getDisplayHeight();}finally{input.dispose();}
  if(Math.abs(duration-seconds)>1/fps+.01)throw Error(`Duración incorrecta: ${duration}`);
  if(frameCount!==seconds*fps || width!==1280 || height!==720)throw Error(`Video inesperado: ${frameCount} frames, ${width}×${height}`);
  const samples=await page.evaluate(async({base64,seconds})=>{
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));
    try{
      const v=document.createElement('video');v.src=url;await new Promise((ok,fail)=>{v.onloadeddata=ok;v.onerror=fail;});
      const canvas=document.createElement('canvas');canvas.width=32;canvas.height=18;const ctx=canvas.getContext('2d'),frames=[];
      for(const t of [.5,seconds/2,seconds-.5]){await new Promise((ok,fail)=>{v.onseeked=ok;v.onerror=fail;v.currentTime=t;});ctx.drawImage(v,0,0,32,18);const data=ctx.getImageData(0,0,32,18).data;let sum=0;for(let i=0;i<data.length;i+=4)sum+=data[i]+data[i+1]+data[i+2];frames.push(sum/(data.length/4)/3);}
      const audio=new AudioContext();try{const b=await audio.decodeAudioData(bytes.buffer.slice(0)),samples=b.getChannelData(0),rate=b.sampleRate,rms=[],tones=[];for(const t of [.25,seconds/2,seconds-.75]){const from=Math.floor(t*rate),to=Math.min(samples.length,Math.floor((t+.2)*rate));let sum=0;for(let i=from;i<to;i++)sum+=samples[i]*samples[i];rms.push(Math.sqrt(sum/(to-from)));const amplitude=hz=>{let sin=0,cos=0;for(let i=from;i<to;i++){const phase=2*Math.PI*hz*i/rate;sin+=samples[i]*Math.sin(phase);cos+=samples[i]*Math.cos(phase);}return 2*Math.hypot(sin,cos)/(to-from);};tones.push([amplitude(440),amplitude(660)]);}return {frames,rms,tones};}finally{await audio.close();}
    }finally{URL.revokeObjectURL(url);}
  },{base64:bytes.toString('base64'),seconds});
  if(samples.frames.some(v=>!Number.isFinite(v)||v<10)||samples.rms.some(v=>!Number.isFinite(v)||v<.01)||samples.tones.some(pair=>pair.some(v=>!Number.isFinite(v)||v<.015)))throw Error(`Muestra inesperada: ${JSON.stringify(samples)}`);
  console.log(JSON.stringify({durationSeconds:duration,fps,resolution:`${width}x${height}`,videoClips:seconds/1.5,audioClips:seconds,textClips:1,frames:frameCount,bytes:bytes.length,samples,elapsedSeconds:Math.round((performance.now()-start)/1000)},null,2));
}finally{if(progressTimer)clearInterval(progressTimer);await context.close();await browser.close();}
