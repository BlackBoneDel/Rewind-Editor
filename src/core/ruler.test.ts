import { describe, expect, it } from 'vitest';
import { formatRulerMark, rulerMarks, sliderToTimelineZoom, timelineZoomToSlider } from './ruler';

describe('regla de línea de tiempo acotada',()=>{
  it('muestra segundos en una escala normal',()=>expect(rulerMarks(1400,70)).toEqual(Array.from({length:21},(_,i)=>i)));
  it('aumenta el intervalo y limita la cantidad de marcas en secuencias largas',()=>{
    const marks=rulerMarks(86400*140,140);expect(marks.length).toBeLessThanOrEqual(600);expect(marks[0]).toBe(0);
    expect(marks.at(-1)).toBeGreaterThanOrEqual(86400);expect(marks.at(-1)).toBeLessThanOrEqual(86400+marks[1]);
    expect(marks.every((m,i)=>i===0 || m>marks[i-1])).toBe(true);
  });
  it.each([[Infinity,70],[NaN,70],[-1,70],[100,0],[100,-1],[100,Infinity],[Number.MAX_VALUE,Number.MIN_VALUE]])('rechaza parámetros imposibles (%s, %s)',(width,zoom)=>expect(rulerMarks(width,zoom)).toEqual([]));
  it('admite ancho cero',()=>expect(rulerMarks(0,70)).toEqual([0]));
  it('produce marcas subsegundo en ampliación alta',()=>{const m=rulerMarks(920,300);expect(m[1]).toBeLessThan(1);expect(formatRulerMark(m[1],m[1])).toContain('.');});
  it.each([[0,'00:00'],[1,'00:01'],[61,'01:01'],[3600,'01:00:00'],[3661,'01:01:01']])('formatea %s segundos como %s',(time,label)=>expect(formatRulerMark(time,1)).toBe(label));
  it('muestra milisegundos cuando el intervalo es inferior a un segundo',()=>expect(formatRulerMark(61.25,.25)).toBe('01:01.250'));
  it('muestra horas para todos los marcadores de una secuencia larga',()=>expect(formatRulerMark(5,10,true)).toBe('00:00:05'));
  it.each([0,10,25,50,75,100])('conserva la posición logarítmica %s',n=>expect(timelineZoomToSlider(sliderToTimelineZoom(n))).toBeCloseTo(n,8));
  it('limita valores extremos del control',()=>{expect(sliderToTimelineZoom(-100)).toBeCloseTo(.05);expect(sliderToTimelineZoom(200)).toBeCloseTo(300);});
  it('rechaza zoom no finito al convertir controles',()=>{expect(sliderToTimelineZoom(NaN)).toBe(.05);expect(timelineZoomToSlider(Infinity)).toBe(0);expect(timelineZoomToSlider(0)).toBe(0);});
});
