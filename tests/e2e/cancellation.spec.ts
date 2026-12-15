import {expect,test} from '@playwright/test';

test('cancelar una exportación no bloquea el editor',async({page})=>{
  test.setTimeout(90_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/');await expect(page.locator('.saved')).toContainText('Guardado');
  const supports=await page.evaluate(async()=>{
    if(typeof VideoEncoder==='undefined')return false;
    if(typeof AudioEncoder!=='undefined')try{await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});}catch{/* el vídeo silencioso no requiere Opus */}
    for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3_000_000})).supported)return true;}catch{/* otro códec */}
    return false;
  });
  test.skip(!supports,'El navegador no ofrece VP8/VP9 para esta resolución.');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();
  await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('status')).toContainText('Exportación cancelada');
  await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  await page.locator('.timeline-clip.image').click();await expect(page.locator('.timeline-clip.image')).toHaveClass(/is-selected/);
});
