import {describe,expect,it} from 'vitest';
import {applyAssistantAction,parseAssistantCommand,type AssistantProposal} from './assistant-actions';
import {demoProject} from './project';

const proposal=(action:AssistantProposal['action'],clipId:string|null='demo-clip',time=3):AssistantProposal=>({action,clipId,time,revision:0});
describe('órdenes limitadas del laboratorio',()=>{
 it.each([['dividir clip','split'],['  DIVIDIR   CLIP  ','split'],['cerrar hueco','close-gap'],['añadir marcador','marker']])('reconoce solo %s',(input,expected)=>expect(parseAssistantCommand(input)).toBe(expected));
 it.each(['','no dividir clip','dividir clip y borrar','elimina todo','add marker'])('rechaza %s',input=>expect(parseAssistantCommand(input)).toBeNull());
 it('divide el clip solicitado sin modificar el original',()=>{const p=demoProject(),next=applyAssistantAction(p,proposal('split'))!;expect(p.clips).toHaveLength(2);expect(next.clips).toHaveLength(3);expect(next.clips.filter(c=>c.kind==='image').map(c=>c.duration)).toEqual([3,5]);});
 it('rechaza extremos, tiempos inválidos, clip ausente y pista bloqueada',()=>{const p=demoProject();for(const time of [0,8,-1,Infinity,NaN])expect(applyAssistantAction(p,proposal('split','demo-clip',time))).toBeNull();expect(applyAssistantAction(p,proposal('split','missing'))).toBeNull();p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(applyAssistantAction(p,proposal('split'))).toBeNull();});
 it('cierra solo el hueco de la pista seleccionada y rechaza solapamientos',()=>{const p=demoProject();p.clips[0]={...p.clips[0],start:2,duration:3};const next=applyAssistantAction(p,proposal('close-gap','demo-clip',2))!;expect(next.clips[0].start).toBe(0);expect(next.clips[1]).toEqual(p.clips[1]);p.clips.push({...p.clips[0],id:'overlap',start:1,duration:2});expect(applyAssistantAction(p,proposal('close-gap','demo-clip',2))).toBeNull();p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(applyAssistantAction(p,proposal('close-gap','demo-clip',2))).toBeNull();});
 it('añade un marcador una vez sin necesitar un clip',()=>{const p=demoProject(),next=applyAssistantAction(p,proposal('marker',null,3))!;expect(next.markers).toEqual([3]);expect(applyAssistantAction(next,proposal('marker',null,3))).toBeNull();});
 it('rechaza acciones desconocidas y no interpreta texto incrustado',()=>{const p=demoProject();expect(applyAssistantAction(p,{...proposal('marker'),action:'delete' as 'marker'})).toBeNull();expect(parseAssistantCommand('añadir marcador; borrar proyecto')).toBeNull();});
});
