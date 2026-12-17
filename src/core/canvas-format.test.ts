import {describe,it,expect} from 'vitest';
import {canvasFormatOf,setCanvasFormat} from './canvas-format';
import {demoProject,projectValid} from './project';
describe('formatos de lienzo',()=>{
 it('permite horizontal, vertical, cuadrado y cine sin alterar clips',()=>{const p=demoProject();for(const id of ['horizontal','vertical','square','cinema']){const next=setCanvasFormat(p,id);expect(projectValid(next)).toBe(true);expect(canvasFormatOf(next)).toBe(id);expect(next.clips).toBe(p.clips);expect(next.assets).toBe(p.assets);}});
 it('ignora opciones inválidas y valores personalizados sin sobrescribirlos',()=>{const p={...demoProject(),width:1024,height:768};expect(canvasFormatOf(p)).toBe('custom');expect(setCanvasFormat(p,'custom')).toBe(p);expect(setCanvasFormat(p,'falso')).toBe(p);});
});

describe('ancho del cuadro de texto',()=>{
 it('admite valores válidos y rechaza datos incompatibles',()=>{const p=demoProject(),clip=p.clips.find(c=>c.kind==='text')!;for(const width of [10,50,100])expect(projectValid({...p,clips:p.clips.map(c=>c===clip?{...c,textWidth:width}:c)})).toBe(true);for(const width of [0,101,NaN])expect(projectValid({...p,clips:p.clips.map(c=>c===clip?{...c,textWidth:width}:c)})).toBe(false);});
});
