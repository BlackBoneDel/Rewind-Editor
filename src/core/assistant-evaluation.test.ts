import {describe,expect,it} from 'vitest';
import examples from '../../experiments/assistant-intent/data.json';
import {parseAssistantCommand} from './assistant-actions';

describe('línea base del vocabulario cerrado frente al corpus experimental',()=>{
 it('rechaza las frases que el conjunto reserva para abstención',()=>{
  const heldOut=examples.filter(row=>row.split==='test');
  const unsafe=heldOut.filter(row=>row.label==='none'&&parseAssistantCommand(row.text)!==null);
  expect(unsafe).toEqual([]);
 });
 it('documenta también las solicitudes simples que quedan sin reconocer',()=>{
  const heldOut=examples.filter(row=>row.split==='test'&&row.label!=='none');
  expect(heldOut.filter(row=>parseAssistantCommand(row.text)===null)).toHaveLength(18);
 });
});
