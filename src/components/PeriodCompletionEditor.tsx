import React,{useState,useRef,useEffect} from 'react';
import type {AppState} from '../types/schedule';
import type {PeriodCompletionResult} from '../engine/periodCompletion';
import {weeklyQuality} from '../engine/weeklyQuality';
import type {PeriodWorkerResponse} from '../engine/periodCompletionWorker';
export function PeriodCompletionEditor({state,onApply}:{state:AppState;onApply:(candidate:AppState,base:AppState)=>void}){
 const offers=state.subjects.filter(s=>s.periodBlockRequirements?.length);
 const [id,setId]=useState('');
 const [preview,setPreview]=useState<{base:AppState;result:PeriodCompletionResult}|null>(null);
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const worker=useRef<Worker|null>(null);
 const cancel=()=>{worker.current?.terminate();worker.current=null;setBusy(false);};
 useEffect(()=>()=>{worker.current?.terminate();},[]);
 function prepare(){cancel();setPreview(null);setError('');try{
   const w=new Worker(new URL('../engine/periodCompletionWorker.ts',import.meta.url),{type:'module'});worker.current=w;setBusy(true);
   w.onmessage=(event:MessageEvent<PeriodWorkerResponse>)=>{if(worker.current!==w)return;const d=event.data;if('result' in d)setPreview({base:state,result:d.result});else setError(d.error);cancel();};
   w.onerror=()=>{if(worker.current!==w)return;setError('No se pudo ejecutar el planificador de periodos');cancel();};
   w.postMessage({state,subjectId:id});
 }catch(e){setError(e instanceof Error?e.message:String(e));cancel();}}
 const r=preview?.result;
 const quality=React.useMemo(()=>{if(!r?.candidate||!preview)return null;const semester=preview.base.subjects.find(s=>s.id===id)?.semesterId;if(!semester)return null;try{return {before:weeklyQuality(preview.base,semester),after:weeklyQuality(r.candidate,semester)};}catch{return null;}},[r,preview,id]);
 return <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-3">
  <h2 className="text-sm font-bold text-slate-900">Completar periodos documentados (R07, borrador)</h2>
  <p className="text-xs text-slate-600">Añade bloques faltantes de una oferta o de su familia compartida con requisitos compatibles, sin modificar las sesiones existentes. No sustituye a la generación global ni acredita las fuentes.</p>
  <label className="block text-xs font-semibold">Oferta con requisitos documentales
   <select className="block w-full border rounded p-2 text-sm" value={id} disabled={busy} onChange={e=>{setId(e.target.value);setPreview(null);setError('');}}><option value="">Seleccionar oferta</option>{offers.map(s=><option key={s.id} value={s.id}>{s.name} — {s.courseId} — {s.semesterId}{s.sharedOfferKey?' (compartida: coordinación documental)':''}</option>)}</select>
  </label>
  <button type="button" className="border rounded px-3 py-2 text-sm" disabled={busy||!offers.some(s=>s.id===id)} onClick={prepare}>Preparar propuesta</button>{busy&&<button type="button" className="border rounded px-3 py-2 text-sm" onClick={cancel}>Cancelar búsqueda</button>}{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  {!offers.length&&<p className="text-xs text-slate-500">Sin requisitos documentados. Regístralos primero en Conciliación documental.</p>}
  {r&&<div role="status" className="space-y-2 text-sm"><p>{r.reason}</p><p>Bloques solicitados: {r.requested}; añadidos: {r.added}; intentos: {r.attempts}. Incidencias del validador independiente antes/después: {r.baselineErrors}/{r.finalErrors}.</p>{quality&&<p className="text-xs text-slate-600">Ocupación observada de aulas (minutos-semana): {quality.before.roomOccupiedMinutes} → {quality.after.roomOccupiedMinutes}. Huecos de grupos evaluables: {quality.before.gapMinutes} → {quality.after.gapMinutes} min; turnos excluidos por ambigüedad: {quality.before.excludedGroupShifts} → {quality.after.excludedGroupShifts}. No se comparan como mejoras al añadir cobertura.</p>}{r.unassignedAdded>0&&<p className="text-amber-700">{r.unassignedAdded} bloques nuevos sin docente asignado. No publicable como horario validado.</p>}{preview.base!==state&&<p className="text-amber-700">Estado modificado: vuelve a preparar la propuesta.</p>}{r.status==='COMPLETE'&&r.candidate&&<><ul className="text-xs space-y-1">{r.candidate.sessions.slice(preview.base.sessions.length).map(s=><li key={s.id}>{s.subjectId} · {s.periodId} · {s.kind} · {s.day} · {s.slotId} · {s.roomId}</li>)}</ul><button type="button" className="border rounded px-3 py-2 text-sm" disabled={preview.base!==state} onClick={()=>{if(preview.base===state&&r.candidate&&window.confirm('Añadir los bloques al borrador conservando las sesiones existentes. ¿Continuar?')){onApply(r.candidate,preview.base);setPreview(null);}}}>Aplicar al borrador</button></>}</div>}
 </section>;
}
