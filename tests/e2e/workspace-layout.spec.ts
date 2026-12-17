import {expect,test,type Page} from '@playwright/test';
const open=async(page:Page)=>{await page.setViewportSize({width:1440,height:1000});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');};
const drag=async(page:Page,selector:string,dx:number,dy:number)=>{const box=(await page.getByRole('separator',{name:selector}).boundingBox())!;await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+dx,box.y+box.height/2+dy,{steps:6});await page.mouse.up();};

test('redimensiona paneles con puntero y teclado, guarda y restablece',async({page})=>{
 await open(page);const library=page.locator('.library'),inspector=page.locator('.inspector'),timeline=page.locator('.timeline');const a=(await library.boundingBox())!,b=(await inspector.boundingBox())!,t=(await timeline.boundingBox())!;
 await drag(page,'Ajustar ancho de biblioteca',90,0);expect((await library.boundingBox())!.width).toBeCloseTo(a.width+90,0);
 const divider=page.getByRole('separator',{name:'Ajustar ancho del inspector'});await divider.focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('Shift+ArrowLeft');expect((await inspector.boundingBox())!.width).toBeCloseTo(b.width+60,0);
 await drag(page,'Ajustar altura de línea de tiempo',0,-80);expect((await timeline.boundingBox())!.height).toBeCloseTo(t.height+80,0);
 await expect(page.getByRole('button',{name:'Deshacer',exact:true})).toBeDisabled();await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');expect((await library.boundingBox())!.width).toBeCloseTo(a.width+90,0);expect((await inspector.boundingBox())!.width).toBeCloseTo(b.width+60,0);expect((await timeline.boundingBox())!.height).toBeCloseTo(t.height+80,0);
 await page.getByRole('button',{name:'Restablecer paneles'}).click();expect((await library.boundingBox())!.width).toBeCloseTo(a.width,0);expect((await timeline.boundingBox())!.height).toBeCloseTo(t.height,0);
});

test('acopla paneles por clic, arrastre y teclado sin alterar el proyecto',async({page})=>{
 await open(page);const library=page.locator('.library'),inspector=page.locator('.inspector'),timeline=page.locator('.timeline'),viewer=page.locator('.viewer');expect((await library.boundingBox())!.x).toBeLessThan((await inspector.boundingBox())!.x);
 const move=page.getByRole('button',{name:'Mover biblioteca al otro lado'});const box=(await move.boundingBox())!;await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+90,box.y+box.height/2,{steps:5});await page.mouse.up();expect((await library.boundingBox())!.x).toBeGreaterThan((await inspector.boundingBox())!.x);
 await page.getByRole('button',{name:'Mover línea de tiempo arriba'}).focus();await page.keyboard.press('Enter');expect((await timeline.boundingBox())!.y).toBeLessThan((await viewer.boundingBox())!.y);await expect(page.getByRole('button',{name:'Deshacer',exact:true})).toBeDisabled();
 await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');expect((await library.boundingBox())!.x).toBeGreaterThan((await inspector.boundingBox())!.x);expect((await timeline.boundingBox())!.y).toBeLessThan((await viewer.boundingBox())!.y);
 await page.getByRole('button',{name:'Contraer biblioteca'}).click();await page.getByRole('button',{name:'Abrir biblioteca'}).click();expect((await library.boundingBox())!.x).toBeGreaterThan((await inspector.boundingBox())!.x);await page.getByRole('button',{name:'Restablecer paneles'}).click();expect((await library.boundingBox())!.x).toBeLessThan((await inspector.boundingBox())!.x);expect((await timeline.boundingBox())!.y).toBeGreaterThan((await viewer.boundingBox())!.y);
});

test('maneja preferencias corruptas y límites, sin mover el cabezal',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('rewind-workspace-layout-v1','{no es JSON'));await open(page);const grip=page.getByRole('separator',{name:'Ajustar ancho de biblioteca'});await expect(grip).toHaveAttribute('aria-valuenow','272');const time=await page.locator('.timecode').textContent();await grip.focus();await page.keyboard.press('End');await expect(grip).toHaveAttribute('aria-valuenow','500');await page.keyboard.press('Home');await expect(grip).toHaveAttribute('aria-valuenow','190');expect(await page.locator('.timecode').textContent()).toBe(time);
});

test('los paneles quedan en pantalla en móvil y tras cambiar el tamaño de ventana',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Abrir biblioteca'}).click();const panel=page.locator('.library');await expect(panel).toBeVisible();await page.getByRole('button',{name:'Mover biblioteca al otro lado'}).click();let r=(await panel.boundingBox())!;expect(r.x).toBeGreaterThanOrEqual(0);expect(r.x+r.width).toBeLessThanOrEqual(391);await page.getByRole('separator',{name:'Ajustar ancho de biblioteca'}).focus();await page.keyboard.press('End');r=(await panel.boundingBox())!;expect(r.x+r.width).toBeLessThanOrEqual(391);await page.setViewportSize({width:320,height:640});r=(await panel.boundingBox())!;expect(r.x).toBeGreaterThanOrEqual(0);expect(r.x+r.width).toBeLessThanOrEqual(321);await page.getByRole('button',{name:'Contraer biblioteca'}).click();await page.getByRole('button',{name:'Abrir biblioteca'}).click();await expect(panel).toBeVisible();
});

test('los divisores invierten el sentido tras cambiar los paneles de posición',async({page})=>{
 await open(page);await page.getByRole('button',{name:'Mover inspector al otro lado'}).click();await page.getByRole('button',{name:'Mover línea de tiempo arriba'}).click();const library=page.locator('.library'),inspector=page.locator('.inspector'),timeline=page.locator('.timeline');const l=(await library.boundingBox())!.width,i=(await inspector.boundingBox())!.width,t=(await timeline.boundingBox())!.height;
 await drag(page,'Ajustar ancho de biblioteca',-40,0);expect((await library.boundingBox())!.width).toBeCloseTo(l+40,0);await drag(page,'Ajustar ancho del inspector',40,0);expect((await inspector.boundingBox())!.width).toBeCloseTo(i+40,0);await drag(page,'Ajustar altura de línea de tiempo',0,40);expect((await timeline.boundingBox())!.height).toBeCloseTo(t+40,0);
});

test.describe('interacción táctil',()=>{
 test.use({hasTouch:true});
 test('arrastra el divisor con un dedo',async({page,browserName})=>{
  test.skip(browserName!=='chromium','El gesto se inyecta mediante CDP en Chromium.');await open(page);const grip=page.getByRole('separator',{name:'Ajustar ancho de biblioteca'}),before=(await page.locator('.library').boundingBox())!.width,box=(await grip.boundingBox())!,x=box.x+box.width/2,y=box.y+box.height/2;const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+60,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});expect((await page.locator('.library').boundingBox())!.width).toBeCloseTo(before+60,0);await cdp.detach();
 });
});
