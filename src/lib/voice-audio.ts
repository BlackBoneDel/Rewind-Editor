/** Entrada deliberadamente limitada: WAV PCM mono 16 bits/16 kHz, sin decodificación nativa ilimitada. */
export const MAX_VOICE_SECONDS=15;
export const MAX_VOICE_FILE_BYTES=512_000;
export function readVoiceWav(bytes:ArrayBuffer):Float32Array {
 const invalid=()=>new Error('Usa WAV PCM de 16 bits, mono y 16 kHz, de hasta 15 segundos.');
 if(bytes.byteLength<44||bytes.byteLength>MAX_VOICE_FILE_BYTES)throw invalid();
 const view=new DataView(bytes),tag=(p:number)=>String.fromCharCode(view.getUint8(p),view.getUint8(p+1),view.getUint8(p+2),view.getUint8(p+3));
 if(tag(0)!=='RIFF'||tag(8)!=='WAVE'||view.getUint32(4,true)+8!==bytes.byteLength)throw invalid();
 let pos=12,format=false,dataOffset=-1,dataSize=0;
 while(pos+8<=bytes.byteLength){
  const id=tag(pos),size=view.getUint32(pos+4,true),start=pos+8,end=start+size,next=end+(size%2);
  if(end>bytes.byteLength||next>bytes.byteLength)throw invalid();
  if(id==='fmt '){
   if(format||size<16||view.getUint16(start,true)!==1||view.getUint16(start+2,true)!==1||view.getUint32(start+4,true)!==16000||view.getUint32(start+8,true)!==32000||view.getUint16(start+12,true)!==2||view.getUint16(start+14,true)!==16)throw invalid();
   format=true;
  }else if(id==='data'){
   if(dataOffset!==-1)throw invalid();dataOffset=start;dataSize=size;
  }
  pos=next;
 }
 if(pos!==bytes.byteLength||!format||dataOffset<0||dataSize%2||dataSize<3200||dataSize>MAX_VOICE_SECONDS*32000)throw invalid();
 const samples=new Float32Array(dataSize/2);for(let i=0;i<samples.length;i++)samples[i]=view.getInt16(dataOffset+i*2,true)/32768;
 return samples;
}
