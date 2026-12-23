import {useState} from 'react';
import type {ShapeKind} from './lib/shape-image';

export function ShapePanel({busy,disabled,onCreate}:{busy:boolean;disabled:boolean;onCreate:(kind:ShapeKind,color:string)=>void}){
 const [kind,setKind]=useState<ShapeKind>('rectangle'),[color,setColor]=useState('#7fcf83');
 return <section className="shape-panel" aria-label="Formas básicas"><details><summary>Crear forma básica</summary><p>Crea un PNG transparente de 512 × 512. Su color y geometría quedan fijos; puedes escalarlo, girarlo y deshacer la inserción.</p><label>Forma <select aria-label="Tipo de forma" value={kind} disabled={busy||disabled} onChange={event=>setKind(event.target.value as ShapeKind)}><option value="rectangle">Rectángulo</option><option value="circle">Círculo</option><option value="triangle">Triángulo</option><option value="arrow">Flecha</option></select></label><label>Color <input aria-label="Color de forma" type="color" value={color} disabled={busy||disabled} onChange={event=>setColor(event.target.value)}/></label><button type="button" className="link-button" disabled={busy||disabled} onClick={()=>onCreate(kind,color)}>{busy?'Creando forma…':'Crear forma y añadir'}</button><p>Se conserva como medio del proyecto. Si no hay pista de vídeo desbloqueada, queda solo en la biblioteca.</p></details></section>;
}
