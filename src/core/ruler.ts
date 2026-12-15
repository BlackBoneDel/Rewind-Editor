/** Marcas acotadas: aumenta el intervalo para secuencias largas sin cambiar la escala. */
export function rulerMarks(width:number, zoom:number): number[] {
  if (!Number.isFinite(width) || width < 0 || !Number.isFinite(zoom) || zoom <= 0) return [];
  const seconds = width / zoom;
  if (!Number.isFinite(seconds)) return [];
  const step = Math.max(5, Math.ceil(seconds / (5 * 599)) * 5);
  return Array.from({ length: Math.min(600, Math.ceil(seconds / step) + 1) }, (_, i) => i * step);
}
