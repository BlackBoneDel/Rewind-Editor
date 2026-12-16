import { expect,test } from '@playwright/test';

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:640}])test(`el visor respeta proporción y no tapa controles en ${viewport.width}px`,async({page})=>{
  await page.setViewportSize(viewport);await page.goto('/?project=legacy');await expect(page.locator('.preview-media')).toBeVisible();
  const verify=async(ratio:number)=>{
    const screen=(await page.locator('.preview-screen').boundingBox())!,wrapper=(await page.locator('.preview-wrapper').boundingBox())!,transport=(await page.locator('.transport').boundingBox())!;
    expect(screen.width).toBeGreaterThan(30);expect(screen.width/screen.height).toBeCloseTo(ratio,2);
    expect(Math.abs(screen.width-wrapper.width)).toBeLessThan(1);expect(Math.abs(screen.height-wrapper.height)).toBeLessThan(1);
    expect(screen.y+screen.height).toBeLessThanOrEqual(transport.y+1);
    await page.getByRole('button',{name:'Ir al corte siguiente'}).click();
  };
  await verify(16/9);
  await expect(page.locator('.saved')).toContainText('Guardado');
  const project=await page.evaluate(()=>new Promise<any>((resolve,reject)=>{const request=indexedDB.open('rewind-editor',1);request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,r=db.transaction('projects').objectStore('projects').get('current');r.onerror=()=>reject(r.error);r.onsuccess=()=>{db.close();resolve(r.result);};};}));
  project.width=1080;project.height=1920;
  await page.locator('input[accept^=".json"]').setInputFiles({name:'vertical.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await expect(page.getByRole('status')).toContainText('Proyecto abierto');await expect(page.locator('.preview-media')).toBeVisible();await verify(9/16);
});
