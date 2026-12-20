/** Aplica confianza de persona al alfa original; no elimina información de color. */
export function applyPersonMask(rgba:Uint8ClampedArray,confidence:Float32Array):Uint8ClampedArray {
 if(!Number.isSafeInteger(confidence.length)||confidence.length<1||confidence.length>4_000_000||rgba.length!==confidence.length*4)throw new Error('La máscara no coincide con la imagen.');
 // Validar todo antes de modificar el búfer: un resultado dañado no se aplica parcialmente.
 for(const value of confidence)if(!Number.isFinite(value)||value<0||value>1)throw new Error('La máscara contiene valores inválidos.');
 for(let i=0;i<confidence.length;i++)rgba[i*4+3]=Math.round(rgba[i*4+3]*confidence[i]);
 return rgba;
}
