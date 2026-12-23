// Diagnóstico FFmpeg con PTS de los fotogramas y bloques PCM; no corrige el archivo.
import {spawnSync} from 'node:child_process';
const path=process.argv[2],points=process.argv.slice(3).map(Number),ffmpeg=process.env.REWIND_FFMPEG??'ffmpeg',fps=30,rate=48000;
if(!path||points.length===0||points.some(t=>!Number.isFinite(t)||t<.2))throw Error('Uso: node tests/research/inspect-sync-pts.mjs archivo.webm 1 4 ...');
function decode(args){const p=spawnSync(ffmpeg,['-v','info','-i',path,...args,'pipe:1'],{maxBuffer:64*1024*1024});if(p.status!==0||!p.stdout?.length)throw Error(`Falló FFmpeg: ${p.error?.message??p.stderr?.toString()}`);return {data:p.stdout,log:p.stderr.toString()};}
const video=decode(['-map','0:v:0','-vf','scale=16:9,format=gray,showinfo','-vsync','0','-f','rawvideo']);
const frames=[];for(const line of video.log.split('\n')){if(!line.includes('Parsed_showinfo_'))continue;const m=line.match(/\bn:\s*(\d+)\s+pts:\s*-?\d+\s+pts_time:\s*([\d.+-]+)/);if(m)frames.push({index:Number(m[1]),pts:Number(m[2])});}
if(video.data.length!==frames.length*144||frames.some((f,i)=>f.index!==i||!Number.isFinite(f.pts)))throw Error('El número o los PTS de los fotogramas no son válidos.');
const audio=decode(['-map','0:a:0','-af','aresample=48000,aformat=sample_fmts=flt:channel_layouts=mono,ashowinfo','-f','f32le']);
const blocks=[];let cursor=0;for(const line of audio.log.split('\n')){if(!line.includes('Parsed_ashowinfo_'))continue;const m=line.match(/\bn:(\d+)\s+pts:\s*-?\d+\s+pts_time:\s*([\d.+-]+).*\bnb_samples:(\d+)/);if(m){const size=Number(m[3]);blocks.push({index:Number(m[1]),pts:Number(m[2]),start:cursor,end:cursor+size});cursor+=size;}}
if(cursor*4!==audio.data.length||blocks.some((b,i)=>b.index!==i||!Number.isFinite(b.pts)))throw Error('El número o los PTS de los bloques de audio no son válidos.');
const result=points.map(expected=>{let videoEvent=null,audioEvent=null;for(const f of frames){if(f.pts<expected-.2||f.pts>expected+.3)continue;let sum=0;for(let i=0;i<144;i++)sum+=video.data[f.index*144+i];if(sum/144>180){videoEvent=f.pts;break;}}
 const window=240;for(const block of blocks){if(block.pts>expected+.3||block.pts+(block.end-block.start)/rate<expected-.2)continue;for(let pos=block.start;pos+window<=block.end;pos+=window){const time=block.pts+(pos-block.start)/rate;if(time<expected-.2||time>expected+.3)continue;let sum=0;for(let i=pos;i<pos+window;i++){const x=audio.data.readFloatLE(i*4);sum+=x*x;}if(Math.sqrt(sum/window)>.15){audioEvent=time;break;}}if(audioEvent!==null)break;}
 if(videoEvent===null||audioEvent===null)throw Error(`Falta destello o tono cerca de ${expected}s.`);return {expected,videoPts:videoEvent,audioPts:audioEvent,deltaMs:Math.round((videoEvent-audioEvent)*1000)};});
console.log(JSON.stringify({frames:frames.length,audioBlocks:blocks.length,results:result},null,2));
