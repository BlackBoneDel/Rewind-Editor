import { test } from '@playwright/test';
import { resolve } from 'node:path';

test('diagnóstico de Blob y File en IndexedDB de WebKit', async ({page, browserName}) => {
  test.skip(browserName !== 'webkit', 'Diagnóstico específico de WebKit.');
  await page.goto('/?project=legacy');
  // Se usa un input independiente para que la importación del editor no lo consuma.
  await page.evaluate(() => { const input=document.createElement('input'); input.type='file'; input.id='diagnostic'; document.body.append(input); });
  await page.locator('#diagnostic').setInputFiles(resolve('public/demo/coast.jpg'));
  const result=await page.evaluate(async () => {
    const file=(document.querySelector('#diagnostic') as HTMLInputElement).files![0];
    const fetched=await (await fetch('/demo/coast.jpg')).blob();
    const copy=new Blob([await file.arrayBuffer()], {type:file.type});
    const items: [string, Blob | Uint8Array | ArrayBuffer][]=[['file',file],['fileSlice',file.slice(0,file.size,file.type)],['copiedFile',copy],['fetchBlob',fetched],['memoryBlob',new Blob(['synthetic'])],['uint8',new Uint8Array([1,2,3])],['arrayBuffer',new Uint8Array([1,2,3]).buffer]];
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('rewind-webkit-diagnostic',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    const output:Record<string,string>={opfs: typeof navigator.storage?.getDirectory};
    try { for(const [name,value] of items) {
      output[name]=await new Promise<string>(resolve=>{
        try {const tx=db.transaction('data','readwrite');const r=tx.objectStore('data').put(value,name);let error='';r.onerror=()=>{error=r.error?.message??'request error';};tx.oncomplete=()=>resolve('ok');tx.onabort=()=>resolve(error || tx.error?.message || 'transaction aborted');}catch(e){resolve(e instanceof Error?e.message:String(e));}
      });
    }} finally { db.close(); indexedDB.deleteDatabase('rewind-webkit-diagnostic'); }
    return output;
  });
  console.log('WEBKIT_STORAGE_DIAGNOSTIC '+JSON.stringify(result));
});
