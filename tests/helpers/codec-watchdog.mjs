import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Solo encapsula la consulta, no oculta fallos al iniciar el navegador o la página.
export async function captureProbe(operation){
 try{return await operation();}catch(error){const message=error instanceof Error?error.message:String(error);return `consulta falló: ${message.replace(/https?:\/\/\S+/g,'[URL omitida]').slice(0,500)}`;}
}

// Un event loop bloqueado dentro de WebKit no puede ejecutar su temporizador.
// El proceso separado también limita el cierre del navegador y se termina junto
// a sus descendientes si no finaliza. Un timeout nunca equivale a soporte.
export function isolatedCodecProbe(variant,url,timeoutMs=25000){
 return new Promise((resolve,reject)=>{
  const detached=process.platform!=='win32';
  const child=fork(fileURLToPath(new URL('./codec-probe-child.mjs',import.meta.url)),[variant,url],{detached,stdio:['ignore','ignore','pipe','ipc']});
  let result,settled=false,timedOut=false,stderr='';
  child.stderr?.on('data',chunk=>{stderr=(stderr+String(chunk)).slice(-4000);});
  const stop=()=>{try{if(detached&&child.pid)process.kill(-child.pid,'SIGKILL');else child.kill('SIGKILL');}catch(error){if(error?.code!=='ESRCH')throw error;}};
  const timer=setTimeout(()=>{timedOut=true;try{stop();}catch(error){finish(error);}},timeoutMs);
  const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(value);};
  child.on('message',message=>{if(message && Object.hasOwn(message,'result'))result=message.result;});
  child.on('error',error=>finish(error));
  child.on('exit',(code,signal)=>{
   if(timedOut)return finish(null,`proceso sin respuesta en ${timeoutMs} ms`);
   if(code!==0){const detail=stderr.replace(/https?:\/\/\S+/g,'[URL omitida]').slice(-1000).trim();return finish(new Error(`El proceso de diagnóstico terminó con ${code??signal}${detail?`: ${detail}`:''}`));}
   if(typeof result!=='boolean'&&typeof result!=='string')return finish(new Error('El proceso de diagnóstico no devolvió resultado.'));
   finish(null,result);
  });
 });
}
