import { describe, it, expect } from 'vitest';
import { demoProject, duplicateClip, splitClip, durationOf, formatTime, projectValid, timelineFits, trackEnd, snap, activeAt, updateClip } from './project';
describe('timeline', () => {
  it('splits at the frame and preserves source position', () => { const p=demoProject(); const next=splitClip(p,'demo-clip',3.012); const pieces=next.clips.filter(c=>c.kind==='image'); expect(pieces).toHaveLength(2); expect(pieces[0].duration).toBe(3); expect(pieces[1].offset).toBe(3); expect(durationOf(next)).toBe(8); });
  it('keeps original project immutable on split', () => { const p=demoProject(); splitClip(p,'demo-clip',2);expect(p.clips).toHaveLength(2);expect(p.clips[0].duration).toBe(8); });
  it('ignores splits at boundaries', () => { const p=demoProject(); expect(splitClip(p,'demo-clip',0)).toBe(p); expect(splitClip(p,'demo-clip',8)).toBe(p); });
  it('formats frames', () => expect(formatTime(65.5,30)).toBe('00:01:05:15'));
  it('snaps and prevents negative time', () => {expect(snap(-10)).toBe(0);expect(snap(1.02,30)).toBeCloseTo(31/30);});
  it('uses a half-open interval', () => {const c=demoProject().clips[0];expect(activeAt(c,0)).toBe(true);expect(activeAt(c,8)).toBe(false);});
  it('updates only the selected clip', () => {const p=demoProject();const n=updateClip(p,'demo-clip',{start:2});expect(n.clips[0].start).toBe(2);expect(n.clips[1]).toBe(p.clips[1]);});
  it('accepts the sample document', () => expect(projectValid(demoProject())).toBe(true));
  it('rejects malformed documents', () => expect(projectValid({version:1})).toBe(false));
  it('rejects nonfinite clip state', () => {const p=demoProject();p.clips[0].scale=NaN;expect(projectValid(p)).toBe(false);});
  it('rejects unknown tracks', () => {const p=demoProject();p.clips[0].trackId='missing';expect(projectValid(p)).toBe(false);});
  it('rejects duplicate clips', () => {const p=demoProject();p.clips.push({...p.clips[0]});expect(projectValid(p)).toBe(false);});
});

describe('protección del modelo',()=>{
  it('no divide clips bloqueados ni acepta tiempos no finitos',()=>{
    const p=demoProject();expect(splitClip(p,'demo-clip',NaN)).toBe(p);expect(splitClip(p,'demo-clip',Infinity)).toBe(p);
    p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(splitClip(p,'demo-clip',3)).toBe(p);
  });
  it('rechaza keyframes nulos o matrices en proyectos importados',()=>{
    const p=demoProject();(p.clips[0] as unknown as {keyframes:unknown}).keyframes=null;expect(projectValid(p)).toBe(false);
    (p.clips[0] as unknown as {keyframes:unknown}).keyframes=[];expect(projectValid(p)).toBe(false);
  });
});

describe('validación de documentos importados',()=>{
  it('rechaza versiones, nombres, dimensiones y fps no válidos por separado',()=>{
    for(const patch of [{version:2},{name:3},{width:0},{height:0},{fps:0},{fps:121}]){
      const p={...demoProject(),...patch};expect(projectValid(p)).toBe(false);
    }
  });
  it('rechaza recursos inválidos y clips sin recurso',()=>{
    for(const patch of [{id:null},{duration:0},{size:-1},{kind:'otro'},{mime:2}]){
      const p=demoProject();p.assets[0]={...p.assets[0],...patch} as typeof p.assets[0];expect(projectValid(p)).toBe(false);
    }
    const p=demoProject();p.clips[0].assetId='inexistente';expect(projectValid(p)).toBe(false);
  });
  it('valida individualmente tiempos, límites y duplicados de claves',()=>{
    for(const keyframes of [{x:[{at:-1,value:1}]},{x:[{at:1,value:1},{at:1,value:2}]},{opacity:[{at:0,value:1.5}]},{scale:[{at:0,value:0}]}]){
      const p=demoProject();p.clips[0].keyframes=keyframes;expect(projectValid(p)).toBe(false);
    }
    const p=demoProject();p.clips[0].keyframes={x:[{at:0,value:1}]};expect(projectValid(p)).toBe(true);
  });
});

it('acepta claves de posición fuera del intervalo de opacidad',()=>{
  const p=demoProject();p.clips[0].keyframes={x:[{at:0,value:100}],y:[{at:0,value:-50}]};expect(projectValid(p)).toBe(true);
});

