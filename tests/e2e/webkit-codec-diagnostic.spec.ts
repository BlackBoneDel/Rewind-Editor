import {expect,test} from '@playwright/test';

type Variant='vp9'|'vp8'|'opus-then-vp9';
// Se serializa completa a la página; no depende de variables del proceso Node.
async function probeInPage({variant,timeoutMs}:{variant:Variant;timeoutMs:number}):Promise<boolean|string>{
 if(typeof VideoEncoder==='undefined')return 'sin VideoEncoder';
 // El temporizador solo funciona mientras el event loop del navegador siga vivo.
 const probe=async (name:string,query:()=>Promise<{supported?:boolean}>)=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([query().then(result=>result.supported===true),new Promise<string>(resolve=>{timer=setTimeout(()=>resolve(`${name} sin respuesta en ${timeoutMs} ms`),timeoutMs);})]);}
  finally{if(timer!==undefined)clearTimeout(timer);}
 };
 if(variant==='opus-then-vp9' && typeof AudioEncoder!=='undefined'){
  const audio=await probe('Opus',()=>AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000}));
  if(typeof audio==='string')return audio;
 }
 const codec=variant==='vp8'?'vp8':'vp09.00.10.08';
 return probe(variant,()=>VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000}));
}

// No declara que el códec sea compatible cuando la consulta no responde. Un
// bloqueo síncrono del hilo principal puede seguir agotando la prueba completa.
for(const variant of ['vp9','vp8','opus-then-vp9'] as const) test(`diagnóstico de consulta de códec: ${variant}`,async({page,browserName})=>{
 test.skip(browserName!=='webkit','Diagnóstico de WebKit.');await page.goto('/?project=legacy');
 const result=await page.evaluate(probeInPage,{variant,timeoutMs:10000}).catch(error=>`consulta falló: ${error instanceof Error ? error.message : String(error)}`);
 console.log('WEBKIT_CODEC_DIAGNOSTIC '+JSON.stringify({variant,result}));
});

test('el diagnóstico acota promesas de códec sin confundir timeout y soporte',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{Object.defineProperty(window,'VideoEncoder',{configurable:true,value:{isConfigSupported:()=>Promise.resolve({supported:false})}});});
 expect(await page.evaluate(probeInPage,{variant:'vp9',timeoutMs:25})).toBe(false);
 await page.evaluate(()=>{Object.defineProperty(window,'VideoEncoder',{configurable:true,value:{isConfigSupported:()=>Promise.resolve({supported:true})}});});
 expect(await page.evaluate(probeInPage,{variant:'vp8',timeoutMs:25})).toBe(true);
 await page.evaluate(()=>{Object.defineProperty(window,'VideoEncoder',{configurable:true,value:{isConfigSupported:()=>new Promise(()=>{})}});});
 expect(await page.evaluate(probeInPage,{variant:'vp9',timeoutMs:25})).toBe('vp9 sin respuesta en 25 ms');
 await page.evaluate(()=>{Object.defineProperty(window,'AudioEncoder',{configurable:true,value:{isConfigSupported:()=>new Promise(()=>{})}});});
 expect(await page.evaluate(probeInPage,{variant:'opus-then-vp9',timeoutMs:25})).toBe('Opus sin respuesta en 25 ms');
});
