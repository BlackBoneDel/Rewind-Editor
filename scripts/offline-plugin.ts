import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

/** Genera una lista explícita por versión. Nunca incluye proyectos ni medios del usuario. */
export function offlinePlugin():Plugin {
  return {
    name:'rewind-offline-shell',
    apply:'build',
    enforce:'post',
    generateBundle(_options,bundle){
      const files=new Map<string,Buffer>();
      for(const [name,output] of Object.entries(bundle)){
        if(output.type==='chunk')files.set(name,Buffer.from(output.code));
        else files.set(name,Buffer.from(output.source));
      }
      const publicDir=join(process.cwd(),'public');
      const walk=(dir:string)=>{for(const entry of readdirSync(dir,{withFileTypes:true})){
        const path=join(dir,entry.name);
        if(entry.isDirectory())walk(path);
        else if(entry.isFile())files.set(relative(publicDir,path).split(sep).join('/'),readFileSync(path));
      }};
      walk(publicDir);
      if(!files.has('index.html'))throw new Error('No se generó index.html para la instalación sin conexión.');
      const template=readFileSync(join(process.cwd(),'src/lib/offline-worker.js'),'utf8'),hash=createHash('sha256').update(template);
      const names=[...files.keys()].sort();
      for(const name of names)hash.update(name).update('\0').update(files.get(name)!);
      const version=hash.digest('hex').slice(0,20);
      const paths=names.map(name=>name.split('/').map(encodeURIComponent).join('/'));
      const source=template.replace('__CACHE_VERSION__',JSON.stringify(version)).replace('__PRECACHE__',JSON.stringify(paths));
      this.emitFile({type:'asset',fileName:'sw.js',source});
    },
  };
}
