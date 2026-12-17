import {describe,expect,it} from 'vitest';
import {clampHudPosition,parseHudPosition} from './hud-position';

describe('posición de controles del visor',()=>{
 it('limita los cuatro bordes sin cambiar posiciones válidas',()=>{
  const v={width:1000,height:800},s={width:300,height:60};
  expect(clampHudPosition({x:100,y:200},v,s)).toEqual({x:100,y:200});
  expect(clampHudPosition({x:-20,y:-2},v,s)).toEqual({x:0,y:0});
  expect(clampHudPosition({x:9999,y:9999},v,s)).toEqual({x:700,y:740});
 });
 it('tolera HUD más grande y coordenadas inválidas',()=>{
  expect(clampHudPosition({x:200,y:100},{width:100,height:20},{width:300,height:30})).toEqual({x:0,y:0});
  expect(clampHudPosition({x:NaN,y:Infinity},{width:100,height:100},{width:20,height:20})).toEqual({x:0,y:0});
 });
 it('solo lee posiciones numéricas y finitas',()=>{
  expect(parseHudPosition('{"x":23,"y":0}')).toEqual({x:23,y:0});
  for(const value of [null,'','no es JSON','null','[]','{}','{"x":"2","y":3}','{"x":1e400,"y":0}','{"x":0}'])expect(parseHudPosition(value)).toBeNull();
 });
});
