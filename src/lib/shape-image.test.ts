import {afterEach,describe,expect,it,vi} from 'vitest';
import {createShapeImage,type ShapeKind} from './shape-image';

afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
function canvas(result:Blob|null=new Blob(['png'],{type:'image/png'})){
 const ctx={fillStyle:'',fillRect:vi.fn(),beginPath:vi.fn(),arc:vi.fn(),moveTo:vi.fn(),lineTo:vi.fn(),closePath:vi.fn(),fill:vi.fn()};
 const element={width:0,height:0,getContext:vi.fn(()=>ctx),toBlob:vi.fn((done:(value:Blob|null)=>void)=>done(result))};vi.stubGlobal('document',{createElement:vi.fn(()=>element)});return {ctx,element};
}
describe('imágenes de formas básicas',()=>{
 it.each([['rectangle','rectangulo'],['circle','circulo'],['triangle','triangulo'],['arrow','flecha']] as const)('genera PNG local de %s',async(kind,name)=>{const {ctx,element}=canvas(),file=await createShapeImage(kind,'#12Ab34',new AbortController().signal);expect(file.name).toBe(`forma-${name}.png`);expect(file.type).toBe('image/png');expect([element.width,element.height]).toEqual([512,512]);expect(ctx.fillStyle).toBe('#12Ab34');expect(element.toBlob).toHaveBeenCalledTimes(1);if(kind==='rectangle')expect(ctx.fillRect).toHaveBeenCalledOnce();else expect(ctx.fill).toHaveBeenCalledOnce();});
 it('rechaza tipos y colores no previstos antes de crear el lienzo',async()=>{const {element}=canvas();await expect(createShapeImage('otro' as ShapeKind,'#ffffff',new AbortController().signal)).rejects.toThrow('no son válidos');await expect(createShapeImage('circle','red',new AbortController().signal)).rejects.toThrow('no son válidos');expect(element.getContext).not.toHaveBeenCalled();});
 it('rechaza una señal ya cancelada',async()=>{const {element}=canvas(),controller=new AbortController();controller.abort();await expect(createShapeImage('circle','#ffffff',controller.signal)).rejects.toMatchObject({name:'AbortError'});expect(element.getContext).not.toHaveBeenCalled();});
 it('rechaza ausencia de lienzo o salida nula',async()=>{canvas();vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})});await expect(createShapeImage('circle','#ffffff',new AbortController().signal)).rejects.toThrow('lienzo');canvas(null);await expect(createShapeImage('circle','#ffffff',new AbortController().signal)).rejects.toThrow('No se pudo generar');});
 it('rechaza salida de tipo incorrecto o tamaño vacío',async()=>{for(const result of [new Blob(['x'],{type:'image/jpeg'}),new Blob([],{type:'image/png'})]){canvas(result);await expect(createShapeImage('arrow','#ffffff',new AbortController().signal)).rejects.toThrow('no es válida');}});
 it('cancela una conversión pendiente e ignora el resultado tardío',async()=>{const {element}=canvas();let finish!:(value:Blob)=>void;element.toBlob=vi.fn(done=>{finish=done as (value:Blob)=>void;});const c=new AbortController(),p=createShapeImage('triangle','#ffffff',c.signal);await Promise.resolve();c.abort();await expect(p).rejects.toMatchObject({name:'AbortError'});finish(new Blob(['png'],{type:'image/png'}));});
});
