import { describe, expect, it } from 'vitest';
import { adjustmentsOf, adjustmentsValid, COLOR_PRESETS, DEFAULT_ADJUSTMENTS, filterString, hasAdjustments, setAdjustments } from './effects';
import { demoProject, projectValid, splitClip } from './project';

describe('ajustes de color', () => {
  it('usa valores neutros en proyectos anteriores', () => {
    const c=demoProject().clips[0]; expect(adjustmentsOf(c)).toEqual(DEFAULT_ADJUSTMENTS);expect(hasAdjustments(c)).toBe(false);
  });
  it('aplica un parche inmutable solo al clip seleccionado', () => {
    const p=demoProject(), n=setAdjustments(p,'demo-clip',{contrast:1.2});
    expect(n).not.toBe(p);expect(p.clips[0].adjustments).toBeUndefined();expect(n.clips[0].adjustments?.contrast).toBe(1.2);expect(n.clips[1]).toBe(p.clips[1]);
  });
  it('valida todos los estilos incluidos', () => {for(const p of COLOR_PRESETS)expect(adjustmentsValid(p.values)).toBe(true);});
  it('rechaza valores fuera de rango y no finitos', () => {
    for(const brightness of [-1,3,NaN,Infinity]){const p=demoProject();expect(setAdjustments(p,'demo-clip',{brightness})).toBe(p);}
  });
  it('rechaza propiedades ausentes o adicionales', () => {
    expect(adjustmentsValid({brightness:1})).toBe(false);expect(adjustmentsValid({...DEFAULT_ADJUSTMENTS,other:1})).toBe(false);
  });
  it('rechaza efectos en pistas bloqueadas o clips no visuales', () => {
    const p=demoProject();p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(setAdjustments(p,'demo-clip',{sepia:1})).toBe(p);expect(setAdjustments(p,p.clips[1].id,{sepia:1})).toBe(p);expect(setAdjustments(p,'absent',{sepia:1})).toBe(p);
  });
  it('genera filtros en el mismo orden y escala el desenfoque', () => {
    expect(filterString({...DEFAULT_ADJUSTMENTS,blur:10,grayscale:1},.5)).toBe('brightness(1) contrast(1) saturate(1) grayscale(1) sepia(0) blur(5px)');
  });
  it('conserva ajustes al dividir y validar un proyecto', () => {
    const p=setAdjustments(demoProject(),'demo-clip',{sepia:.5});const n=splitClip(p,'demo-clip',4);expect(projectValid(n)).toBe(true);expect(n.clips.filter(c=>c.kind==='image').map(c=>c.adjustments?.sepia)).toEqual([.5,.5]);
  });
  it('rechaza ajustes malformados al importar', () => {
    const p=demoProject();p.clips[0].adjustments={...DEFAULT_ADJUSTMENTS,blur:31};expect(projectValid(p)).toBe(false);
  });
  it('restablece todos los valores', () => {
    let p=setAdjustments(demoProject(),'demo-clip',{sepia:.5,blur:4});p=setAdjustments(p,'demo-clip',{...DEFAULT_ADJUSTMENTS});expect(hasAdjustments(p.clips[0])).toBe(false);
  });
});

describe('validación de ajustes externos',()=>{
  it('rechaza nulos, primitivas y matrices',()=>{
    for(const value of [null,undefined,'texto',3,[],false])expect(adjustmentsValid(value)).toBe(false);
  });
});

it('no acepta matrices aunque lleven propiedades de ajustes',()=>{
  expect(adjustmentsValid(Object.assign([],{...DEFAULT_ADJUSTMENTS}))).toBe(false);
});
