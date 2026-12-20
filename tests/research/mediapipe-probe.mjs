// Prueba experimental aislada: no forma parte del editor ni demuestra calidad de la máscara.
// REWIND_MEDIAPIPE_DIR debe apuntar al paquete npm desempaquetado.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const root=process.env.REWIND_MEDIAPIPE_DIR;
if(!root)throw new Error('Indica REWIND_MEDIAPIPE_DIR con el paquete desempaquetado.');
const html='<!doctype html><script src="/selfie_segmentation.js"></script><canvas width="256" height="256"></canvas>';
const workerSource=`importScripts('/selfie_segmentation.js');
self.onmessage=async event=>{let model;try{const bitmap=event.data,canvas=new OffscreenCanvas(bitmap.width,bitmap.height);canvas.getContext('2d').drawImage(bitmap,0,0);bitmap.close();model=new SelfieSegmentation({locateFile:path=>'/'+path});model.setOptions({modelSelection:0});let mask;model.onResults(result=>{const source=result.segmentationMask,out=new OffscreenCanvas(source.width,source.height),ctx=out.getContext('2d');ctx.drawImage(source,0,0);mask={width:source.width,height:source.height,samples:[[.46,.22],[.65,.15]].map(([x,y])=>Array.from(ctx.getImageData(Math.floor(source.width*x),Math.floor(source.height*y),1,1).data))};});await model.initialize();await model.send({image:canvas});await model.close();self.postMessage({mask});}catch(error){if(model)await model.close().catch(()=>{});self.postMessage({error:String(error)});}};`;
const image=process.env.REWIND_MEDIAPIPE_IMAGE?await readFile(process.env.REWIND_MEDIAPIPE_IMAGE):null;
const requests=[];
const files=new Set(['selfie_segmentation.js','selfie_segmentation.tflite','selfie_segmentation_landscape.tflite','selfie_segmentation.binarypb','selfie_segmentation_solution_simd_wasm_bin.js','selfie_segmentation_solution_simd_wasm_bin.wasm','selfie_segmentation_solution_wasm_bin.js','selfie_segmentation_solution_wasm_bin.wasm']);
const server=createServer(async(req,res)=>{
 requests.push(req.url);
 if(req.url==='/'){res.writeHead(200,{'content-type':'text/html'}).end(html);return;}
 if(req.url==='/probe-worker.js'){res.writeHead(200,{'content-type':'text/javascript'}).end(workerSource);return;}
 if(req.url==='/input.png'&&image){res.writeHead(200,{'content-type':'image/png'}).end(image);return;}
 const name=req.url?.slice(1);
 if(!name||!files.has(name)){res.writeHead(404).end();return;}
 try{const data=await readFile(join(root,name));res.writeHead(200,{'content-type':name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':'application/octet-stream'}).end(data);}
 catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`,external=[];
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext();
 await context.route('**/*',route=>{if(route.request().url().startsWith(origin+'/'))return route.continue();external.push(route.request().url());return route.abort();});
 const page=await context.newPage();
 await page.goto(origin+'/');
 const result=await Promise.race([
  page.evaluate(async ({hasImage,useWorker})=>{
   const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
   if(hasImage){const input=new Image();input.src='/input.png';await input.decode();canvas.width=input.width;canvas.height=input.height;ctx.drawImage(input,0,0);}
   else{ctx.fillStyle='blue';ctx.fillRect(0,0,256,256);ctx.fillStyle='pink';ctx.fillRect(80,40,96,175);}
   if(useWorker){const worker=new Worker('/probe-worker.js');try{const bitmap=await createImageBitmap(canvas);return await new Promise((resolve,reject)=>{worker.onerror=event=>reject(new Error(event.message));worker.onmessage=event=>event.data.error?reject(new Error(event.data.error)):resolve(event.data.mask??null);worker.postMessage(bitmap,[bitmap]);});}finally{worker.terminate();}}
   const model=new SelfieSegmentation({locateFile:path=>'/'+path});model.setOptions({modelSelection:0});let mask;
   model.onResults(result=>{const source=result.segmentationMask,c=document.createElement('canvas');c.width=source.width;c.height=source.height;const draw=c.getContext('2d');draw.drawImage(source,0,0);mask={width:source.width,height:source.height,samples:[[.46,.22],[.65,.15]].map(([x,y])=>Array.from(draw.getImageData(Math.floor(source.width*x),Math.floor(source.height*y),1,1).data))};});
   try{await model.initialize();await model.send({image:canvas});return mask??null;}finally{await model.close();}
  },{hasImage:!!image,useWorker:process.env.REWIND_MEDIAPIPE_WORKER==='1'}),
  new Promise((_,reject)=>setTimeout(()=>reject(new Error('La prueba excedió 30 segundos.')),30000).unref()),
 ]);
 if(external.length||!result?.width||!result?.height||(!image&&(result.width!==256||result.height!==256)))throw new Error(`Resultado inesperado: ${JSON.stringify({result,external})}`);
 console.log(JSON.stringify({result,requests,external},null,2));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
