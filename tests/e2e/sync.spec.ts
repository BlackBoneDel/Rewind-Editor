import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {decodeIndependentAudio,firstAudible} from './helpers/independent-audio';

// Fuente sintética VP8/Opus: destello blanco y tono de 1 kHz entre 1,0 y 1,2 s.
for(const scenario of [
  {name:'sin recorte',start:0,offset:0,duration:2},
  {name:'recortado y desplazado',start:.5,offset:.5,duration:2},
  {name:'recortado con separación inicial',start:1,offset:.5,duration:2},
]) {
  test(`mantiene destello y tono sincronizados al exportar: ${scenario.name}`,async({page,browserName})=>{
    test.setTimeout(120_000);
    await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
    await page.goto('/');await expect(page.locator('.saved')).toContainText('Guardado');
    const supports=await page.evaluate(async()=>{
      if(typeof VideoEncoder==='undefined'||typeof AudioEncoder==='undefined')return false;
      const audio=await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});
      let video=false;for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000})).supported)video=true;}catch{/* probar otro */}
      return !!audio.supported&&video;
    });
    test.skip(!supports,'No están disponibles VP8/VP9 y Opus en este entorno.');
    await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/sync-flash.webm'));
    await expect(page.getByRole('button',{name:'Añadir sync-flash.webm',exact:true})).toBeVisible();
    const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
    const p=JSON.parse(await readFile((await json.path())!,'utf8'));const asset=p.assets.find((a:{name:string})=>a.name==='sync-flash.webm');
    p.assets=[asset];p.clips=[{id:'sync',assetId:asset.id,kind:'video',trackId:'video-1',start:scenario.start,duration:scenario.duration,offset:scenario.offset,name:'sync',x:0,y:0,scale:1,rotation:0,opacity:1,volume:1}];
    await page.locator('input[accept^=".json"]').setInputFiles({name:'sync.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});
    await expect(page.getByRole('status')).toContainText('Proyecto abierto');
    await page.getByRole('button',{name:'Exportar',exact:true}).click();
    const [download]=await Promise.all([page.waitForEvent('download',{timeout:90_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
    const exportPath=(await download.path())!;const bytes=await readFile(exportPath);
    const independent=browserName==='webkit' ? decodeIndependentAudio(exportPath) : null;
    const onset=await page.evaluate(async ({base64,expected,independentAudio})=>{
      const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));
      try {
        const video=document.createElement('video');video.muted=true;video.src=url;
        await new Promise<void>((ok,fail)=>{video.onloadeddata=()=>ok();video.onerror=()=>fail(new Error('No se pudo abrir el video'));});
        const canvas=document.createElement('canvas');canvas.width=16;canvas.height=9;const ctx=canvas.getContext('2d')!;
        let firstVideo:number|null=null;
        for(let frame=Math.max(0,Math.floor((expected-.2)*30));frame<Math.ceil((expected+.3)*30);frame++){
          const t=(frame+.2)/30;if(Math.abs(video.currentTime-t)>.001)await new Promise<void>((ok,fail)=>{video.onseeked=()=>ok();video.onerror=()=>fail(new Error('No se pudo buscar'));video.currentTime=t;});
          ctx.drawImage(video,0,0,16,9);const px=ctx.getImageData(0,0,16,9).data;let brightness=0;for(let i=0;i<px.length;i+=4)brightness+=px[i];brightness/=px.length/4;
          if(brightness>180){firstVideo=frame/30;break;}
        }
        if(independentAudio!==undefined)return {video:firstVideo,audio:independentAudio};
        const audio=new AudioContext();try {
          const b=await audio.decodeAudioData(bytes.buffer.slice(0)),data=b.getChannelData(0),rate=b.sampleRate,window=Math.round(rate*.005);
          let firstAudio:number|null=null;for(let pos=0;pos+window<=data.length;pos+=window){let power=0;for(let i=pos;i<pos+window;i++)power+=data[i]*data[i];if(Math.sqrt(power/window)>.15){firstAudio=pos/rate;break;}}
          return {video:firstVideo,audio:firstAudio};
        }finally{await audio.close();}
      }finally{URL.revokeObjectURL(url);}
    },{base64:bytes.toString('base64'),expected:scenario.start+1-scenario.offset,independentAudio:independent ? firstAudible(independent.samples,independent.rate) : undefined});
    expect(onset.video).not.toBeNull();expect(onset.audio).not.toBeNull();
    expect(Math.abs(onset.video!-(scenario.start+1-scenario.offset))).toBeLessThanOrEqual(.05);
    expect(Math.abs(onset.audio!-(scenario.start+1-scenario.offset))).toBeLessThanOrEqual(.05);
    expect(Math.abs(onset.video!-onset.audio!)).toBeLessThanOrEqual(.05);
  });
}
