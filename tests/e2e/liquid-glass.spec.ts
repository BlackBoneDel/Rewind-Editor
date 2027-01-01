import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('la línea de tiempo no aplica blur con más de veinte clips',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
 const project=JSON.parse(await readFile((await download.path())!,'utf8'));const original=project.clips.find((clip:{kind:string})=>clip.kind==='image');
 project.clips=[...project.clips,...Array.from({length:21},(_,i)=>({...original,id:`glass-test-${i}`,start:original.start+i*.1}))];
 await page.locator('input[accept^=".json"]').setInputFiles({name:'glass.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
 await expect(page.locator('.timeline-clip')).toHaveCount(23);await expect(page.locator('.timeline')).toHaveCSS('backdrop-filter','none');
 expect(['','none']).toContain(await page.locator('.timeline').evaluate(el=>getComputedStyle(el).getPropertyValue('-webkit-backdrop-filter')));
 await expect(page.getByRole('button',{name:'Reproducir',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Reproducir',exact:true}).click();await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
});

test('tokens, tipografía local, foco y panel con fallback',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20000});
 const values=await page.evaluate(async()=>{await document.fonts.ready;const root=getComputedStyle(document.documentElement),library=getComputedStyle(document.querySelector('.library')!);return {accent:root.getPropertyValue('--accent').trim(),blur:root.getPropertyValue('--glass-blur').trim(),font:document.fonts.check('600 14px Inter'),support:CSS.supports('backdrop-filter','blur(1px)')||CSS.supports('-webkit-backdrop-filter','blur(1px)'),background:library.backgroundColor,filter:library.backdropFilter};});
 expect(values.accent).toBe('#0A84FF');expect(values.blur).toBe('blur(28px) saturate(180%)');expect(values.font).toBe(true);if(!values.support)expect(values.background).toBe('rgba(28, 28, 30, 0.92)');
 const focus=page.getByRole('button',{name:'Deshacer',exact:true});await page.getByRole('separator',{name:'Ajustar altura de línea de tiempo'}).focus();await expect(page.getByRole('separator',{name:'Ajustar altura de línea de tiempo'})).toHaveCSS('outline-width','3px');await expect(focus).toBeDisabled();
});
