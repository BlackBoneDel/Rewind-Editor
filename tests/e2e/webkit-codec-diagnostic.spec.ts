import {test} from '@playwright/test';

for(const variant of ['vp9','vp8','opus-then-vp9'] as const) test(`diagnóstico de consulta de códec: ${variant}`,async({page,browserName})=>{
  test.skip(browserName!=='webkit','Diagnóstico de WebKit.');
  await page.goto('/?project=legacy');
  const result=await page.evaluate(async variant=>{
    if(typeof VideoEncoder==='undefined')return 'sin VideoEncoder';
    if(variant==='opus-then-vp9' && typeof AudioEncoder!=='undefined')await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});
    const codec=variant==='vp8'?'vp8':'vp09.00.10.08';
    return (await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000})).supported;
  },variant).catch(error=>`consulta falló: ${error instanceof Error ? error.message : String(error)}`);
  console.log('WEBKIT_CODEC_DIAGNOSTIC '+JSON.stringify({variant,result}));
});
