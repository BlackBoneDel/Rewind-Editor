import {expect,test} from '@playwright/test';

test.use({hasTouch:true,viewport:{width:390,height:844}});

test('añadir texto abre ajustes y cierra la biblioteca en el teléfono',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20000});
 await page.getByRole('button',{name:'Biblioteca móvil'}).tap();await page.locator('.library-tabs').getByRole('button',{name:'Texto'}).tap();
 await page.getByRole('button',{name:/Añadir texto/}).tap();await expect(page.locator('.library')).toHaveCount(0);await expect(page.locator('.inspector')).toBeVisible();await expect(page.locator('.timeline-clip.text')).toHaveCount(2);
});
