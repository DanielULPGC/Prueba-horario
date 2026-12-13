import {RelocationAssistant} from './RelocationAssistant';
import {validateScheduleIndependently} from '../engine/independentValidator';
import {relocationCanApply} from '../engine/sessionRelocation';
import {useState,useMemo} from 'react';
import type {AppState, ScheduledSession} from '../types/schedule';
import {DAY_LABELS} from '../types/schedule';
import {draftCanApply,draftCapacityEstimateOnly,draftCapacityGroups,draftGroups,weeklyDraftRows,type GenerationDraft} from '../engine/generationDraft';

type Destination='subjects'|'rooms'|'data'|'degrees';
export function GenerationDraftPanel({draft,current,onApply,onNavigate}:{draft:GenerationDraft;current:AppState;onApply:()=>void;onNavigate:(section:Destination)=>void}){
 const groups=useMemo(()=>draftGroups(draft),[draft]);
 const [edited,setEdited]=useState<{draft:GenerationDraft;state:AppState}|null>(null);
 const working=edited?.draft===draft?edited.state:draft.candidate;
 const changed=working!==draft.candidate;
 const [selected,setSelected]=useState(draft.options.courseId);
 const [week,setWeek]=useState(1);
 const [capacityQuery,setCapacityQuery]=useState('');
 const [view,setView]=useState<'compare'|'candidate'|'capacity'>('compare');
 const group=groups.includes(selected)?selected:groups[0]??'';
 const base=draft.base,semester=draft.options.semesterId;
 const old=weeklyDraftRows(base,semester,group,week),next=weeklyDraftRows(working,semester,group,week);
 const capacities=useMemo(()=>draftCapacityGroups(draft),[draft]);
 const stale=base!==current,allowed=!changed&&draftCanApply(draft,current);
 const estimateOnly=useMemo(()=>changed||allowed?null:draftCapacityEstimateOnly(draft,current),[draft,current,changed,allowed]);
 const subjects=new Map(base.subjects.map(s=>[s.id,s])),rooms=new Map(base.rooms.map(r=>[r.id,r])),slots=new Map(base.config.timeSlots.map(s=>[s.id,s.label]));
 const strict=useMemo(()=>changed?validateScheduleIndependently(working,semester):draft.strict,[changed,working,semester,draft.strict]);
 const violations=strict?.violations??[];
 const flagged=new Set(violations.flatMap(v=>v.sessionIds));
 const filteredCapacities=capacities.filter(c=>c.subjectIds.some(id=>`${subjects.get(id)?.name??id} ${base.courses.find(g=>g.id===subjects.get(id)?.courseId)?.fullTitle??''}`.toLocaleLowerCase('es').includes(capacityQuery.toLocaleLowerCase('es').trim())));
 const groupIssues=draft.result.report.issues.filter(i=>subjects.get(i.subjectId)?.courseId===group);
 const capacityViolations=violations.filter(v=>v.code.startsWith('CAPACITY_')).length;
 const renderRows=(items:ScheduledSession[],candidate:boolean)=> <div className="space-y-2">{base.config.activeDays.map(day=>{
  const rows=items.filter(s=>s.day===day);return <div key={day} className="border border-slate-200 rounded-lg p-2"><h4 className="text-[11px] font-bold text-slate-600 mb-1">{DAY_LABELS[day]}</h4>{rows.length===0?<p className="text-xs text-slate-500">Sin sesiones</p>:rows.map(s=><div key={s.id} className={`p-2 mb-1 rounded text-xs ${candidate&&flagged.has(s.id)?'bg-amber-50 border border-amber-300':'bg-slate-50'}`}><div className="font-semibold">{slots.get(s.slotId)??s.slotId} · {rooms.get(s.roomId)?.shortName??s.roomId}</div><div>{subjects.get(s.subjectId)?.name??s.subjectId}</div><div className="text-[11px] text-slate-600">{s.kind==='gran_grupo'?'Gran grupo':s.kind==='desdoblado'?'Desdoblamiento':'Ordinaria'}{s.locked?' · Fijada':''}{s.sharedOfferKey?' · Compartida':''}{candidate&&flagged.has(s.id)?' · Revisar restricción':''}</div>{candidate&&flagged.has(s.id)&&<details className="mt-1 text-[11px]"><summary className="cursor-pointer">Ver incidencia</summary>{violations.filter(v=>v.sessionIds.includes(s.id)).map((v,i)=><p key={i}>{v.detail}</p>)}</details>}</div>)}</div>;
 })}</div>;
 return <section className="border border-slate-200 rounded-xl p-3 space-y-3" aria-label="Vista previa del horario propuesto">
 <div><h3 className="font-bold text-sm text-slate-900">Mesa de trabajo · propuesta de horario</h3><p className="text-xs text-slate-600">{draft.result.report.scopeLabel} · {draft.result.report.totalPlaced}/{draft.result.report.totalRequested} bloques colocados. El horario actual no cambia hasta confirmar una propuesta admisible.</p></div>
 <div role="status" className={`rounded-lg p-2 text-xs ${allowed?'bg-emerald-50 text-emerald-900':'bg-amber-50 text-amber-950'}`}>
 {stale&&<p className="font-semibold">El horario o los catálogos han cambiado: genera de nuevo antes de aplicar.</p>}
 {allowed?<p>Propuesta admisible según los controles configurados. Revisa antes de aplicar.</p>:<><p className="font-semibold">Borrador de trabajo · no aplicable</p>{draft.reasons.map(r=><p key={r}>{r}</p>)}</>}
 {changed&&<p>Ensayo manual editado: no se aplica al horario vigente. Los datos del informe de generación describen la propuesta inicial.</p>}<p className="mt-1">Control estricto: {strict?`${violations.length} hallazgos, ${capacityViolations} de capacidad; ${strict.unassignedProfessorSessions} sesiones sin docente.`:'No evaluable.'} Incluye estimaciones cuando no hay matrícula acreditada.</p></div>
 <div className="flex flex-wrap gap-2">{([['compare','Comparar semana'],['candidate','Solo propuesta'],['capacity','Resolver aforos']] as const).map(([v,label])=><button type="button" key={v} aria-pressed={view===v} onClick={()=>setView(v)} className={`rounded border px-3 py-2 text-xs ${view===v?'bg-[#005A8C] text-white':'bg-white text-slate-700 border-slate-300'}`}>{label}{v==='capacity'?` (${capacities.length})`:''}</button>)}</div>
 {view==='capacity'?<div className="space-y-2"><p className="text-xs text-slate-600">Déficits del dominio inicial, agrupados por ofertas y modalidad. Las aulas indicadas son compatibles con el modelo, no necesariamente libres; no se modifica la matrícula ni la capacidad.</p>
 <label className="block text-xs">Filtrar por asignatura o grupo<input value={capacityQuery} onChange={e=>setCapacityQuery(e.target.value)} placeholder="Ej. Educación Primaria" className="block w-full border rounded p-2 mt-1" /></label>{filteredCapacities.length===0?<p className="text-xs">No hay déficits que coincidan con el filtro. Comprueba los demás conflictos.</p>:filteredCapacities.map((c,i)=><div key={i} className="border rounded p-2 text-xs space-y-1"><p className="font-semibold">{c.subjectIds.map(id=>`${subjects.get(id)?.name??id} (${base.courses.find(g=>g.id===subjects.get(id)?.courseId)?.fullTitle??''})`).join(' / ')}</p><p>{c.kind} · {c.blocks} bloques académicos afectados · {c.tasks} tareas físicas</p><p className="font-semibold text-amber-900">{c.unknown?'Componente conocido':c.estimated?'Matrícula estimada':'Matrícula declarada verificada'}: {c.required} · máximo compatible: {c.maximum} · déficit: {c.required-(c.maximum??0)} plazas</p><p>Aulas de mayor capacidad del dominio: {c.roomIds.map(id=>rooms.get(id)).filter(r=>r?.capacity===c.maximum).map(r=>r?.name).join(', ')||'Sin identificación'}</p></div>)}
 <div className="flex flex-wrap gap-2"><button type="button" className="underline text-[#005A8C] text-xs" onClick={()=>onNavigate('data')}>Revisar matrícula documentada</button><button type="button" className="underline text-[#005A8C] text-xs" onClick={()=>onNavigate('rooms')}>Revisar catálogo de aulas</button><button type="button" className="underline text-[#005A8C] text-xs" onClick={()=>onNavigate('degrees')}>Revisar grupos</button><button type="button" className="underline text-[#005A8C] text-xs" onClick={()=>onNavigate('subjects')}>Revisar asignaturas</button></div></div>:<>
 <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2"><label className="text-xs font-medium">Grupo<select className="block w-full border rounded p-2 mt-1 text-xs" value={group} onChange={e=>setSelected(e.target.value)}>{groups.map(id=><option key={id} value={id}>{base.courses.find(c=>c.id===id)?.fullTitle??id}</option>)}</select></label><label className="text-xs font-medium">Semana<select className="block w-full border rounded p-2 mt-1 text-xs" value={week} onChange={e=>setWeek(Number(e.target.value))}>{Array.from({length:15},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label></div>
 {groupIssues.length>0&&<div className="rounded bg-amber-50 p-2 text-xs"><strong>Asignaturas pendientes del grupo (no solo de esta semana)</strong>{groupIssues.map(i=><p key={i.subjectId}>{i.subjectName}: {i.missingSessions} bloques.</p>)}</div>}
 <p className="text-[11px] text-slate-600">Semana del modelo lectivo (no ajustada por festivos). Se excluyen sesiones con periodo no identificable; los avisos estrictos pueden corresponder a otras semanas.</p>
 <div className={`grid grid-cols-1 gap-3 ${view==='compare'?'sm:grid-cols-2':''}`}>{view==='compare'&&<div><h4 className="font-semibold text-xs mb-1">Horario de partida · {old.length} registros</h4>{renderRows(old,false)}</div>}<div><h4 className="font-semibold text-xs mb-1">Propuesta · {next.length} registros</h4>{renderRows(next,true)}</div></div></>}
 <PendingReasons draft={draft}/>
 <details className="border rounded-lg p-3"><summary className="cursor-pointer text-xs font-semibold text-[#005A8C]">Editar propuesta y buscar alternativas</summary><div className="mt-2"><RelocationAssistant key={group+'-'+week} state={working} rows={next} canMove={p=>!stale&&p.ids.every(id=>{const s=working.sessions.find(s=>s.id===id);return !!s&&(draft.options.scope==='faculty'||(draft.options.scope==='degree'&&s.degreeId===draft.options.degreeId)||(draft.options.scope==='course'&&s.courseId===draft.options.courseId));})} onCommit={p=>{if(relocationCanApply(p,working)&&!stale)setEdited({draft,state:{...working,sessions:p.sessions}});}}/>{changed&&<div className="flex flex-wrap gap-3 mt-2"><button type="button" className="text-xs underline" onClick={()=>setEdited(null)}>Restablecer propuesta inicial</button><button type="button" className="text-xs underline" onClick={()=>{const blob=new Blob([JSON.stringify({format:'educ-relocation-workbench-v1',status:'DRAFT_NOT_RESTORABLE',semester,sessions:working.sessions},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='educ_ensayo_reubicacion.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Descargar ensayo de trabajo</button></div>}</div></details>
 <div className="flex justify-end"><button type="button" disabled={!allowed&&!estimateOnly} onClick={onApply} className="rounded-lg bg-[#005A8C] text-white px-3 py-2 text-xs font-semibold disabled:opacity-40">{estimateOnly?'Aplicar con avisos de aforo estimado':'Aplicar propuesta revisada'}</button></div></section>;
}

const REASONS:Record<string,string>={
 NO_COMMON_TIME:'No hay un día y franja que sirva a todos los grupos vinculados.',
 NO_COMMON_ROOM:'Ningún aula sirve a la vez a todos los grupos vinculados.',
 NO_CAPACITY:'Ningún aula compatible tiene aforo suficiente.',
 FIXED_MIRROR_INCOMPATIBLE:'Choca con una clase ya fijada de un grupo vinculado.',
 NO_POLICY_POSITION:'Las reservas o las aulas excluidas no dejan hueco.',
 NO_DIRECT_POSITION:'Todos los huecos posibles están ocupados.',
 DIRECT_SCREEN_POSITION:'Queda algún hueco: prueba a colocarla a mano o con otra alternativa.',
 PARTIAL_ATOMIC_TASK:'Solo se ha colocado una parte del bloque vinculado.',
};
function PendingReasons({draft}:{draft:GenerationDraft}){
 const tasks=draft.result.report.pendingTasks??[];
 if(!tasks.length)return null;
 const subjects=new Map(draft.base.subjects.map(s=>[s.id,s])),courses=new Map(draft.base.courses.map(c=>[c.id,c.fullTitle]));
 const unique=(v:string[])=>[...new Set(v)];
 const rows=new Map<string,{names:string;groups:string;why:string;blocks:number}>();
 for(const t of tasks){
  const members=t.missingSubjectIds.map(id=>subjects.get(id));
  const names=unique(members.map((s,i)=>s?.name??t.missingSubjectIds[i])).join(' / ');
  const groups=unique(members.map(s=>s?courses.get(s.courseId)??'':'')).join(' y ');
  const why=(REASONS[t.reason]??t.reason)+(t.reason==='NO_CAPACITY'?` Se estiman ${t.estimatedAttendance} estudiantes y el aula mayor admite ${t.maxCompatibleCapacity??0}.`:'');
  const key=JSON.stringify([names,groups,why]);
  const row=rows.get(key)??{names,groups,why,blocks:0};row.blocks++;rows.set(key,row);
 }
 return <details className="border border-amber-300 bg-amber-50 rounded-lg p-3">
  <summary className="cursor-pointer text-xs font-semibold text-amber-950">Por qué {tasks.length===1?'queda 1 bloque':`quedan ${tasks.length} bloques`} sin colocar</summary>
  <ul className="mt-2 space-y-2 max-h-64 overflow-y-auto" tabIndex={0} aria-label="Bloques sin colocar">{[...rows.entries()].map(([key,r])=><li key={key} className="text-xs text-slate-800">
   <p className="font-semibold">{r.names}{r.blocks>1?` (${r.blocks} bloques)`:''}</p>
   <p className="text-slate-600">{r.groups}</p>
   <p>{r.why}</p>
  </li>)}</ul>
 </details>;
}
