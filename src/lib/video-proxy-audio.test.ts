import {describe,expect,it} from 'vitest';
import {ProxyAudioPacketGuard} from './video-proxy-audio';
describe('validación conservadora de paquetes del proxy',()=>{
 it('acepta paquetes contiguos y pequeñas variaciones de timestamps',()=>{const g=new ProxyAudioPacketGuard();g.add({timestamp:-.021,duration:.021});g.add({timestamp:.001,duration:.02});g.add({timestamp:.02,duration:.02});expect(()=>g.finish()).not.toThrow();});
 it.each([{timestamp:0,duration:0},{timestamp:0,duration:.201},{timestamp:Infinity,duration:.02},{timestamp:0,duration:NaN}])('rechaza metadatos inválidos o paquetes largos %j',packet=>{expect(()=>new ProxyAudioPacketGuard().add(packet)).toThrow('audio discontinuo');});
 it.each([.08,-.05])('rechaza salto o solapamiento de timestamps',timestamp=>{const g=new ProxyAudioPacketGuard();g.add({timestamp:0,duration:.02});expect(()=>g.add({timestamp,duration:.02})).toThrow('audio discontinuo');});
 it('no acepta audio sin paquetes ni más de 20000 paquetes',()=>{const g=new ProxyAudioPacketGuard();expect(()=>g.finish()).toThrow('no contiene paquetes');for(let i=0;i<20000;i++)g.add({timestamp:i*.001,duration:.001});expect(()=>g.add({timestamp:20,duration:.001})).toThrow('audio discontinuo');});
});
