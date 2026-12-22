import {expect,test} from '@playwright/test';
import {probeInPage} from '../helpers/codec-probe.mjs';
import {captureProbe,isolatedCodecProbe} from '../helpers/codec-watchdog.mjs';

// El proceso aislado evita que una consulta que bloquea WebKit congele el
// corredor. Su límite incluye inicio, consulta y cierre, no prueba soporte.
for(const variant of ['vp9','vp8','opus-then-vp9'] as const) test(`diagnóstico de consulta de códec: ${variant}`,async({browserName},testInfo)=>{
 test.skip(browserName!=='webkit','Diagnóstico de WebKit.');
 const result=await isolatedCodecProbe(variant,new URL('/?project=legacy',testInfo.project.use.baseURL!).href);
 console.log('WEBKIT_CODEC_DIAGNOSTIC '+JSON.stringify({variant,result}));
});

test('el vigilante termina procesos bloqueados y no oculta errores',async()=>{
 expect(await captureProbe(async()=>{throw new Error('contexto cerrado https://example.invalid/token');})).toBe('consulta falló: contexto cerrado [URL omitida]');
 expect(await isolatedCodecProbe('test-false','',5000)).toBe(false);
 expect(await isolatedCodecProbe('test-hang','',300)).toBe('proceso sin respuesta en 300 ms');
 await expect(isolatedCodecProbe('test-error','',5000)).rejects.toThrow('fallo de prueba del proceso');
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
