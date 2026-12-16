import {describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import vm from 'node:vm';

const source=readFileSync(resolve(process.cwd(),'src/lib/offline-worker.js'),'utf8').replace('__CACHE_VERSION__',JSON.stringify('new')).replace('__PRECACHE__',JSON.stringify(['index.html','assets/main.js','demo/coast.jpg']));
function setup(scope='https://rewind.test/editor/'){
 const handlers:Record<string,(event:any)=>void>={},store={addAll:vi.fn(async(_urls:string[])=>{}),match:vi.fn(async(_key:string):Promise<string|undefined>=>'cached')};
 const caches={open:vi.fn(async(_name:string)=>store),delete:vi.fn(async(_name:string)=>true),keys:vi.fn(async()=>['rewind-shell-%2Feditor%2F-old','rewind-shell-%2Feditor%2F-new','rewind-shell-%2Fother%2F-old','other-app'])};
 const fetch=vi.fn(async(_request:unknown)=>'network');
 vm.runInNewContext(source,{self:{registration:{scope},addEventListener:(type:string,fn:(event:any)=>void)=>{handlers[type]=fn;}},URL,Request,Set,caches,fetch});
 return {handlers,store,caches,fetch};
}
function dispatchFetch(h:ReturnType<typeof setup>,url:string,options:{method?:string;mode?:string;range?:boolean}={}){
 let response:Promise<string>|undefined;
 h.handlers.fetch({request:{url,method:options.method??'GET',mode:options.mode??'cors',headers:{has:(name:string)=>name==='range'&&!!options.range}},respondWith:(p:Promise<string>)=>{response=p;}});
 return response;
}
describe('política sin conexión del service worker',()=>{
 it('instala únicamente los archivos enumerados y evita respuestas parciales de la caché HTTP',async()=>{const h=setup();let wait!:Promise<void>;h.handlers.install({waitUntil:(p:Promise<void>)=>wait=p});await wait;const requests=h.store.addAll.mock.calls[0][0] as unknown as Request[];expect(requests.map(request=>request.url)).toEqual(['https://rewind.test/editor/index.html','https://rewind.test/editor/assets/main.js','https://rewind.test/editor/demo/coast.jpg']);expect(requests.map(request=>request.cache)).toEqual(['no-store','no-store','no-store']);});
 it('si falla la instalación elimina la caché incompleta y propaga el error',async()=>{const h=setup();h.store.addAll.mockRejectedValueOnce(Error('sin cuota'));let wait!:Promise<void>;h.handlers.install({waitUntil:(p:Promise<void>)=>wait=p});await expect(wait).rejects.toThrow('sin cuota');expect(h.caches.delete).toHaveBeenCalledWith('rewind-shell-%2Feditor%2F-new');});
 it('elimina solo versiones antiguas de la caché de interfaz',async()=>{const h=setup();let wait!:Promise<void>;h.handlers.activate({waitUntil:(p:Promise<void>)=>wait=p});await wait;expect(h.caches.delete).toHaveBeenCalledTimes(1);expect(h.caches.delete).toHaveBeenCalledWith('rewind-shell-%2Feditor%2F-old');});
 it.each(['https://rewind.test/editor/','https://rewind.test/editor/index.html','https://rewind.test/editor/?proyecto=local'])('sirve navegación %s desde el índice',async url=>{const h=setup();expect(await dispatchFetch(h,url,{mode:'navigate'})).toBe('cached');expect(h.store.match).toHaveBeenCalledWith('https://rewind.test/editor/index.html');});
 it.each(['https://rewind.test/editor/assets/main.js','https://rewind.test/editor/demo/coast.jpg','https://rewind.test/editor/index.html'])('sirve recurso permitido %s desde caché',async url=>{const h=setup();expect(await dispatchFetch(h,url)).toBe('cached');expect(h.store.match).toHaveBeenCalledWith(url);});
 it('usa la red si un archivo permitido fue expulsado de la caché',async()=>{const h=setup();h.store.match.mockResolvedValueOnce(undefined);expect(await dispatchFetch(h,'https://rewind.test/editor/assets/main.js')).toBe('network');expect(h.fetch).toHaveBeenCalledOnce();});
 it.each([
  ['https://rewind.test/editor/media-usuario.webm',{}],['https://rewind.test/editor/assets/main.js?usuario=1',{}],
  ['https://other.test/editor/assets/main.js',{}],['https://other.test/editor/',{mode:'navigate'}],['https://rewind.test/editor/otro',{mode:'navigate'}],
  ['https://rewind.test/editor/assets/main.js',{method:'POST'}],['https://rewind.test/editor/assets/main.js',{method:'PUT'}],
  ['https://rewind.test/editor/assets/main.js',{range:true}],['https://rewind.test/editor2/',{mode:'navigate'}],
  ['https://rewind.test/editor/sw.js',{}],['https://rewind.test/editor/',{}],
 ])('no intercepta petición ajena o insegura %s %#',(url,options)=>{const h=setup();expect(dispatchFetch(h,url,options)).toBeUndefined();expect(h.caches.open).not.toHaveBeenCalled();});
 it('sirve una instalación en la raíz',async()=>{const h=setup('http://localhost:4173/');expect(await dispatchFetch(h,'http://localhost:4173/',{mode:'navigate'})).toBe('cached');expect(h.store.match).toHaveBeenCalledWith('http://localhost:4173/index.html');});
 it('no intercepta recursos conocidos desde otro ámbito',()=>{const h=setup();expect(dispatchFetch(h,'https://rewind.test/assets/main.js')).toBeUndefined();});
});
