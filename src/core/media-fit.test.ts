import {describe,expect,it} from 'vitest';
import {mediaGeometry,setMediaFit} from './media-fit';
import {demoProject,projectValid,type Project} from './project';
function sample():Project{return demoProject();}
describe('ajuste de imagen y video',()=>{
 it('encaja una imagen horizontal en un lienzo vertical sin recortar',()=>{const r=mediaGeometry(1920,1080,360,640,'contain')!;expect(r).toEqual({sx:0,sy:0,sw:1920,sh:1080,dx:-180,dy:-101.25,dw:360,dh:202.5});});
 it('rellena el mismo lienzo recortando la zona central horizontal',()=>{const r=mediaGeometry(1920,1080,360,640,'cover')!;expect(r.sx).toBeCloseTo(656.25);expect(r.sy).toBe(0);expect(r.sw).toBeCloseTo(607.5);expect(r.sh).toBeCloseTo(1080);expect([r.dx,r.dy,r.dw,r.dh]).toEqual([-180,-320,360,640]);});
 it('rellena un lienzo horizontal recortando arriba y abajo',()=>{const r=mediaGeometry(100,200,400,200,'cover')!;expect(r).toEqual({sx:0,sy:75,sw:100,sh:50,dx:-200,dy:-100,dw:400,dh:200});});
 it('respeta la relación de aspecto coincidente en ambos modos',()=>{expect(mediaGeometry(1920,1080,1280,720,'contain')).toEqual(mediaGeometry(1920,1080,1280,720,'cover'));});
 it.each([[0,1,1,1],[1,0,1,1],[1,1,0,1],[1,1,1,Infinity],[NaN,1,1,1]])('rechaza dimensiones inválidas %s %s %s %s',(sw,sh,w,h)=>{expect(mediaGeometry(sw,sh,w,h,'contain')).toBeNull();expect(mediaGeometry(sw,sh,w,h,'cover')).toBeNull();});
 it('rechaza escala desbordada o un modo desconocido',()=>{expect(mediaGeometry(1e-308,1e-308,1e308,1e308,'cover')).toBeNull();expect(mediaGeometry(1,1,1,1,'x' as 'cover')).toBeNull();});
 it('cambia y revierte el modo sin mutar el proyecto ni otros clips',()=>{const p=sample(),before=structuredClone(p),n=setMediaFit(p,'demo-clip','cover');expect(p).toEqual(before);expect(n.clips[0].fit).toBe('cover');expect(n.clips[1]).toBe(p.clips[1]);expect(projectValid(n)).toBe(true);const reset=setMediaFit(n,'demo-clip','contain');expect(reset.clips[0].fit).toBeUndefined();expect(projectValid(reset)).toBe(true);expect(setMediaFit(reset,'demo-clip','contain')).toBe(reset);});
 it('rechaza pistas bloqueadas, texto, audio y opciones inválidas',()=>{const p=sample();p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(setMediaFit(p,'demo-clip','cover')).toBe(p);expect(setMediaFit(p,'demo-title','cover')).toBe(p);expect(setMediaFit(p,'missing','cover')).toBe(p);expect(setMediaFit(p,'demo-clip','bad' as 'cover')).toBe(p);});
 it('valida el atributo de proyectos importados',()=>{const p=sample();p.clips[0].fit='cover';expect(projectValid(p)).toBe(true);p.clips[0].fit='invalid' as 'cover';expect(projectValid(p)).toBe(false);p.clips[0].fit=undefined;p.clips[1].fit='cover';expect(projectValid(p)).toBe(false);});
 it('también permite video',()=>{const p=sample();p.clips[0].kind='video';expect(setMediaFit(p,'demo-clip','cover').clips[0].fit).toBe('cover');});
});
