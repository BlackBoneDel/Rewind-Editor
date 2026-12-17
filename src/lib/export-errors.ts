/** Mensajes de exportación legibles sin perder la señal de cancelación. */
export function exportErrorMessage(error:unknown):string {
 if(error instanceof DOMException && error.name==='AbortError')return 'Exportación cancelada.';
 if(error instanceof Error){
  if(/^(?:decode error|decoding error)$/i.test(error.message.trim()))return 'El navegador no pudo decodificar un medio para exportar. Prueba otro formato o navegador.';
  return error.message;
 }
 return 'No se pudo exportar.';
}
