// Serializada a la página: no debe depender de variables externas.
export async function probeInPage({variant,timeoutMs}) {
 if(typeof VideoEncoder==='undefined')return 'sin VideoEncoder';
 const probe=async (name,query)=>{
  let timer;
  try{return await Promise.race([query().then(result=>result.supported===true),new Promise(resolve=>{timer=setTimeout(()=>resolve(`${name} sin respuesta en ${timeoutMs} ms`),timeoutMs);})]);}
  finally{if(timer!==undefined)clearTimeout(timer);}
 };
 if(variant==='opus-then-vp9' && typeof AudioEncoder!=='undefined'){
  const audio=await probe('Opus',()=>AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000}));
  if(typeof audio==='string')return audio;
 }
 const codec=variant==='vp8'?'vp8':'vp09.00.10.08';
 return probe(variant,()=>VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000}));
}
