import {describe,expect,it} from 'vitest';
import {inspectConcatDocument,inspectConcatFile,MAX_CONCAT_INSPECTION_BYTES} from './concat-inspect';

describe('inspección superficial de JSON de Concat',()=>{
 it('cuenta tablas y distingue tasas fraccionarias e ilegibles sin convertir',()=>{
  const input={'concat-project':1,media:{m1:{path:'/privado/a.mp4'}},sequences:{s1:{frame:{rate:{num:30000,den:1001}}},s2:{frame:{rate:{num:30,den:1}}},s3:{frame:{rate:{num:1,den:0}}},s4:{}},lanes:{l1:{}},items:{i1:{},i2:{}},needs:['futuro'],extra:{}};
  expect(inspectConcatDocument(input)).toEqual({kind:'document',media:1,sequences:4,lanes:1,items:2,fractionalRates:1,unreadableRates:1,hasNeeds:true,unknownTopFields:1});expect(input.media.m1.path).toBe('/privado/a.mp4');
 });
 it('cuenta tablas ausentes como cero sin afirmar validez completa',()=>expect(inspectConcatDocument({'concat-project':1})).toEqual({kind:'document',media:0,sequences:0,lanes:0,items:0,fractionalRates:0,unreadableRates:0,hasNeeds:false,unknownTopFields:0}));
 it('informa de ajustes iniciales con tasa racional sin redondear',()=>expect(inspectConcatDocument({concat:'0.2',name:'Ejemplo',video:{width:1920,height:1080,rateNum:30000,rateDen:1001}})).toEqual({kind:'settings',width:1920,height:1080,rateNum:30000,rateDen:1001}));
 it('reconoce el nombre histórico solo como marcador de ajustes',()=>expect(inspectConcatDocument({wolfcut:'0.1',video:{width:10,height:20,rateNum:25,rateDen:1}}).kind).toBe('settings'));
 it.each([null,[],4,'texto',{}, {'concat-project':2},{'concat-project':'1'},{'concat-project':1,media:[]},{'concat-project':1,items:null},{concat:'1',video:{width:0,height:1,rateNum:1,rateDen:1}},{concat:'1',video:{width:1,height:1,rateNum:1,rateDen:0}}])('rechaza entrada no reconocida o estructura inesperada: %j',input=>expect(()=>inspectConcatDocument(input)).toThrow());
 it('rechaza tablas excesivas',()=>{const items=Object.fromEntries(Array.from({length:20001},(_,i)=>[`c${i}`,{}]));expect(()=>inspectConcatDocument({'concat-project':1,items})).toThrow('20.000');});
 it('no sigue campos de prototipo ni rutas',()=>{const input=JSON.parse('{"concat-project":1,"media":{"__proto__":{"path":"https://ejemplo.invalid/archivo"}}}');expect(inspectConcatDocument(input)).toMatchObject({kind:'document',media:1});expect({}).not.toHaveProperty('path');});
 it('limita bytes, rechaza UTF-8 y JSON inválidos y lee archivos válidos',async()=>{
  await expect(inspectConcatFile(new Blob([]))).rejects.toThrow('2 MiB');await expect(inspectConcatFile(new Blob([new Uint8Array(MAX_CONCAT_INSPECTION_BYTES+1)]))).rejects.toThrow('2 MiB');await expect(inspectConcatFile(new Blob([new Uint8Array([255])]))).rejects.toThrow('UTF-8');await expect(inspectConcatFile(new Blob(['{']))).rejects.toThrow('JSON válido');await expect(inspectConcatFile(new Blob(['{"concat-project":1}']))).resolves.toMatchObject({kind:'document'});
 });
});
