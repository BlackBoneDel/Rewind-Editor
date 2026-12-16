import { describe, expect, it } from 'vitest';
import { rulerMarks } from './ruler';

describe('regla de línea de tiempo acotada',()=>{
  it('mantiene marcas cada cinco segundos en proyectos cortos',()=>expect(rulerMarks(1400,70)).toEqual([0,5,10,15,20]));
  it('aumenta el intervalo y limita la cantidad de marcas en secuencias largas',()=>{
    const marks=rulerMarks(86400*140,140);expect(marks.length).toBeLessThanOrEqual(600);expect(marks[0]).toBe(0);
    expect(marks[1]).toBe(145);expect(marks.at(-1)).toBeGreaterThanOrEqual(86400);expect(marks.at(-1)).toBeLessThanOrEqual(86400+marks[1]);
    expect(marks.every((m,i)=>i===0 || m>marks[i-1])).toBe(true);
  });
  it.each([[Infinity,70],[NaN,70],[-1,70],[100,0],[100,-1],[100,Infinity],[Number.MAX_VALUE,Number.MIN_VALUE]])('rechaza parámetros imposibles (%s, %s)',(width,zoom)=>expect(rulerMarks(width,zoom)).toEqual([]));
  it('admite ancho cero',()=>expect(rulerMarks(0,70)).toEqual([0]));
});
