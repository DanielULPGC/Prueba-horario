import {useMemo,useState} from 'react';
import type {AppState,DayId,ScheduledSession,SemesterId} from '../types/schedule';
import {DAY_LABELS} from '../types/schedule';
import {evaluateIncidents,suggestIncidentDestinations,type Incident} from '../engine/weeklyIncidents';
import {sessionInTeachingWeek} from '../engine/academicCalendar';
import {prepareEffectiveWeekDocument,scheduleDocumentCsv} from '../engine/scheduleDocuments';
import {ledgerErrors,ledgerStatus,semesterAnchor} from '../engine/weeklyLedger';
import type {WeeklyStore} from '../store/useWeeklyLedgers';
import {button,card,download,Field,field,LedgerBar,primary,SemesterWeek,weekOptions} from './weeklyShared';
import {currentWeek,weekLong,weekShort} from '../engine/teachingDates';

const kinds={cancel:'Suspensión',replace:'Sustitución docente',move:'Cambio puntual',recover:'Recuperación en otra semana'} as const;

export function IncidentsView({state,semester,onSemester,weekly,initialCourseId,notify}:{state:AppState;semester:SemesterId;onSemester:(s:SemesterId)=>void;weekly:WeeklyStore;initialCourseId:string;notify:(m:string)=>void}){
 const [week,setWeek]=useState(()=>currentWeek(state,semester)),[courseId,setCourseId]=useState(initialCourseId),[sessionId,setSessionId]=useState(''),[kind,setKind]=useState<Incident['kind']>('cancel');
 const [day,setDay]=useState<DayId>(state.config.activeDays[0]),[slotId,setSlotId]=useState(state.config.timeSlots[0]?.id??''),[roomId,setRoomId]=useState(''),[teacherId,setTeacherId]=useState(''),[recoveryWeek,setRecoveryWeek]=useState(2),[reason,setReason]=useState('');
 const [check,setCheck]=useState<{incident:Incident;basis:unknown[];errors:string[];warnings:string[]}|null>(null),[options,setOptions]=useState<Incident[]|null>(null);
 const ledger=weekly.ledgers[semester],status=ledgerStatus(state,semester,ledger),incidents=ledger?.incidents??[],reservations=ledger?.reservations??[];
 const course=state.courses.find(c=>c.id===courseId)??state.courses[0];
 const slotLabel=(id:string)=>state.config.timeSlots.find(t=>t.id===id)?.label??id;
 const describe=(s:ScheduledSession)=>`${DAY_LABELS[s.day]} ${slotLabel(s.slotId)} · ${state.subjects.find(x=>x.id===s.subjectId)?.name??s.subjectId} · ${state.rooms.find(r=>r.id===s.roomId)?.name??s.roomId} · ${state.professors.find(p=>p.id===s.professorId)?.name??'Sin docente'}`;
 const sessions=state.sessions.filter(s=>s.semesterId===semester&&s.courseId===course?.id&&sessionInTeachingWeek(state,s,week));
 const source=sessions.find(s=>s.id===sessionId);
 const projection=useMemo(()=>status==='stale'?null:evaluateIncidents(state,semester,week,incidents),[state,semester,week,ledger,status]);
 const rows=(projection?.rows??[]).filter(s=>s.courseId===course?.id),cancelled=(projection?.cancelled??[]).filter(s=>s.courseId===course?.id);
 const basis=[state,ledger,semester,week,sessionId,kind,day,slotId,roomId,teacherId,recoveryWeek,reason];
 const fresh=check&&check.basis.every((x,i)=>x===basis[i])?check:null;
 const draft=():Incident=>({id:`inc-${crypto.randomUUID()}`,semester,week,sessionId:source?.id??'',kind,reason:reason.trim(),...(kind==='replace'?{teacherId}:kind==='cancel'?{}:{day,slotId,roomId:roomId||source?.roomId,...(kind==='recover'?{recoveryWeek}:{})})});
 const verify=()=>{
  const incident=draft(),next=[...incidents,incident];
  const errors=!source?['Selecciona una sesión.']:!incident.reason?['Indica el motivo.']:ledgerErrors(state,semester,next,reservations);
  const warnings=errors.length?[]:evaluateIncidents(state,semester,kind==='recover'?recoveryWeek:week,next).warnings;
  setCheck({incident,basis,errors,warnings});
 };
 const register=()=>{
  if(!fresh||fresh.errors.length)return;
  const next=[...incidents,fresh.incident],errors=ledgerErrors(state,semester,next,reservations);
  if(errors.length){window.alert(errors.join('\n'));return;}
  if(weekly.setSemester(semester,{anchor:semesterAnchor(state,semester),incidents:next,reservations})){setCheck(null);setReason('');setOptions(null);notify('Incidencia registrada. El horario ordinario no cambia.');}
 };
 const remove=(id:string)=>{
  const next=incidents.filter(i=>i.id!==id),errors=ledgerErrors(state,semester,next,reservations);
  if(errors.length){window.alert('No se puede retirar:\n'+errors.join('\n'));return;}
  if(window.confirm('¿Retirar esta incidencia?')&&ledger)weekly.setSemester(semester,{...ledger,incidents:next});
 };
 const exportCsv=()=>{
  try{const doc=prepareEffectiveWeekDocument(state,semester,{type:'course',id:course.id},week,projection!.rows);download('﻿'+scheduleDocumentCsv(doc,'Semana excepcional'),`educ_${semester}_semana${week}.csv`,'text/csv;charset=utf-8');}
  catch(e){window.alert(e instanceof Error?e.message:String(e));}
 };
 return <div className="space-y-4">
  <section className={card+' no-print'}>
   <header><h2 className="text-xl font-semibold text-[#005A8C]">Incidencias semanales</h2><p className="text-sm text-slate-600">Suspensiones, sustituciones, cambios puntuales y recuperaciones de una semana concreta. Se anotan aparte y el horario ordinario no se modifica.</p></header>
   <LedgerBar state={state} semester={semester} weekly={weekly} notify={notify}/>
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <SemesterWeek state={state} semester={semester} onSemester={onSemester} week={week} onWeek={setWeek}/>
    <div className="sm:col-span-2"><Field label="Grupo"><select className={field} value={course?.id} onChange={e=>{setCourseId(e.target.value);setSessionId('');}}>{state.courses.filter(c=>c.semesters[semester].enabled).map(c=><option key={c.id} value={c.id}>{c.fullTitle}</option>)}</select></Field></div>
    <div className="sm:col-span-2"><Field label="Clase afectada"><select className={field} value={source?.id??''} onChange={e=>{const s=sessions.find(x=>x.id===e.target.value);setSessionId(e.target.value);setOptions(null);if(s){setDay(s.day);setSlotId(s.slotId);setRoomId(s.roomId);}}}><option value="">Selecciona una clase</option>{sessions.map(s=><option key={s.id} value={s.id}>{describe(s)}</option>)}</select></Field></div>
    <Field label="Tipo"><select className={field} value={kind} onChange={e=>{setKind(e.target.value as Incident['kind']);setOptions(null);}}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>
    <Field label="Motivo"><input className={field} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></Field>
    {kind==='replace'&&<div className="sm:col-span-2"><Field label="Docente sustituto"><select className={field} value={teacherId} onChange={e=>setTeacherId(e.target.value)}><option value="">Selecciona docente</option>{state.professors.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field></div>}
    {(kind==='move'||kind==='recover')&&<>
     {kind==='recover'&&<Field label="Semana de recuperación"><select className={field} value={recoveryWeek} onChange={e=>setRecoveryWeek(Number(e.target.value))}>{weekOptions(state,semester)}</select></Field>}
     <Field label="Nuevo día"><select className={field} value={day} onChange={e=>setDay(e.target.value as DayId)}>{state.config.activeDays.map(d=><option key={d} value={d}>{DAY_LABELS[d]}</option>)}</select></Field>
     <Field label="Nueva franja"><select className={field} value={slotId} onChange={e=>setSlotId(e.target.value)}>{state.config.timeSlots.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></Field>
     <Field label="Nueva aula"><select className={field} value={roomId||source?.roomId||''} onChange={e=>setRoomId(e.target.value)}>{state.rooms.map(r=><option key={r.id} value={r.id}>{r.name}{r.capacity ? ` · ${r.capacity} plazas` : ''}</option>)}</select></Field>
    </>}
   </div>
   <div className="flex flex-wrap gap-2">
    <button type="button" className={button} disabled={status==='stale'||weekly.blocked} onClick={verify}>Comprobar</button>
    {(kind==='move'||kind==='recover')&&<button type="button" className={button} disabled={!source||!reason.trim()||status==='stale'} onClick={()=>setOptions(suggestIncidentDestinations(state,semester,incidents,draft()).options)}>Proponer destinos en la misma aula</button>}
    <button type="button" className={primary} disabled={!fresh||!!fresh.errors.length} onClick={register}>Registrar incidencia</button>
   </div>
   {options&&<div className="flex flex-wrap gap-2" aria-live="polite">{options.length?options.map(o=><button key={`${o.day}-${o.slotId}`} type="button" className={button} onClick={()=>{setDay(o.day!);setSlotId(o.slotId!);setRoomId(o.roomId!);setOptions(null);}}>{DAY_LABELS[o.day!]} · {slotLabel(o.slotId!)}</button>):<p className="text-xs">No se encontraron destinos compatibles en esta búsqueda acotada.</p>}</div>}
   <div aria-live="polite">{fresh&&(fresh.errors.length?<ul className="list-disc pl-5 text-xs text-red-700">{fresh.errors.map(e=><li key={e}>{e}</li>)}</ul>:<div className="text-xs text-emerald-800"><p>Compatible con las restricciones comprobadas.</p>{fresh.warnings.map(w=><p key={w} className="text-amber-800">{w}</p>)}</div>)}</div>
  </section>
  <section className={card}>
   <h3 className="font-semibold">Horario de la semana {week}{weekLong(state,semester,week)&&` (${weekLong(state,semester,week)})`} · {semester} · {course?.fullTitle}</h3>
   <p className="text-xs text-slate-600">{state.config.facultyAcronym}. Borrador no publicado.</p>
   {!projection?<p className="text-sm text-amber-800">Revalida el registro para ver la semana.</p>:projection.errors.length?<p role="alert" className="text-sm text-red-700">{projection.errors.join(' · ')}</p>:<>
    <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{state.config.activeDays.map(d=><div key={d} className="rounded-lg border border-slate-200 p-2 text-xs"><strong>{DAY_LABELS[d]}</strong>
     {rows.filter(s=>s.day===d).sort((a,b)=>state.config.timeSlots.findIndex(t=>t.id===a.slotId)-state.config.timeSlots.findIndex(t=>t.id===b.slotId)).map(s=><p key={s.id} className="mt-1">{describe(s)}{s.id.startsWith('R21:')?<strong> · Recuperación</strong>:projection.affected.includes(s.id)?<strong> · Modificada</strong>:null}</p>)}
    </div>)}</div>
    {cancelled.map(s=><p key={s.id} className="text-xs text-red-700">No se imparte: {describe(s)}</p>)}
    <div className="no-print flex flex-wrap gap-2"><button type="button" className={button} onClick={()=>window.print()}>Imprimir la semana</button><button type="button" className={button} onClick={exportCsv}>Descargar CSV</button></div>
   </>}
  </section>
  <section className={card+' no-print'}>
   <h3 className="font-semibold">Incidencias anotadas en {semester} ({incidents.length})</h3>
   {!incidents.length&&<p className="text-xs text-slate-600">No hay incidencias registradas.</p>}
   {incidents.map(i=>{const s=state.sessions.find(x=>x.id===i.sessionId);return <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2 text-xs"><div><strong>{kinds[i.kind]} · semana {i.week}{weekShort(state,semester,i.week)&&` (${weekShort(state,semester,i.week)})`}{i.kind==='recover'&&i.recoveryWeek?` → ${i.recoveryWeek}${weekShort(state,semester,i.recoveryWeek)&&` (${weekShort(state,semester,i.recoveryWeek)})`}`:''}</strong><p>{s?describe(s):'La clase ya no existe'}</p><p className="text-slate-600">{i.reason}</p></div><button type="button" className={button} disabled={status==='stale'} onClick={()=>remove(i.id)}>Retirar</button></div>;})}
  </section>
 </div>;
}
