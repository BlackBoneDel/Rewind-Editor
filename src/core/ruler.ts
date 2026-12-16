const MIN_ZOOM=0.05,MAX_ZOOM=300;
/** Convierte la escala logarítmica del control a píxeles por segundo. */
export function sliderToTimelineZoom(value:number):number {
  if(!Number.isFinite(value))return MIN_ZOOM;
  return MIN_ZOOM*Math.pow(MAX_ZOOM/MIN_ZOOM,Math.max(0,Math.min(100,value))/100);
}
export function timelineZoomToSlider(zoom:number):number {
  if(!Number.isFinite(zoom)||zoom<=0)return 0;
  return Math.max(0,Math.min(100,100*Math.log(zoom/MIN_ZOOM)/Math.log(MAX_ZOOM/MIN_ZOOM)));
}
/** Marcas legibles y acotadas incluso para secuencias de 24 horas. */
export function rulerMarks(width:number, zoom:number): number[] {
  if (!Number.isFinite(width) || width < 0 || !Number.isFinite(zoom) || zoom <= 0) return [];
  const seconds=width/zoom;if(!Number.isFinite(seconds))return [];
  const minimum=Math.max(0.001,70/zoom,seconds/599);
  const power=Math.pow(10,Math.floor(Math.log10(minimum))),fraction=minimum/power;
  const step=(fraction<=1?1:fraction<=2?2:fraction<=5?5:10)*power;
  if(!Number.isFinite(step)||step<=0)return [];
  return Array.from({length:Math.min(600,Math.ceil(seconds/step)+1)},(_,i)=>Number((i*step).toPrecision(12)));
}
/** Etiquetas expresadas en tiempo real; no son fotogramas. */
export function formatRulerMark(seconds:number,step:number,showHours=false):string {
  if(!Number.isFinite(seconds)||seconds<0)return '00:00';
  const millis=Math.round(seconds*1000),hours=Math.floor(millis/3_600_000),minutes=Math.floor(millis/60_000)%60,secs=Math.floor(millis/1000)%60;
  const label=`${showHours||hours>0?`${String(hours).padStart(2,'0')}:`:''}${String(minutes).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
  return step<1?`${label}.${String(millis%1000).padStart(3,'0')}`:label;
}
