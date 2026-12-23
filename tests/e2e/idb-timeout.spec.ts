import {expect,test,type Page} from '@playwright/test';

async function simulateBlockedOpening(page:Page){
 await page.addInitScript(()=>{
  const nativeOpen=indexedDB.open.bind(indexedDB),nativeTimeout=window.setTimeout.bind(window);(window as any).lateClosed=0;(window as any).lateTransactions=0;
  window.setTimeout=((fn:TimerHandler,delay?:number,...args:unknown[])=>nativeTimeout(fn,delay===15000?200:delay,...args)) as typeof window.setTimeout;
  Object.defineProperty(indexedDB,'open',{configurable:true,value:(name:string,version?:number)=>{
   if(name!=='rewind-editor')return nativeOpen(name,version);
   const request:any={transaction:null,error:null,result:{close(){(window as any).lateClosed++;},transaction(){(window as any).lateTransactions++;throw new Error('La apertura tardía no debe iniciar transacciones.');}}};
   nativeTimeout(()=>request.onsuccess?.(new Event('success')),1000);return request;
  }});
 });
}
test('inicio avisa si IndexedDB queda bloqueado y cierra conexiones tardías',async({page})=>{
 await simulateBlockedOpening(page);await page.goto('/');await expect(page.getByRole('alert')).toContainText('La apertura del almacenamiento local tardó demasiado.');await expect(page.getByText('Cargando proyectos locales…')).toHaveCount(0);await expect.poll(()=>page.evaluate(()=>(window as any).lateClosed)).toBeGreaterThanOrEqual(1);expect(await page.evaluate(()=>(window as any).lateTransactions)).toBe(0);
});
test('el editor no guarda un proyecto desde una conexión que llegó después del error',async({page})=>{
 await simulateBlockedOpening(page);await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('La apertura del almacenamiento local tardó demasiado.');await expect.poll(()=>page.evaluate(()=>(window as any).lateClosed)).toBeGreaterThanOrEqual(1);expect(await page.evaluate(()=>(window as any).lateTransactions)).toBe(0);
});

test('una eliminación bloqueada real no permite crear almacenes tras agotar la apertura',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium','La coordinación IndexedDB real se comprueba en Chromium.');await page.goto('/');await expect(page.getByRole('button',{name:'Crear proyecto'})).toBeEnabled();
 await page.evaluate(()=>new Promise<void>((resolve,reject)=>{const open=indexedDB.open('rewind-editor',1);open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result;(window as any).releaseHeldDb=()=>db.close();(window as any).deleteDone=false;const del=indexedDB.deleteDatabase('rewind-editor');del.onblocked=()=>resolve();del.onsuccess=()=>{(window as any).deleteDone=true;};del.onerror=()=>reject(del.error);};}));
 const other=await context.newPage();await other.addInitScript(()=>{const nativeTimeout=window.setTimeout.bind(window);window.setTimeout=((fn:TimerHandler,delay?:number,...args:unknown[])=>nativeTimeout(fn,delay===15000?200:delay,...args)) as typeof window.setTimeout;const original=IDBDatabase.prototype.createObjectStore;(window as any).lateStores=0;IDBDatabase.prototype.createObjectStore=function(...args){(window as any).lateStores++;return original.apply(this,args);};});
 await other.goto('/');await expect(other.getByRole('alert')).toContainText('La apertura del almacenamiento local tardó demasiado.');await page.evaluate(()=>(window as any).releaseHeldDb());await expect.poll(()=>page.evaluate(()=>(window as any).deleteDone)).toBe(true);await other.waitForTimeout(300);expect(await other.evaluate(()=>(window as any).lateStores)).toBe(0);await other.close();
});
