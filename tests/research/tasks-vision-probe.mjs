// Experimento aislado; no forma parte de la aplicación ni certifica calidad.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const root=process.env.REWIND_TASKS_DIR,model=process.env.REWIND_TASKS_MODEL,image=process.env.REWIND_TASKS_IMAGE;
if(!root||!model||!image)throw new Error('Indica REWIND_TASKS_DIR, REWIND_TASKS_MODEL y REWIND_TASKS_IMAGE.');
const worker=`import {FilesetResolver,ImageSegmenter} from '/vision_bundle.mjs';
self.onmessage=async ({data})=>{let segmenter;try{
 const canvas=new OffscreenCanvas(data.width,data.height);canvas.getContext('2d').drawImage(data,0,0);data.close();
 const vision=await FilesetResolver.forVisionTasks('/wasm',true);
 segmenter=await ImageSegmenter.createFromOptions(vision,{baseOptions:{modelAssetPath:'/model.tflite',delegate:'CPU'},runningMode:'IMAGE',outputConfidenceMasks:true});
 const result=segmenter.segment(canvas);try{const mask=result.confidenceMasks[0],a=mask.getAsFloat32Array(),w=mask.width,h=mask.height;self.postMessage({width:w,height:h,samples:[[.46,.22],[.65,.15]].map(([x,y])=>a[Math.floor(h*y)*w+Math.floor(w*x)])});}finally{result.close();}
 }catch(error){self.postMessage({error:String(error)});}finally{segmenter?.close();}};`;
const files=new Set(['vision_bundle.mjs','wasm/vision_wasm_internal.js','wasm/vision_wasm_internal.wasm','wasm/vision_wasm_module_internal.js','wasm/vision_wasm_module_internal.wasm']);
const requests=[],server=createServer(async(req,res)=>{requests.push(req.url);const path=req.url?.slice(1);try{
 if(!path)return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html>');
 if(path==='worker.mjs')return res.writeHead(200,{'content-type':'text/javascript'}).end(worker);
 if(path==='input.png')return res.writeHead(200,{'content-type':'image/png'}).end(await readFile(image));
 if(path==='model.tflite')return res.writeHead(200).end(await readFile(model));
 if(files.has(path))return res.writeHead(200,{'content-type':path.endsWith('.wasm')?'application/wasm':'text/javascript'}).end(await readFile(join(root,path)));
 res.writeHead(404).end();
}catch{res.writeHead(500).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`,external=[];
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext();await context.route('**/*',route=>{if(route.request().url().startsWith(origin+'/'))return route.continue();external.push(route.request().url());return route.abort();});const page=await context.newPage();await page.goto(origin+'/');
 const result=await Promise.race([
  page.evaluate(async()=>{const img=new Image();img.src='/input.png';await img.decode();const bitmap=await createImageBitmap(img),worker=new Worker('/worker.mjs',{type:'module'});try{return await new Promise((resolve,reject)=>{worker.onmessage=event=>event.data.error?reject(new Error(event.data.error)):resolve(event.data);worker.onerror=event=>reject(new Error(event.message));worker.postMessage(bitmap,[bitmap]);});}finally{worker.terminate();}}),
  new Promise((_,reject)=>setTimeout(()=>reject(new Error('La prueba excedió 30 segundos.')),30000).unref()),
 ]);
 if(external.length||!result?.width||!result?.height)throw new Error(`Resultado inesperado: ${JSON.stringify({result,external})}`);
 console.log(JSON.stringify({result,requests,external},null,2));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
