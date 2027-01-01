import {expect,test} from '@playwright/test';

test.use({hasTouch:true});

for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390}]){
 test(`transporte táctil sin solapamientos y desplazable en ${viewport.width} × ${viewport.height}`,async({page})=>{
  await page.setViewportSize(viewport);
  test.skip(!await page.evaluate(()=>matchMedia('(pointer: coarse)').matches),'El motor no expone puntero táctil en este perfil');
  await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20000});
  const transport=page.locator('.transport:not(.transport-vertical)');
  const geometry=await transport.evaluate(el=>{
   const buttons=[...el.querySelectorAll<HTMLButtonElement>('.transport-controls button')].map(button=>{const r=button.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height};});
   return {buttons,width:el.clientWidth,content:el.scrollWidth,overflow:getComputedStyle(el).overflowX};
  });
  expect(geometry.overflow).toBe('auto');expect(geometry.content).toBeGreaterThan(geometry.width);
  for(const [index,button] of geometry.buttons.entries()){
   expect(button.width).toBeGreaterThanOrEqual(40);expect(button.height).toBeGreaterThanOrEqual(40);
   if(index)expect(button.left).toBeGreaterThanOrEqual(geometry.buttons[index-1].right-.5);
  }
  await transport.evaluate(el=>el.scrollLeft=el.scrollWidth);
  await page.getByRole('button',{name:'Ir al final',exact:true}).tap();await expect(page.locator('.timecode')).not.toHaveText('00:00:00:00');
  await transport.evaluate(el=>el.scrollLeft=0);
  await page.getByRole('button',{name:'Ir al inicio',exact:true}).tap();await expect(page.locator('.timecode')).toHaveText('00:00:00:00');
  await page.getByRole('button',{name:'Reproducir',exact:true}).tap();await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(viewport.width);
 });
}

test('barra móvil compacta mantiene acciones alcanzables y entradas legibles',async({page})=>{
 await page.setViewportSize({width:320,height:568});
 test.skip(!await page.evaluate(()=>matchMedia('(pointer: coarse)').matches),'El motor no expone puntero táctil en este perfil');
 await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20000});
 for(const label of ['Descargar proyecto JSON','Deshacer','Rehacer','Ayuda','Exportar']){
  const button=page.locator('.topbar').getByRole('button',{name:label,exact:true});const box=(await button.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(40);expect(box.height).toBeGreaterThanOrEqual(44);expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(320);
 }
 await page.getByRole('button',{name:'Biblioteca móvil'}).tap();await expect(page.getByRole('textbox',{name:'Buscar archivos'})).toHaveCSS('font-size','16px');await expect(page.locator('.library')).toHaveCSS('backdrop-filter','none');
 await page.getByRole('button',{name:'Ajustes del clip'}).tap();await expect(page.getByRole('combobox',{name:'Recurso del clip'})).toHaveCSS('font-size','16px');await expect(page.locator('.inspector')).toHaveCSS('backdrop-filter','none');
 await page.getByRole('button',{name:'Ajustes del clip'}).tap();await page.getByRole('button',{name:'Exportar',exact:true}).tap();await expect(page.getByRole('dialog',{name:'Exportar video'})).toBeVisible();await page.getByRole('button',{name:'Cancelar',exact:true}).tap();
 await page.getByRole('button',{name:'Inicio de proyectos'}).tap();await expect(page.getByLabel('Nombre del proyecto')).toHaveCSS('font-size','16px');
});

test('el transporte vertical conserva controles táctiles y permite restablecerse',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 test.skip(!await page.evaluate(()=>matchMedia('(pointer: coarse)').matches),'El motor no expone puntero táctil en este perfil');
 await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20000});
 const transport=page.locator('.transport');await transport.evaluate(el=>el.scrollLeft=el.scrollWidth);await page.getByRole('button',{name:'Poner controles en vertical'}).tap();
 await expect(transport).toHaveClass(/transport-vertical/);await expect(transport).toHaveCSS('backdrop-filter','none');
 const play=page.getByRole('button',{name:'Reproducir',exact:true});const box=(await play.boundingBox())!;expect(box.width).toBeGreaterThanOrEqual(40);expect(box.height).toBeGreaterThanOrEqual(40);await play.tap();await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Restablecer controles del visor'}).tap();await expect(transport).not.toHaveClass(/transport-floating/);
});

test('girar el teléfono con un panel abierto conserva navegación y controles',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20000});
 const nav=page.getByRole('navigation',{name:'Navegación del editor móvil'});await nav.getByRole('button',{name:'Biblioteca móvil'}).tap();await expect(page.locator('.library')).toBeVisible();
 for(const viewport of [{width:844,height:390},{width:390,height:844}]){
  await page.setViewportSize(viewport);await expect(page.locator('.library')).toBeVisible();await expect(nav).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(viewport.width);
  await nav.getByRole('button',{name:'Ajustes del clip'}).tap();await expect(page.locator('.inspector')).toBeVisible();await expect(page.locator('.library')).toHaveCount(0);
  await nav.getByRole('button',{name:'Biblioteca móvil'}).tap();await expect(page.locator('.library')).toBeVisible();
 }
 await nav.getByRole('button',{name:'Biblioteca móvil'}).tap();await expect(page.locator('.library')).toHaveCount(0);await page.getByRole('button',{name:'Reproducir',exact:true}).tap();await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
});
