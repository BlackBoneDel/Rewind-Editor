import {describe,expect,it} from 'vitest';
import {allowedPersonAsset} from './person-network';
describe('red del worker de persona',()=>{
 const base='https://example.test/sub/worker.js',assets=new Set(['https://example.test/sub/model.tflite','https://example.test/sub/runtime.wasm']);
 it('admite únicamente GET de activos conocidos del mismo origen',()=>{expect(allowedPersonAsset('./model.tflite','GET',base,assets)).toBe(true);expect(allowedPersonAsset('/sub/runtime.wasm','get',base,assets)).toBe(true);});
 it.each([['https://example.test/sub/model.tflite','POST'],['https://example.test/sub/project.json','GET'],['https://external.test/sub/model.tflite','GET'],['https://example.test/sub/model.tflite?x=1','GET'],['data:text/plain,x','GET'],['::invalid::','GET']])('rechaza %s con %s',(url,method)=>expect(allowedPersonAsset(url,method,base,assets)).toBe(false));
});
