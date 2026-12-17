import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('la interfaz inicial no presenta infracciones axe graves o críticas',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(result.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);
});

test('el diálogo de exportación no presenta infracciones axe graves o críticas',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();
  const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(result.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);
});

test('el diálogo mantiene el foco, ignora atajos del editor y devuelve el foco al cerrarse',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const open=page.getByRole('button',{name:'Exportar',exact:true});await open.focus();await page.keyboard.press('Enter');
  const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'Cerrar'})).toBeFocused();
  await expect(page.locator('header.topbar')).toHaveAttribute('inert','');await expect(page.locator('main.workspace')).toHaveAttribute('inert','');
  await page.evaluate(()=>document.querySelector<HTMLButtonElement>('header.topbar button')?.focus());
  await expect(dialog.getByRole('button',{name:'Cerrar'})).toBeFocused();
  await page.keyboard.press('Shift+Tab');await expect(dialog.getByRole('button',{name:'Exportar WebM'})).toBeFocused();
  await page.keyboard.press('Tab');await expect(dialog.getByRole('button',{name:'Cerrar'})).toBeFocused();
  const clips=await page.locator('.timeline-clip').count();await page.keyboard.press('Delete');expect(await page.locator('.timeline-clip').count()).toBe(clips);
  await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(page.locator('header.topbar')).not.toHaveAttribute('inert','');await expect(open).toBeFocused();
});

for(const panel of ['biblioteca','inspector'] as const)test(`axe: panel móvil de ${panel}`,async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/?project=legacy');await expect(page.locator('.preview-media')).toBeVisible();
  await page.getByRole('button',{name:panel==='biblioteca'?'Abrir biblioteca':'Abrir inspector'}).click();
  const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(result.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);
});


test('los errores de exportación se anuncian dentro del diálogo activo',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(window,'VideoEncoder',{value:undefined,configurable:true});Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true});});
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Exportar',exact:true}).click();
  const dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'Exportar WebM'}).click();
  await expect(dialog.getByRole('status')).toContainText('WebCodecs no está disponible');
  const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(result.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);
  await dialog.getByRole('button',{name:'Cerrar aviso'}).click();await expect(dialog.getByRole('status')).toHaveCount(0);
});

test('Chromium retira el fondo inerte del árbol de accesibilidad durante el diálogo',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Esta comprobación usa el protocolo de accesibilidad de Chromium.');
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');const cdp=await page.context().newCDPSession(page);await cdp.send('Accessibility.enable');
  const nodes=async()=>(await cdp.send('Accessibility.getFullAXTree')).nodes;
  const hasNewProject=(list:Awaited<ReturnType<typeof nodes>>)=>list.some(node=>!node.ignored&&node.role?.value==='button'&&node.name?.value==='Vaciar proyecto actual');
  expect(hasNewProject(await nodes())).toBe(true);await page.getByRole('button',{name:'Exportar',exact:true}).click();
  await expect(page.getByRole('dialog')).toBeVisible();expect(hasNewProject(await nodes())).toBe(false);
  await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);expect(hasNewProject(await nodes())).toBe(true);await cdp.detach();
});
test('el diálogo de exportación largo permite llegar a sus acciones en pantallas bajas',async({page})=>{
 await page.setViewportSize({width:375,height:520});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toHaveCount(1);await expect(page.getByRole('dialog',{name:'Protección del proyecto'})).toHaveCount(0);await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Exportar solo un intervalo').check();const button=page.getByRole('button',{name:'Exportar WebM'});await button.scrollIntoViewIfNeeded();const box=await button.boundingBox();expect(box).not.toBeNull();expect(box!.y).toBeGreaterThanOrEqual(0);expect(box!.y+box!.height).toBeLessThanOrEqual(520);await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByRole('dialog',{name:'Exportar video'})).toHaveCount(0);
});

test('axe: paneles intercambiados y línea de tiempo superior',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Mover biblioteca al otro lado'}).click();await page.getByRole('button',{name:'Mover línea de tiempo arriba'}).click();await page.getByRole('separator',{name:'Ajustar ancho de biblioteca'}).focus();await page.keyboard.press('ArrowLeft');
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(result.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);
});

test('axe: visor ampliado mantiene el fondo inerte',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Ampliar visor'}).click();await expect(page.locator('header.topbar')).toHaveAttribute('inert','');await expect(page.locator('.timeline')).toHaveAttribute('inert','');const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(result.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);await page.keyboard.press('Escape');await expect(page.locator('header.topbar')).not.toHaveAttribute('inert','');
});
