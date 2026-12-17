// Comparación sintética y local: no representa hardware ni proyectos reales.
import {chromium} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser=await chromium.launch(executablePath?{executablePath,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
try{
 const page=await browser.newPage();await page.goto(process.env.REWIND_URL??'http://127.0.0.1:5174/?project=legacy');await page.locator('.saved').getByText('Guardado localmente').waitFor();
 const seconds=Number(process.env.REWIND_SYNTHETIC_SECONDS??1);if(!Number.isInteger(seconds)||seconds<1||seconds>10)throw Error('Duración sintética inválida');
 let data;if(seconds===1)data=await readFile(resolve('tests/fixtures/tono.wav'));else{const rate=48000,frames=rate*seconds;data=Buffer.alloc(44+frames*2);data.write('RIFF',0);data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(frames*2,40);for(let i=0;i<frames;i++)data.writeInt16LE(Math.round(9500*Math.sin(2*Math.PI*440*i/rate)),44+i*2);}
 const source=data.toString('base64');
 const result=await page.evaluate(async({source,seconds})=>{
  const dynamicImport=new Function('path','return import(path)');const {preparePcmWave}=await dynamicImport('/src/lib/prepare-pcm.ts'),{exportProject}=await dynamicImport('/src/lib/export.ts');
  const bytes=Uint8Array.from(atob(source),c=>c.charCodeAt(0)),blob=new Blob([bytes],{type:'audio/wav'}),files=new Map([['wav',blob]]),controller=new AbortController();
  const project={version:1,name:'Medición sintética',fps:1,width:320,height:180,assets:[{id:'wav',name:'tono.wav',kind:'audio',duration:seconds,mime:'audio/wav',size:blob.size}],tracks:[{id:'audio',name:'Audio',kind:'audio',locked:false,hidden:false,muted:false}],clips:Array.from({length:60},(_,i)=>({id:`clip-${i}`,assetId:'wav',trackId:'audio',kind:'audio',name:'Tono',start:i*.5,duration:.5,offset:seconds===1?.2:(i*.11)%(seconds-.5),x:0,y:0,scale:1,rotation:0,opacity:1,volume:.7}))};
  const start=performance.now(),audio=await preparePcmWave(blob,controller.signal),prepareMs=performance.now()-start;if(!audio)throw Error('No se preparó el WAV PCM de prueba');
  const results=[];for(const mode of ['normal','preparado','preparado','normal']){const t=performance.now(),file=await exportProject(project,files,()=>{},controller.signal,undefined,180,mode==='preparado'?new Map([[blob,audio]]):undefined);if(!file)throw Error('Sin salida');results.push({mode,ms:Math.round(performance.now()-t),data:await file.arrayBuffer()});}
  const context=new AudioContext();try{const decoded=[];for(const r of results)decoded.push(await context.decodeAudioData(r.data.slice(0)));let maxDifference=0,power=0,count=0;const base=decoded[0].getChannelData(0);for(let k=1;k<decoded.length;k++){const samples=decoded[k].getChannelData(0);if(samples.length!==base.length)throw Error('Duración de audio distinta');for(let i=0;i<samples.length;i++){maxDifference=Math.max(maxDifference,Math.abs(base[i]-samples[i]));power+=base[i]*base[i];count++;}}const rms=Math.sqrt(power/count);if(rms<.01||maxDifference>.02)throw Error(`Audio distinto: ${JSON.stringify({rms,maxDifference})}`);return {prepareMs:Math.round(prepareMs),retainedPcmBytes:audio.bytes,blocks:audio.blocks.length,durationSeconds:30,clips:60,resolution:'320x180',fps:1,rms,maxDifference,runs:results.map(({mode,ms})=>({mode,ms}))};}finally{await context.close();}
 },{source,seconds});console.log(JSON.stringify({...result,sourceSeconds:seconds},null,2));
}finally{await browser.close();}
