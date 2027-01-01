import type {Page} from '@playwright/test';

/** Mantiene pendiente la cesión inicial de la preparación para probar la cancelación sin una carrera de 150 ms.
 * La cancelación de decodificadores ya iniciados se cubre en las pruebas unitarias de PreparedAudioCache. */
export async function holdNextPreparation(page:Page){
 await page.evaluate(()=>{
  const original=window.setTimeout;
  window.setTimeout=function(handler:TimerHandler,timeout?:number,...args:unknown[]){
   if(timeout===150){window.setTimeout=original;return original.call(window,handler,1500,...args);}
   return original.call(window,handler,timeout,...args);
  };
 });
}
