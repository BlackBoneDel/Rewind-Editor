import {test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

test('diagnostica la decodificación VP9/Vorbis',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Diagnóstico de WebKit.');test.setTimeout(90_000);
  await page.goto('/?project=legacy');
  const bytes=await readFile(resolve('tests/fixtures/vp9-vorbis.webm'));
  const data=await page.evaluate(async base64=>{
    const libPath='/node_modules/.vite/deps/mediabunny.js';
    const lib=await import(/* @vite-ignore */ libPath);
    const input=new lib.Input({source:new lib.BlobSource(new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))])),formats:lib.ALL_FORMATS});
    async function timed<T>(name:string,job:()=>Promise<T>):Promise<unknown>{let timer:ReturnType<typeof setTimeout>|undefined;try{return await Promise.race([job(),new Promise(resolve=>{timer=setTimeout(()=>resolve(`timeout: ${name}`),12_000);})]);}catch(error){return `error: ${error instanceof Error?error.message:String(error)}`;}finally{if(timer!==undefined)clearTimeout(timer);}}
    try{
      const video=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack();
      return {
        videoCodec:video?.codec,audioCodec:audio?.codec,
        videoCanDecode:video?await timed('video capability',()=>video.canDecode()):null,
        audioCanDecode:audio?await timed('audio capability',()=>audio.canDecode()):null,
        videoFrame:video?await timed('video frame',async()=>{const frame=await new lib.CanvasSink(video).getCanvas(.5);return frame?{timestamp:frame.timestamp}:null;}):null,
        audioBlock:audio?await timed('audio buffer',async()=>{const block=await new lib.AudioBufferSink(audio).getBuffer(.5);return block?{timestamp:block.timestamp,duration:block.duration}:null;}):null,
      };
    }finally{input.dispose();}
  },bytes.toString('base64'));
  console.log('WEBKIT_DECODER_DIAGNOSTIC '+JSON.stringify(data));
});
