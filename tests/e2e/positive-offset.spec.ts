import {test,expect} from '@playwright/test';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
import {Input,BlobSource,ALL_FORMATS} from 'mediabunny';
import {decodeIndependentAudio} from './helpers/independent-audio';

test('compara vista nativa y exportación de vídeo con primer timestamp positivo',async({page,browserName})=>{
 const src=await readFile(resolve('tests/fixtures/positive-offset.webm'));const input=new Input({source:new BlobSource(new Blob([src])),formats:ALL_FORMATS});
 try{const track=await input.getPrimaryVideoTrack();expect(track).not.toBeNull();expect(await track!.getFirstTimestamp()).toBeGreaterThan(.9);}finally{input.dispose();}
 test.setTimeout(120_000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 const supported=await page.evaluate(async()=>{
  if(!document.createElement('video').canPlayType('video/webm; codecs="vp8, opus"')||typeof VideoEncoder==='undefined'||typeof AudioEncoder==='undefined')return false;
  try{const audio=await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});let video=false;for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000})).supported)video=true;}catch{/* probar el otro códec */}return !!audio.supported&&video;}catch{return false;}
 });test.skip(!supported,'El navegador no ofrece las capacidades VP8/VP9 y Opus necesarias.');
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
 await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/positive-offset.webm'));await page.getByRole('button',{name:'Añadir positive-offset.webm',exact:true}).click();
 await expect(page.locator('.preview-media')).toBeVisible();
 const nativeSrc=await page.locator('.preview-media').getAttribute('src');expect(nativeSrc).toBeTruthy();
 await page.getByRole('button',{name:'Exportar',exact:true}).click();const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
 const exportPath=(await download.path())!;const bytes=await readFile(exportPath);
 const independent=browserName==='webkit'?decodeIndependentAudio(exportPath):null;
 const independentRms=independent?[.2,1.05,1.5].map(t=>{let sum=0;const first=Math.floor(t*independent.rate),n=Math.floor(.1*independent.rate);for(let i=first;i<first+n;i++)sum+=independent.samples[i]*independent.samples[i];return Math.sqrt(sum/n);}):undefined;
 const levels=await page.evaluate(async({source,base64,independentRms})=>{
  async function sample(url:string){const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((ok,fail)=>{v.onloadeddata=()=>ok();v.onerror=()=>fail(new Error('falló carga'));});const c=document.createElement('canvas');c.width=16;c.height=9;const ctx=c.getContext('2d')!;const values=[];for(const t of [.1,.5,1.05,1.4]){if(Math.abs(v.currentTime-t)>.001)await new Promise<void>((ok,fail)=>{v.onseeked=()=>ok();v.onerror=()=>fail(new Error('falló seek'));v.currentTime=t;});ctx.drawImage(v,0,0,16,9);const px=ctx.getImageData(0,0,16,9).data;let sum=0;for(let i=0;i<px.length;i+=4)sum+=px[i];values.push(sum/(px.length/4));}return values;}
  const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type:'video/webm'}));try{const native=await sample(source!),exported=await sample(url);if(independentRms)return {native,exported,audio:independentRms};const audio=new AudioContext();try{const raw=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),decoded=await audio.decodeAudioData(raw.buffer),samples=decoded.getChannelData(0),rate=decoded.sampleRate;const rms=(t:number)=>{let sum=0;const first=Math.floor(t*rate),n=Math.floor(.1*rate);for(let i=first;i<first+n;i++)sum+=samples[i]*samples[i];return Math.sqrt(sum/n);};return {native,exported,audio:[rms(.2),rms(1.05),rms(1.5)]};}finally{await audio.close();}}finally{URL.revokeObjectURL(url);}
 },{source:nativeSrc,base64:bytes.toString('base64'),independentRms});
 console.log('niveles de brillo, nativo/exportación:',levels);
 expect(levels.native[0]).toBeGreaterThan(180);expect(levels.native[1]).toBeGreaterThan(180);expect(levels.native[2]).toBeGreaterThan(180);expect(levels.native[3]).toBeLessThan(30);
 expect(levels.audio[0]).toBeLessThan(.05);expect(levels.audio[1]).toBeGreaterThan(.15);expect(levels.audio[2]).toBeLessThan(.05);
 for(let i=0;i<levels.native.length;i++)expect(Math.abs(levels.native[i]-levels.exported[i])).toBeLessThan(30);
});
