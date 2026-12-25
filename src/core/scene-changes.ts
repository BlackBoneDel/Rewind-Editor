/** Detección heurística; compara muestras, no reconoce objetos ni comprende la escena. */
export const SCENE_WIDTH=64,SCENE_HEIGHT=36,SCENE_INTERVAL=.5,SCENE_THRESHOLD=.22,MAX_SCENE_SECONDS=60,MAX_SCENE_RESULTS=60,MAX_SCENE_SOURCE=20*1024*1024;
export interface SceneCandidate {time:number;score:number}
export function sceneDifference(a:Uint8ClampedArray,b:Uint8ClampedArray):number{
 if(a.length!==SCENE_WIDTH*SCENE_HEIGHT*4||b.length!==a.length)throw new Error('Los fotogramas de análisis no son válidos.');
 let difference=0;for(let i=0;i<a.length;i+=4)difference+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
 return difference/(SCENE_WIDTH*SCENE_HEIGHT*3*255);
}
/** Agrupa cambios adyacentes y conserva el de mayor diferencia. Tiempos relativos al clip. */
export class SceneChangeCollector{
 private previous:Uint8ClampedArray|undefined;
 private previousTime=-1;
 private found:SceneCandidate[]=[];
 add(time:number,pixels:Uint8ClampedArray):void{
  if(!Number.isFinite(time)||time<0||time>MAX_SCENE_SECONDS||time<=this.previousTime||pixels.length!==SCENE_WIDTH*SCENE_HEIGHT*4)throw new Error('Fotograma de análisis inválido.');
  if(this.previous){const score=sceneDifference(this.previous,pixels);if(score>=SCENE_THRESHOLD){const last=this.found[this.found.length-1];if(last&&time-last.time<1){if(score>last.score)this.found[this.found.length-1]={time,score};}else if(this.found.length<MAX_SCENE_RESULTS)this.found.push({time,score});}}
  this.previous=new Uint8ClampedArray(pixels);this.previousTime=time;
 }
 results():SceneCandidate[]{return this.found.map(value=>({...value}));}
}
