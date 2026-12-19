import {describe,expect,it} from 'vitest';
import {demoProject,makeClip,projectValid,type Asset} from './project';
import {quantizeSilences,removeSilences,suggestSilences,type SilenceWindow} from './silence';
const windows=(values:number[]):SilenceWindow[]=>values.map((rms,i)=>({start:i*.1,end:(i+1)*.1,rms}));
const opts={thresholdDb:-30,minimumSeconds:.3,paddingSeconds:.05};
function sample(){const p=demoProject(),a:Asset={id:'sound',name:'voz.wav',kind:'audio',duration:4,mime:'audio/wav',size:10};p.assets.push(a);p.clips.push({...makeClip(a,'audio-1',1),id:'voice',duration:3,offset:.5,keyframes:{volume:[{at:.5,value:1},{at:3.5,value:.2}]}});return p;}
describe('detección conservadora de silencio',()=>{
 it('propone pausas largas con margen, no pequeñas ni voz',()=>{const r=suggestSilences(windows([.1,0,0,0,0,.1,0,0,.1]),opts);expect(r).toHaveLength(1);expect(r[0].start).toBeCloseTo(.15);expect(r[0].end).toBeCloseTo(.45);});
 it('admite inicio y final silenciosos sin inventar huecos',()=>{const r=suggestSilences(windows([0,0,0,0,.2,0,0,0]),{...opts,paddingSeconds:0});expect(r).toEqual([{start:0,end:.4},{start:.5,end:.8}]);});
 it('rechaza ventanas discontinuas, malformadas y parámetros inválidos',()=>{expect(()=>suggestSilences([{start:0,end:.1,rms:0},{start:.2,end:.3,rms:0}],opts)).toThrow('discontinuas');expect(()=>suggestSilences(windows([NaN]),opts)).toThrow();expect(()=>suggestSilences([], {...opts,thresholdDb:0})).toThrow();});
 it('ignora silencios más cortos que los márgenes',()=>expect(suggestSilences(windows([0,0,0]),{...opts,paddingSeconds:.2})).toEqual([]));
 it('ajusta hacia dentro a fotogramas, nunca hacia fuera',()=>{const [r]=quantizeSilences([{start:1.11,end:1.39}],{start:1,duration:1},10);expect(r).toEqual({start:1.2,end:1.3});});
 it('rechaza rangos solapados o fuera del clip',()=>{expect(()=>quantizeSilences([{start:1,end:2},{start:1.5,end:3}],{start:1,duration:3},30)).toThrow();expect(()=>quantizeSilences([{start:.9,end:2}],{start:1,duration:3},30)).toThrow();});
});
describe('quitar pausas sin desplazar otras pistas',()=>{
 it('conserva posiciones, offsets y automatización, y crea un hueco',()=>{const p=sample(),next=removeSilences(p,'voice',[{start:2,end:3}],()=> 'new');const parts=next.clips.filter(c=>c.kind==='audio');expect(parts).toHaveLength(2);expect(parts.map(c=>[c.id,c.start,c.duration,c.offset])).toEqual([['voice',1,1,.5],['new',3,1,2.5]]);expect(parts[1].keyframes).toEqual(p.clips.at(-1)!.keyframes);expect(next.clips[0]).toBe(p.clips[0]);expect(projectValid(next)).toBe(true);});
 it('no altera pista bloqueada ni clips de vídeo',()=>{const p=sample();p.tracks.find(t=>t.id==='audio-1')!.locked=true;expect(removeSilences(p,'voice',[{start:2,end:3}],()=> 'new')).toBe(p);expect(removeSilences(p,'demo-clip',[{start:2,end:3}],()=> 'new')).toBe(p);});
 it('protege frente a rangos completos e IDs duplicados',()=>{const p=sample();expect(()=>removeSilences(p,'voice',[{start:1,end:4}],()=> 'new')).toThrow('todo el clip');expect(()=>removeSilences(p,'voice',[{start:2,end:3}],()=> 'demo-clip')).toThrow('identificador');expect(p.clips).toHaveLength(3);});
 it('omite pausas menores a un fotograma',()=>{const p=sample();expect(removeSilences(p,'voice',[{start:2.001,end:2.002}],()=> 'new')).toBe(p);});
});
