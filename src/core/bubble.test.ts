import {describe,expect,it} from 'vitest';
import {demoProject,duplicateClip,projectValid,splitClip} from './project';

describe('fondo de burbuja',()=>{
 it('es opcional en proyectos antiguos',()=>expect(projectValid(demoProject())).toBe(true));
 it.each(['#000000','#ffffff','#12aBcD'])('acepta el color %s',color=>{const p=demoProject();p.clips[1].bubbleColor=color;expect(projectValid(p)).toBe(true);});
 it.each(['red','#123','#abcd1234','#fffzzz','',null,12])('rechaza color no válido %s',color=>{const p=demoProject();(p.clips[1] as unknown as {bubbleColor:unknown}).bubbleColor=color;expect(projectValid(p)).toBe(false);});
 it.each([10,30.5,70,100])('acepta ancho %s',width=>{const p=demoProject();p.clips[1].bubbleWidth=width;expect(projectValid(p)).toBe(true);});
 it.each([0,9.99,101,NaN,Infinity,-1])('rechaza ancho %s',width=>{const p=demoProject();p.clips[1].bubbleWidth=width;expect(projectValid(p)).toBe(false);});
 it('solo admite burbujas en clips de texto',()=>{const p=demoProject();p.clips[0].bubbleColor='#000000';expect(projectValid(p)).toBe(false);delete p.clips[0].bubbleColor;p.clips[0].bubbleWidth=50;expect(projectValid(p)).toBe(false);});
 it('conserva estilo al dividir o duplicar',()=>{const p=demoProject();p.clips[1].bubbleColor='#336699';p.clips[1].bubbleWidth=40;const parts=splitClip(p,'demo-title',2).clips.filter(c=>c.kind==='text');expect(parts).toHaveLength(2);expect(parts.every(c=>c.bubbleColor==='#336699'&&c.bubbleWidth===40)).toBe(true);const duplicated=duplicateClip(p,'demo-title').clips.at(-1)!;expect(duplicated).toMatchObject({bubbleColor:'#336699',bubbleWidth:40});});
});
