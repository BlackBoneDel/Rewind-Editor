// Mide destellos y tonos periódicos tras exportar; es una prueba sintética, no certificación profesional.
import {chromium} from '@playwright/test';
import {ALL_FORMATS,BlobSource,Input} from 'mediabunny';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';

const seconds=Number(process.env.REWIND_SYNC_SECONDS??30),timeout=Number(process.env.REWIND_SYNC_TIMEOUT_MS??600000),fps=30,rate=48000;
if(!Number.isInteger(seconds)||seconds<3||seconds>120||seconds%3)throw Error('REWIND_SYNC_SECONDS debe ser múltiplo de 3 entre 3 y 120.');
if(!Number.isSafeInteger(timeout)||timeout<1000||timeout>1800000)throw Error('REWIND_SYNC_TIMEOUT_MS debe estar entre 1000 y 1800000.');
const ffmpeg=process.env.REWIND_FFMPEG??'ffmpeg';
const decode=(path,args)=>{const result=spawnSync(ffmpeg,['-v','error','-i',path,...args,'pipe:1'],{maxBuffer:64*1024*1024});if(result.status!==0||!result.stdout?.length)throw Error(`FFmpeg falló: ${result.error?.message??result.stderr?.toString()??result.status}`);return result.stdout;};
const launch=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{};
const browser=await chromium.launch(launch),context=await browser.newContext({acceptDownloads:true});let progressTimer;
try{
 const page=await context.newPage();page.setDefaultTimeout(30000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
 await page.goto(process.env.REWIND_URL??'http://127.0.0.1:5174/?project=legacy');await page.locator('.saved').getByText('Guardado localmente').waitFor();
 await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/sync-flash.webm'));await page.getByRole('button',{name:'Añadir sync-flash.webm',exact:true}).waitFor();
 const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);const project=JSON.parse(await readFile(await json.path(),'utf8')),asset=project.assets.find(a=>a.name==='sync-flash.webm');if(!asset)throw Error('No se importó el medio sintético.');
 project.fps=fps;project.assets=[asset];project.clips=[];for(let i=0;i<seconds/3;i++)project.clips.push({id:`sync-${i}`,assetId:asset.id,kind:'video',trackId:'video-1',start:i*3,duration:3,offset:0,name:'Destello y tono',x:0,y:0,scale:1,rotation:0,opacity:1,volume:1});
 await page.locator('input[accept^=".json"]').setInputFiles({name:'sync-largo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});await page.getByRole('status').getByText('Proyecto abierto',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Exportar',exact:true}).click();const started=performance.now();if(process.env.REWIND_SYNC_REPORT==='1')progressTimer=setInterval(()=>{void page.locator('.modal p').filter({hasText:'Procesando video'}).allTextContents().then(state=>console.log('Estado:',JSON.stringify({seconds:Math.round((performance.now()-started)/1000),state}))).catch(()=>{});},30000);const [download]=await Promise.all([page.waitForEvent('download',{timeout}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const file=await download.path();if(!file)throw Error('La exportación no produjo un archivo.');
 const bytes=await readFile(file),input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});let duration,frames;try{const video=await input.getPrimaryVideoTrack();if(!video||!await input.getPrimaryAudioTrack())throw Error('Falta vídeo o audio en la salida.');duration=await input.computeDuration();frames=(await video.computePacketStats()).packetCount;}finally{input.dispose();}
 if(Math.abs(duration-seconds)>.05||frames!==seconds*fps)throw Error(`Duración o frames inesperados: ${duration}, ${frames}.`);
 if(progressTimer){clearInterval(progressTimer);progressTimer=undefined;}const audio=decode(file,['-map','0:a:0','-ac','1','-ar',String(rate),'-f','f32le']),video=decode(file,['-map','0:v:0','-vf','scale=16:9,format=gray','-vsync','0','-f','rawvideo']);const frameSize=16*9,decodedFrames=video.length/frameSize,results=[];if(decodedFrames!==seconds*fps)throw Error(`Se decodificaron ${decodedFrames} fotogramas, no ${seconds*fps}.`);
 for(let expected=1;expected<seconds;expected+=3){let bright=null,audible=null;for(let frame=Math.max(0,Math.floor((expected-.2)*fps));frame<Math.min(video.length/frameSize,Math.ceil((expected+.3)*fps));frame++){let sum=0;for(let i=0;i<frameSize;i++)sum+=video[frame*frameSize+i];if(sum/frameSize>180){bright=frame/fps;break;}}
  const block=Math.round(rate*.005),start=Math.max(0,Math.floor((expected-.2)*rate/block)*block),end=Math.min(audio.length/4,Math.ceil((expected+.3)*rate));for(let pos=start;pos+block<=end;pos+=block){let sum=0;for(let i=pos;i<pos+block;i++){const sample=audio.readFloatLE(i*4);sum+=sample*sample;}if(Math.sqrt(sum/block)>.15){audible=pos/rate;break;}}
  if(bright===null||audible===null||Math.abs(bright-expected)>.05||Math.abs(audible-expected)>.05||Math.abs(bright-audible)>.05)throw Error(`Desfase en ${expected}s: vídeo ${bright}, audio ${audible}.`);results.push({expected,video:bright,audio:audible,deltaMs:Math.round((bright-audible)*1000)});
 }
 console.log(JSON.stringify({duration,videoPackets:frames,decodedFrames,clipCount:seconds/3,results,elapsedSeconds:Math.round((performance.now()-started)/1000)},null,2));
}finally{if(progressTimer)clearInterval(progressTimer);await context.close();await browser.close();}
