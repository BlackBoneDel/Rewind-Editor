import {webkit} from '@playwright/test';
import {probeInPage} from './codec-probe.mjs';
import {captureProbe} from './codec-watchdog.mjs';

const [variant,url]=process.argv.slice(2);
// Casos controlados para probar el vigilante del proceso, sin navegador.
if(variant==='test-hang')await new Promise(()=>{setInterval(()=>{},1000);});
else if(variant==='test-error')throw new Error('fallo de prueba del proceso');
else if(variant==='test-false')process.send?.({result:false});
else {
 const browser=await webkit.launch();
 try {
  const page=await browser.newPage();
  await page.goto(url);
  // WebKit puede cerrar el contexto mientras consulta el códec. Es un
  // resultado del diagnóstico, no soporte ni un fallo de infraestructura.
  const result=await captureProbe(()=>page.evaluate(probeInPage,{variant,timeoutMs:10000}));
  await browser.close().catch(()=>{});
  process.send?.({result});
 } finally {
  await browser.close().catch(()=>{});
 }
}
