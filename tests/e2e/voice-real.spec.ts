import {expect,test} from '@playwright/test';

const model=process.env.REWIND_TEST_VOICE_MODEL, audio=process.env.REWIND_TEST_VOICE_WAV;
test('Whisper local transcribe una muestra aportada sin enviar audio ni modelo',async({page,browserName})=>{
 test.skip(browserName!=='chromium'||!model||!audio,'Requiere modelo y WAV locales explícitos; no se descargan en CI.');test.setTimeout(240000);
 const external:string[]=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:5174/')&&!r.url().startsWith('blob:'))external.push(r.url());});
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Asistente',exact:true}).click();await page.getByText('Transcribir una grabación local (experimental)').click();
 await page.getByLabel('Modelo local Whisper base q5_1').setInputFiles(model!);await page.getByLabel('Grabación WAV local').setInputFiles(audio!);const start=Date.now();await page.getByRole('button',{name:'Transcribir grabación'}).click();
 try{await expect(page.getByLabel('Transcripción editable')).toBeVisible({timeout:190000});}catch(error){console.log('VOICE_STATUS '+JSON.stringify(await page.locator('.voice-lab').innerText().catch(()=>'')));throw error;}const text=await page.getByLabel('Transcripción editable').inputValue();console.log('VOICE_REAL_RESULT '+JSON.stringify({elapsedMs:Date.now()-start,text}));expect(text.length).toBeGreaterThan(0);if(process.env.REWIND_TEST_VOICE_EXPECT)expect(text.toLowerCase()).toContain(process.env.REWIND_TEST_VOICE_EXPECT.toLowerCase());expect(external).toEqual([]);
 await page.getByRole('button',{name:'Usar como orden'}).click();await expect(page.getByLabel('Orden')).toHaveValue(text.slice(0,120));await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
});
