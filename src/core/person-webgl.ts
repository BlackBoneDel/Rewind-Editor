/** El preprocesamiento de Tasks Vision requiere WebGL aunque el modelo use CPU. */
export function requirePersonWebGL():void {
 if(typeof OffscreenCanvas==='undefined')throw new Error('Este navegador no admite lienzos en workers para separar personas.');
 const canvas=new OffscreenCanvas(1,1),gl=canvas.getContext('webgl2')??canvas.getContext('webgl');
 if(!gl)throw new Error('La separación de personas requiere WebGL en un worker, que no está disponible en este navegador o dispositivo.');
 gl.getExtension('WEBGL_lose_context')?.loseContext();
}
