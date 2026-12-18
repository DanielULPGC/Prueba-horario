import type {AppState} from '../types/schedule';
import {takeBaseline,targetKey,type Baseline,type ExportTarget} from '../engine/exportSummary';

const KEY='educ_export_baseline_v1';
const MAX_TARGETS=40;
type Store=Record<string,Baseline>;

function read():Store{
 try{
  const parsed=JSON.parse(localStorage.getItem(KEY)??'{}');
  return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed as Store:{};
 }catch{return {};}
}
const valid=(b:unknown):b is Baseline=>!!b&&typeof b==='object'&&typeof (b as Baseline).at==='string'&&!!(b as Baseline).sessions&&typeof (b as Baseline).sessions==='object'&&Array.isArray((b as Baseline).changes);

/** Lo entregado la última vez para ese destino, o null si no hay (o no se pudo leer). */
export function loadBaseline(t:ExportTarget):Baseline|null{
 const b=read()[targetKey(t)];return valid(b)?b:null;
}
/** Guarda lo que se acaba de exportar. No falla nunca: si el navegador no deja guardar, solo se pierde el aviso. */
export function recordExport(state:AppState,t:ExportTarget):void{
 try{
  const all=read();
  all[targetKey(t)]=takeBaseline(state,t);
  const keys=Object.keys(all).sort((a,b)=>(all[a]?.at??'').localeCompare(all[b]?.at??''));
  while(keys.length>MAX_TARGETS)delete all[keys.shift()!];
  localStorage.setItem(KEY,JSON.stringify(all));
 }catch{/* sin espacio o sin almacenamiento */}
}
