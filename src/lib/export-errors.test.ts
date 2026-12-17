import {describe,expect,it} from 'vitest';
import {exportErrorMessage} from './export-errors';
describe('mensajes de exportación',()=>{
 it('explica los errores genéricos del decodificador',()=>expect(exportErrorMessage(new Error('Decode error'))).toContain('no pudo decodificar un medio'));
 it('mantiene los avisos específicos y la cancelación',()=>{expect(exportErrorMessage(new Error('Falta archivo'))).toBe('Falta archivo');expect(exportErrorMessage(new DOMException('Cancelado','AbortError'))).toBe('Exportación cancelada.');});
 it('presenta un aviso ante errores desconocidos',()=>expect(exportErrorMessage(null)).toBe('No se pudo exportar.'));
});
