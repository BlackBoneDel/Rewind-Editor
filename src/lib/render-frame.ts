import type {CanvasSink} from 'mediabunny';
import type {Clip,Project} from '../core/project';
import {resolveClipAt} from '../core/animation';
import {mediaGeometry} from '../core/media-fit';
import {wipeShape} from '../core/wipe';
import {adjustmentsOf,filterString,hasAdjustments} from '../core/effects';
import {withDeadline} from './deadline';

export interface RenderContext {ctx:CanvasRenderingContext2D;width:number;height:number;project:Project;videoSinks:ReadonlyMap<string,CanvasSink>;videoStarts:ReadonlyMap<string,number>;images:ReadonlyMap<string,ImageBitmap>}
/** Comparte el dibujo de clips entre video y captura PNG. */
export async function drawVisualClip(context:RenderContext,original:Clip,t:number,jobSignal:AbortSignal):Promise<void> {
      const {ctx,width,height,project,videoSinks,videoStarts,images}=context;
      const c=resolveClipAt(original,t);
      ctx.save(); ctx.globalAlpha=Math.max(0,Math.min(1,c.opacity)); ctx.translate(width/2+c.x*width/project.width,height/2+c.y*height/project.height); ctx.rotate(c.rotation*Math.PI/180); ctx.scale(c.scale,c.scale); if(c.kind==='image'||c.kind==='video')ctx.scale(c.flipX?-1:1,c.flipY?-1:1);
      const reveal=wipeShape(c,t);if(reveal){ctx.beginPath();if(reveal.type==='rect'){const r=reveal.rect;ctx.rect(-width/2+r.x*width,-height/2+r.y*height,r.width*width,r.height*height);}else if(reveal.type==='ellipse'){ctx.ellipse(-width/2+reveal.x*width,-height/2+reveal.y*height,reveal.radius*width,reveal.radius*height,0,0,2*Math.PI);}else{reveal.points.forEach((point,i)=>{const x=-width/2+point.x*width,y=-height/2+point.y*height;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.closePath();}ctx.clip();}
      if(c.kind==='text') {
        const fontSize=(c.fontSize || 54)*height/project.height,lines=(c.text || '').split('\n');
        ctx.textAlign=c.textAlign??'center';ctx.textBaseline='middle';ctx.font=`${c.italic?'italic ':''}${c.fontWeight??700} ${fontSize}px sans-serif`;
        if(c.bubbleColor){
          const boxWidth=width*(c.bubbleWidth??70)/100,boxHeight=fontSize*(lines.length*1.15+.4),r=Math.min(fontSize*.55,boxWidth/2,boxHeight/2),x=-boxWidth/2,y=-boxHeight/2;
          ctx.fillStyle=c.bubbleColor;ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+boxWidth-r,y);ctx.quadraticCurveTo(x+boxWidth,y,x+boxWidth,y+r);ctx.lineTo(x+boxWidth,y+boxHeight-r);ctx.quadraticCurveTo(x+boxWidth,y+boxHeight,x+boxWidth-r,y+boxHeight);ctx.lineTo(x+r,y+boxHeight);ctx.quadraticCurveTo(x,y+boxHeight,x,y+boxHeight-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();ctx.fill();
          ctx.save();ctx.beginPath();ctx.rect(x+fontSize*.35,y,Math.max(0,boxWidth-fontSize*.7),boxHeight);ctx.clip();
        }
        if(!c.bubbleColor){ctx.save();ctx.beginPath();const textHeight=fontSize*1.15*lines.length;ctx.rect(-width*(c.textWidth??90)/200,-textHeight/2,width*(c.textWidth??90)/100,textHeight);ctx.clip();}
        ctx.fillStyle=c.color || '#ffffff';ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=8;
        const textHalf=c.bubbleColor?Math.max(0,width*(c.bubbleWidth??70)/200-fontSize*.35):width*(c.textWidth??90)/200;const textX=c.textAlign==='left'?-textHalf:c.textAlign==='right'?textHalf:0;
        for(let i=0;i<lines.length;i++){const y=(i-(lines.length-1)/2)*fontSize*1.15;ctx.fillText(lines[i],textX,y);}
        ctx.restore();
      }
      else if(c.assetId) { if(hasAdjustments(c) && !('filter' in ctx))throw new Error('Este navegador no permite exportar los ajustes de color.'); if('filter' in ctx)ctx.filter=filterString(adjustmentsOf(c),width/project.width); const source=c.kind==='image' ? images.get(c.assetId) : (await withDeadline(()=>videoSinks.get(c.assetId!)!.getCanvas(Math.max(videoStarts.get(c.assetId!)??0,c.offset+t-c.start)),jobSignal,15000,'La decodificación de vídeo'))?.canvas; if(!source)throw new Error(`No se pudo obtener un frame de ${c.name} en ${t.toFixed(2)} s.`); const geometry=mediaGeometry(source.width,source.height,width,height,c.fit??'contain',c.cropX??50,c.cropY??50);if(!geometry)throw new Error(`Las dimensiones de ${c.name} no son válidas.`);const {sx,sy,sw,sh,dx,dy,dw,dh}=geometry;ctx.drawImage(source,sx,sy,sw,sh,dx,dy,dw,dh); }
      ctx.restore();
}
