import {describe,expect,it} from 'vitest';
import {demoProject,projectValid,type Asset} from './project';
import {relinkAsset} from './relink';

describe('relocalización no destructiva',()=>{
  const replacement:Asset={id:'new-file',kind:'image',name:'replacement.jpg',mime:'image/jpeg',size:42,duration:8};
  it('crea referencias nuevas sin modificar el proyecto anterior',()=>{
    const p=demoProject(),n=relinkAsset(p,'demo-coast',replacement);expect(p.assets[0].id).toBe('demo-coast');expect(n.assets[0]).toMatchObject({id:'new-file',name:'Costa dorada.jpg',demo:false,size:42});expect(n.clips[0].assetId).toBe('new-file');expect(n.clips[1]).toBe(p.clips[1]);expect(projectValid(n)).toBe(true);
  });
  it('rechaza archivos o tipos incompatibles',()=>{
    const p=demoProject();expect(()=>relinkAsset(p,'absent',replacement)).toThrow('mismo tipo');expect(()=>relinkAsset(p,'demo-coast',{...replacement,kind:'audio'})).toThrow('mismo tipo');
  });
  it('rechaza IDs repetidos',()=>{const p=demoProject();expect(()=>relinkAsset(p,'demo-coast',{...replacement,id:'demo-coast'})).toThrow('identificador');});
  it('comprueba la duración utilizada por todos los clips de audio y video',()=>{
    const p=demoProject();p.assets[0].kind='video';p.clips[0].kind='video';p.clips[0].offset=2;p.clips[0].duration=4;
    expect(()=>relinkAsset(p,'demo-coast',{...replacement,kind:'video',duration:5})).toThrow('demasiado corto');
    const n=relinkAsset(p,'demo-coast',{...replacement,kind:'video',duration:6});expect(n.assets[0].duration).toBe(6);
  });
});

describe('casos de relocalización',()=>{
  const image:Asset={id:'replace',kind:'image',name:'otra.jpg',mime:'image/jpeg',size:3,duration:8};
  it('rechaza un identificador vacío',()=>{expect(()=>relinkAsset(demoProject(),'demo-coast',{...image,id:''})).toThrow('identificador');});
  it('actualiza todas las referencias al mismo medio',()=>{
    const p=demoProject();p.clips.push({...p.clips[0],id:'second',start:8});const n=relinkAsset(p,'demo-coast',image);expect(n.clips.filter(c=>c.kind==='image').map(c=>c.assetId)).toEqual(['replace','replace']);
  });
  it('no cambia otras referencias ni activos',()=>{
    const p=demoProject();p.assets.push({...p.assets[0],id:'other',name:'otro.jpg'});p.clips.push({...p.clips[0],id:'other-clip',assetId:'other'});
    const n=relinkAsset(p,'demo-coast',image);expect(n.assets[1]).toBe(p.assets[1]);expect(n.clips[2]).toBe(p.clips[2]);
  });
  it('comprueba muchas referencias sin exceder el límite de argumentos',()=>{
    const p=demoProject();p.assets[0].kind='video';const clip={...p.clips[0],kind:'video' as const,duration:1};p.clips=Array.from({length:150_000},()=>clip);p.clips.push({...clip,id:'last',offset:4,duration:2});
    expect(()=>relinkAsset(p,'demo-coast',{...image,kind:'video',duration:5})).toThrow('demasiado corto');
    expect(relinkAsset(p,'demo-coast',{...image,kind:'video',duration:6}).clips.at(-1)?.assetId).toBe('replace');
  });
  it('ignora la duración de clips pertenecientes a otros medios',()=>{
    const p=demoProject();p.assets[0].kind='video';p.clips[0].kind='video';p.clips[0].duration=2;p.clips.push({...p.clips[0],id:'other',assetId:'otro',duration:100});
    expect(()=>relinkAsset(p,'demo-coast',{...image,kind:'video',duration:2})).not.toThrow();
  });
  it('utiliza el máximo de todos los fragmentos para exigir duración',()=>{
    const p=demoProject();p.assets[0].kind='video';p.clips[0].kind='video';p.clips[0].duration=1;p.clips.push({...p.clips[0],id:'later',offset:4,duration:2});
    expect(()=>relinkAsset(p,'demo-coast',{...image,kind:'video',duration:5})).toThrow('demasiado corto');
  });
  it('permite una imagen aunque tenga clips largos',()=>{
    const p=demoProject();p.clips[0].duration=50;const n=relinkAsset(p,'demo-coast',{...image,duration:8});expect(n.clips[0].duration).toBe(50);
  });
  it('mantiene el nombre del proyecto y actualiza los metadatos del archivo',()=>{
    const p=demoProject(),n=relinkAsset(p,'demo-coast',{...image,width:99,height:77,size:123});expect(n.name).toBe(p.name);expect(n.assets[0]).toMatchObject({width:99,height:77,size:123,name:'Costa dorada.jpg'});
  });
  it('preserva el documento original ante un rechazo',()=>{
    const p=demoProject(),snapshot=JSON.stringify(p);expect(()=>relinkAsset(p,'demo-coast',{...image,kind:'audio'})).toThrow();expect(JSON.stringify(p)).toBe(snapshot);
  });
  it('tolera diferencias de duración de hasta cincuenta milisegundos',()=>{
    const p=demoProject();p.assets[0].kind='video';p.clips[0].kind='video';p.clips[0].duration=5;
    expect(()=>relinkAsset(p,'demo-coast',{...image,kind:'video',duration:4.96})).not.toThrow();expect(()=>relinkAsset(p,'demo-coast',{...image,kind:'video',duration:4.94})).toThrow('demasiado corto');
  });
});