describe('duplicar clip',()=>{
  it('coloca la copia al final de la misma pista y conserva propiedades',()=>{
    const p=demoProject();p.clips[0].keyframes={opacity:[{at:1,value:0.5}]};
    const n=duplicateClip(p,'demo-clip');const copy=n.clips.at(-1)!;
    expect(copy.id).not.toBe('demo-clip');expect(copy.start).toBe(8);expect(copy.trackId).toBe('video-1');
    expect(copy.assetId).toBe('demo-coast');expect(copy.keyframes).toEqual(p.clips[0].keyframes);expect(p.clips).toHaveLength(2);
  });
  it('elige el final máximo, también con clips superpuestos y no ordenados',()=>{
    const p=demoProject();p.clips.push({...p.clips[0],id:'other',start:3,duration:10});
    expect(duplicateClip(p,'demo-clip').clips.at(-1)!.start).toBe(13);
  });
  it('procesa muchas referencias sin exceder el límite de argumentos',()=>{
    const p=demoProject(),clip=p.clips[0];p.clips=Array.from({length:150_000},()=>clip);p.clips.push({...clip,id:'latest',start:12,duration:3});
    expect(trackEnd(p,'video-1')).toBe(15);expect(trackEnd(p,'ausente')).toBe(0);expect(duplicateClip(p,'demo-clip').clips.at(-1)?.start).toBe(15);
  });
  it('no duplica un clip desconocido o bloqueado',()=>{
    const p=demoProject();expect(duplicateClip(p,'missing')).toBe(p);
    p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(duplicateClip(p,'demo-clip')).toBe(p);
  });
  it('mantiene los tiempos de contenido tras duplicar un clip recortado',()=>{
    const p=demoProject();p.clips[0].offset=2;p.clips[0].duration=3;
    const copy=duplicateClip(p,'demo-clip').clips.at(-1)!;expect(copy.offset).toBe(2);expect(copy.duration).toBe(3);
  });
});

describe('validación de pistas importadas',()=>{
  it('rechaza id o nombre no válido incluso con el resto de campos correctos',()=>{
    for(const change of [{id:42},{name:null},{kind:'desconocido'},{muted:1},{hidden:'sí'},{locked:null}]){
      const p=demoProject();p.tracks[0]={...p.tracks[0],...change} as typeof p.tracks[0];expect(projectValid(p)).toBe(false);
    }
  });
  it('rechaza pistas bloqueadas con otros campos inválidos',()=>{
    for(const change of [{id:42},{name:null},{kind:'desconocido'},{muted:1},{hidden:'sí'}]){
      const p=demoProject();p.tracks[0]={...p.tracks[0],...change,locked:true} as typeof p.tracks[0];expect(projectValid(p)).toBe(false);
    }
  });
});

describe('límite de línea de tiempo',()=>{
  it('acepta un final exactamente a las 24 horas',()=>{
    const p=demoProject();p.clips[0].start=86392;expect(timelineFits(p)).toBe(true);expect(projectValid(p)).toBe(true);
  });
  it('rechaza un clip que termina después de las 24 horas',()=>{
    const p=demoProject();p.clips[0].start=86393;expect(timelineFits(p)).toBe(false);expect(projectValid(p)).toBe(false);
  });
  it.each([NaN,Infinity,-1,Number.MAX_VALUE])('rechaza comienzo no válido %s',start=>{
    const p=demoProject();p.clips[0].start=start;expect(timelineFits(p)).toBe(false);expect(projectValid(p)).toBe(false);
  });
  it.each([0,-1,Infinity,NaN,Number.MAX_VALUE])('rechaza duración no válida %s',duration=>{
    const p=demoProject();p.clips[0].duration=duration;expect(timelineFits(p)).toBe(false);expect(projectValid(p)).toBe(false);
  });
  it('no falla con clips nulos en un proyecto importado',()=>{
    const p=demoProject();(p.clips as unknown[]).push(null);expect(projectValid(p)).toBe(false);
  });
  it('no limita la duración del archivo original si el clip usado cabe en la secuencia',()=>{
    const p=demoProject();p.assets[0].duration=172800;expect(projectValid(p)).toBe(true);
  });
});

describe('límites adicionales del validador',()=>{
  it('acepta exactamente 120 fps y rechaza 121',()=>{
    const p=demoProject();p.fps=120;expect(projectValid(p)).toBe(true);p.fps=121;expect(projectValid(p)).toBe(false);
  });
  it('rechaza por separado cada colección que no es una matriz',()=>{
    for(const key of ['tracks','clips','assets'] as const){const p=demoProject() as unknown as Record<string,unknown>;p[key]=null;expect(projectValid(p)).toBe(false);}
  });
  it('acepta claves de opacidad en ambos extremos',()=>{
    const p=demoProject();p.clips[0].keyframes={opacity:[{at:0,value:0},{at:1,value:1}]};expect(projectValid(p)).toBe(true);
  });
});


describe('validación de identidad de medios',()=>{
  it('acepta proyectos antiguos sin huella',()=>expect(projectValid(demoProject())).toBe(true));
  it('acepta una huella SHA-256 en minúsculas',()=>{const p=demoProject();p.assets[0].sha256='a'.repeat(64);expect(projectValid(p)).toBe(true);});
  it.each(['a'.repeat(63),'a'.repeat(65),'g'.repeat(64),'A'.repeat(64)])('rechaza huellas mal formadas',hash=>{const p=demoProject();p.assets[0].sha256=hash;expect(projectValid(p)).toBe(false);});
  it('rechaza un indicador desvinculado no booleano',()=>{const p=demoProject();(p.assets[0] as unknown as {unlinked:string}).unlinked='false';expect(projectValid(p)).toBe(false);});
  it('acepta un medio expresamente desvinculado',()=>{const p=demoProject();p.assets[0].unlinked=true;expect(projectValid(p)).toBe(true);});
});

