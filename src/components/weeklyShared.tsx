import type {ReactNode} from 'react';
import type {AppState,SemesterId} from '../types/schedule';
import {decodeLedgers,encodeLedgers,ledgerErrors,ledgerStatus,semesterAnchor,SEMESTERS} from '../engine/weeklyLedger';
import type {WeeklyStore} from '../store/useWeeklyLedgers';
import {weekShort} from '../engine/teachingDates';

export const field='w-full rounded-lg border border-slate-300 p-2 text-sm bg-white text-slate-900';
export const button='rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40';
export const primary='rounded-lg bg-[#005A8C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#00466E] disabled:opacity-40';
export const card='space-y-3 rounded-xl border border-slate-200 bg-white p-4';
export const WEEKS=Array.from({length:15},(_,i)=>i+1);

export function download(content:string,name:string,type='application/json'){
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function Field({label,children}:{label:string;children:ReactNode}){
 return <label className="block text-xs font-medium text-slate-700">{label}<div className="mt-1">{children}</div></label>;
}
/** Opciones de semana con sus días, según el calendario. */
export function weekOptions(state:AppState,semester:SemesterId){
 return WEEKS.map(w=>{const d=weekShort(state,semester,w);return <option key={w} value={w}>{d?`${w} · ${d}`:w}</option>;});
}
export function SemesterWeek({state,semester,onSemester,week,onWeek}:{state:AppState;semester:SemesterId;onSemester:(s:SemesterId)=>void;week:number;onWeek:(w:number)=>void}){
 return <>
  <Field label="Semestre"><select className={field} value={semester} onChange={e=>onSemester(e.target.value as SemesterId)}><option value="S1">Primero</option><option value="S2">Segundo</option></select></Field>
  <Field label="Semana"><select className={field} value={week} onChange={e=>onWeek(Number(e.target.value))}>{weekOptions(state,semester)}</select></Field>
 </>;
}
export function DataTable({label,headers,rows}:{label:string;headers:string[];rows:ReactNode[][]}){
 return <div className="max-h-[28rem] overflow-auto" tabIndex={0} role="region" aria-label={label}>
  <table className="w-full border-collapse text-xs"><thead><tr>{headers.map(h=><th key={h} scope="col" className="sticky top-0 border border-slate-200 bg-slate-50 p-2 text-left">{h}</th>)}</tr></thead>
  <tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j} className="border border-slate-200 p-2 align-top">{c}</td>)}</tr>)}</tbody></table>
  {!rows.length&&<p className="p-2 text-xs text-slate-600">Sin datos.</p>}
 </div>;
}
/** Estado, revalidación y copia en archivo del registro semanal (incidencias y reservas). */
export function LedgerBar({state,semester,weekly,notify}:{state:AppState;semester:SemesterId;weekly:WeeklyStore;notify:(m:string)=>void}){
 const ledger=weekly.ledgers[semester],status=ledgerStatus(state,semester,ledger);
 const revalidate=()=>{
  if(!ledger)return;
  const errors=ledgerErrors(state,semester,ledger.incidents,ledger.reservations);
  if(errors.length){window.alert('No se puede revalidar:\n'+errors.join('\n'));return;}
  if(!window.confirm(`Las ${ledger.incidents.length} incidencias y ${ledger.reservations.length} reservas son compatibles con el horario actual. ¿Comprobaste que siguen refiriéndose a las clases previstas?`))return;
  if(weekly.setSemester(semester,{...ledger,anchor:semesterAnchor(state,semester)}))notify('Registro semanal revalidado.');
 };
 const load=async(file:File|undefined)=>{
  if(!file)return;
  try{
   if(file.size>2_000_000)throw new Error('Archivo demasiado grande.');
   const loaded=decodeLedgers(await file.text()),present=SEMESTERS.filter(s=>loaded[s]);
   if(!present.length)throw new Error('El archivo no contiene registros.');
   if(!window.confirm(`¿Sustituir el registro semanal de ${present.join(' y ')} por el del archivo? El horario ordinario no cambia.`))return;
   if(weekly.replaceAll({...weekly.ledgers,...loaded}))notify('Registro semanal cargado.');
  }catch(e){window.alert(e instanceof Error?e.message:String(e));}
 };
 return <div className="no-print space-y-2">
  {weekly.warning&&<p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">{weekly.warning}{weekly.recoveryRaw!==null&&<> <button type="button" className="underline" onClick={()=>download(weekly.recoveryRaw!,'educ_registro_semanal_original.json')}>Descargar el original</button></>}</p>}
  {status==='stale'&&<div role="alert" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
   <p>El horario ordinario ha cambiado desde que se anotaron estas incidencias y reservas. No se aplican hasta que las revalides.</p>
   <div className="flex flex-wrap gap-2"><button type="button" className={button} onClick={revalidate}>Revalidar</button>
   <button type="button" className={button} onClick={()=>{if(window.confirm('¿Descartar las incidencias y reservas de este semestre?')&&weekly.setSemester(semester,null))notify('Registro descartado.');}}>Descartar</button></div>
  </div>}
  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
   <button type="button" className={button} disabled={!Object.keys(weekly.ledgers).length} onClick={()=>download(encodeLedgers(weekly.ledgers),'educ_incidencias_y_reservas.json')}>Descargar incidencias y reservas</button>
   <label className={button+' cursor-pointer focus-within:ring-2 focus-within:ring-[#005A8C]'}>Cargar desde archivo<input type="file" accept=".json" className="sr-only" disabled={weekly.blocked} onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}}/></label>
   <span>La copia completa de «Excel y respaldo» también lo incluye.</span>
  </div>
 </div>;
}
