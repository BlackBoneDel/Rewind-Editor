import {expect,test} from '@playwright/test';

test('el servidor mantiene aislamiento al revalidar el worker',async({request})=>{
 const path='/src/lib/background-worker.ts?worker_file&type=module';const first=await request.get(path);expect(first.status()).toBe(200);expect(first.headers()['cross-origin-embedder-policy']).toBe('require-corp');const etag=first.headers().etag;expect(etag).toBeTruthy();const cached=await request.get(path,{headers:{'If-None-Match':etag}});expect(cached.status()).toBe(304);expect(cached.headers()['cross-origin-embedder-policy']).toBe('require-corp');expect(cached.headers()['cross-origin-opener-policy']).toBe('same-origin');
});