describe('referencias indexadas del proyecto',()=>{
  it.each([
    ['image','video'],['video','video'],['audio','audio'],['text','text'],
  ] as const)('acepta el clip %s en su pista %s', (kind,trackKind)=>{
    const p=demoProject(),c=p.clips[0];c.kind=kind;p.tracks[1].kind=trackKind;
    if(kind==='text'){c.text='título';delete c.assetId;}else p.assets[0].kind=kind;
    expect(projectValid(p)).toBe(true);
  });
  it.each([
    ['image','audio'],['image','text'],['video','audio'],['video','text'],['audio','video'],['audio','text'],['text','video'],['text','audio'],
  ] as const)('rechaza clip %s en pista %s', (kind,trackKind)=>{
    const p=demoProject(),c=p.clips[0];c.kind=kind;p.tracks[1].kind=trackKind;
    if(kind==='text'){c.text='título';delete c.assetId;}else p.assets[0].kind=kind;
    expect(projectValid(p)).toBe(false);
  });
  it.each([['image','audio'],['image','video'],['audio','image'],['video','image']] as const)('rechaza recurso de tipo %s para clip %s',(assetKind,clipKind)=>{
    const p=demoProject();p.assets[0].kind=assetKind;p.clips[0].kind=clipKind;
    p.clips[0].trackId=clipKind==='audio'?'audio-1':'video-1';expect(projectValid(p)).toBe(false);
  });
  it('no confunde IDs que son propiedades heredadas de objetos',()=>{
    const p=demoProject();p.assets[0].id='__proto__';p.clips[0].assetId='__proto__';p.tracks[1].id='constructor';p.clips[0].trackId='constructor';
    expect(projectValid(p)).toBe(true);p.clips[0].assetId='constructor';expect(projectValid(p)).toBe(false);
  });
  it.each(['tracks','assets','clips'] as const)('rechaza huecos en la colección %s sin lanzar excepciones',key=>{
    const p=demoProject();delete p[key][0];expect(()=>projectValid(p)).not.toThrow();expect(projectValid(p)).toBe(false);
  });
  it('acepta un recurso sin la propiedad opcional demo',()=>{
    const p=demoProject();delete p.assets[0].demo;expect(projectValid(p)).toBe(true);
  });
  it('valida muchos recursos y clips independientes en orden inverso',()=>{
    const p=demoProject(),asset=p.assets[0],clip=p.clips[0],count=20000;
    p.assets=Array.from({length:count},(_,i)=>({...asset,id:`asset-${i}`}));
    p.clips=Array.from({length:count},(_,i)=>({...clip,id:`clip-${i}`,assetId:`asset-${count-i-1}`}));
    expect(projectValid(p)).toBe(true);p.clips[count-1].assetId='ausente';expect(projectValid(p)).toBe(false);
  });
});

describe('proyectos con matrices de keyframes dañadas',()=>{
  it.each(['x','y','scale','rotation','opacity'] as const)('rechaza huecos en claves de %s',prop=>{
    const p=demoProject();const sparse=new Array(2);sparse[1]={at:1,value:1};p.clips[0].keyframes={[prop]:sparse};expect(projectValid(p)).toBe(false);
  });
  it.each(['x','y','scale','rotation','opacity'] as const)('rechaza un hueco final en claves de %s',prop=>{
    const p=demoProject();const sparse=new Array(2);sparse[0]={at:0,value:1};p.clips[0].keyframes={[prop]:sparse};expect(projectValid(p)).toBe(false);
  });
  it('rechaza una matriz con un solo hueco',()=>{const p=demoProject();p.clips[0].keyframes={opacity:new Array(1)};expect(projectValid(p)).toBe(false);});
  it('sigue admitiendo una matriz vacía',()=>{const p=demoProject();p.clips[0].keyframes={opacity:[]};expect(projectValid(p)).toBe(true);});
});


describe('apariencia opcional en proyectos',()=>{
  it.each([null,0,-1,NaN,Infinity,'54',{}])('rechaza tamaño de fuente inválido %s',value=>{const p=demoProject();(p.clips[1] as unknown as {fontSize:unknown}).fontSize=value;expect(projectValid(p)).toBe(false);});
  it.each([null,42,{},false])('rechaza color de texto no textual %s',value=>{const p=demoProject();(p.clips[1] as unknown as {color:unknown}).color=value;expect(projectValid(p)).toBe(false);});
  it('admite omisiones antiguas, tamaños positivos y colores textuales históricos',()=>{const p=demoProject();delete p.clips[1].fontSize;delete p.clips[1].color;expect(projectValid(p)).toBe(true);p.clips[1].fontSize=.5;p.clips[1].color='white';expect(projectValid(p)).toBe(true);});
});
