import { test, expect } from '@playwright/test';
import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {decodeIndependentAudio,tone} from './helpers/independent-audio';

test('importa y exporta video VFR con audio más una pista WAV',async({page,browserName})=>{
  test.setTimeout(120_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
  await page.locator('input[type=file]').first().setInputFiles([resolve('tests/fixtures/vfr-audio.webm'),resolve('tests/fixtures/tono.wav')]);
  await expect(page.getByRole('button',{name:'Añadir vfr-audio.webm',exact:true})).toBeVisible();
  // La importación múltiple es secuencial; editar durante la segunda cancela esa importación por seguridad.
  await page.getByRole('button',{name:'Audio',exact:true}).first().click();
  await expect(page.getByRole('button',{name:'Añadir tono.wav',exact:true})).toBeVisible({timeout:20_000});
  await page.getByRole('button',{name:'Medios',exact:true}).first().click();
  await page.getByRole('button',{name:'Añadir vfr-audio.webm',exact:true}).click();
  await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  await page.getByRole('button',{name:'Audio',exact:true}).first().click();await expect(page.getByRole('button',{name:'Añadir tono.wav',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Añadir tono.wav',exact:true}).click();
  const supports=await page.evaluate(async()=>typeof VideoEncoder!=='undefined' && typeof AudioEncoder!=='undefined' && (await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000})).supported);
  test.skip(!supports,'El navegador no admite la codificación Opus para esta prueba.');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:90_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
  const exportPath=(await download.path())!;const bytes=await readFile(exportPath);const input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});
  try {expect(await input.getPrimaryVideoTrack()).not.toBeNull();expect(await input.getPrimaryAudioTrack()).not.toBeNull();}finally{input.dispose();}
  const signal=browserName==='webkit' ? (()=>{const {samples,rate}=decodeIndependentAudio(exportPath);let sum=0;for(const n of samples)sum+=n*n;return {rms:Math.sqrt(sum/samples.length),tone440:tone(samples,rate,440),tone660:tone(samples,rate,660)};})() : await page.evaluate(async(base64)=>{
    const raw=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));const audio=new AudioContext();
    try {const decoded=await audio.decodeAudioData(raw.buffer.slice(0));const samples=decoded.getChannelData(0),rate=decoded.sampleRate;let sum=0;for(const n of samples)sum+=n*n;
      const amplitude=(hz:number)=>{let sin=0,cos=0;const from=Math.floor(rate*.2),to=Math.min(samples.length,Math.floor(rate*.8));for(let i=from;i<to;i++){const phase=2*Math.PI*hz*i/rate;sin+=samples[i]*Math.sin(phase);cos+=samples[i]*Math.cos(phase);}return 2*Math.hypot(sin,cos)/(to-from);};
      return {rms:Math.sqrt(sum/samples.length),tone440:amplitude(440),tone660:amplitude(660)};
    }finally{await audio.close();}
  },bytes.toString('base64'));
  expect(signal.rms).toBeGreaterThan(.001);expect(signal.tone440).toBeGreaterThan(.02);expect(signal.tone660).toBeGreaterThan(.02);
});
