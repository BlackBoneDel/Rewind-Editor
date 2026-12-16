import {describe,expect,it} from 'vitest';
import {downloadFilename} from './filename';
describe('nombres portátiles para descargas',()=>{
 it.each([
  ['Proyecto sin título','Proyecto-sin-titulo.webm'],['vídeo español','video-espanol.webm'],['áéíóú ñ ü','aeiou-n-u.webm'],
  ['test','test.webm'],[' Mi proyecto ','Mi-proyecto.webm'],['clip_01','clip_01.webm'],['clip-01','clip-01.webm'],
  ['foo.bar','foo-bar.webm'],['../proyecto','proyecto.webm'],['a/b\\c','a-b-c.webm'],['a:b*c?d','a-b-c-d.webm'],
  ['','rewind.webm'],['  ','rewind.webm'],['🌊','rewind.webm'],['---','rewind.webm'],
  ['CON','rewind-CON.webm'],['prn','rewind-prn.webm'],['Aux','rewind-Aux.webm'],['NUL','rewind-NUL.webm'],
  ['COM1','rewind-COM1.webm'],['com9','rewind-com9.webm'],['LPT1','rewind-LPT1.webm'],['lpt9','rewind-lpt9.webm'],
  ['COM10','COM10.webm'],['LPT0','LPT0.webm'],['CONextra','CONextra.webm'],
 ] as const)('convierte %s a %s',(input,output)=>expect(downloadFilename(input,'webm')).toBe(output));
 it('mantiene la extensión autocontenida',()=>expect(downloadFilename('Proyecto','rewindpack')).toBe('Proyecto.rewindpack'));
 it('mantiene la extensión de proyecto JSON',()=>expect(downloadFilename('Proyecto','rewind.json')).toBe('Proyecto.rewind.json'));
 it('limita la longitud del nombre base',()=>expect(downloadFilename('a'.repeat(1000),'webm')).toBe('a'.repeat(100)+'.webm'));
 it('limita el texto procesado antes de normalizar',()=>expect(downloadFilename('!'.repeat(300)+'final','webm')).toBe('rewind.webm'));
 it('elimina marcas diacríticas combinadas',()=>expect(downloadFilename('Cafe\u0301','webm')).toBe('Cafe.webm'));
 it('normaliza ligaduras compatibles',()=>expect(downloadFilename('ﬁlm','webm')).toBe('film.webm'));
});
