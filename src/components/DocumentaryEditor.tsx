import React,{useState} from 'react';
import type {AppState,SessionKind} from '../types/schedule';
import {previewDocumentaryPatch,type DocumentaryPatch} from '../engine/documentaryPatch';
import {resolveAttendance} from '../engine/attendance';
import {documentaryCsvPatch,ATTENDANCE_CSV_HEADER,PERIOD_CSV_HEADER} from '../engine/documentaryCsv';
const kinds:SessionKind[]=['normal','gran_grupo','desdoblado'];
const field='w-full border border-slate-300 rounded-lg p-2 text-sm bg-white';
const button='border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold bg-white';
function integer(s:string){if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s)))throw new Error('Introduce un entero no negativo');return Number(s);}
export function DocumentaryEditor({state,onApply}:{state:AppState;onApply:(candidate:AppState,base:AppState)=>void}){
 const [id,setId]=useState(state.subjects[0]?.id??'');const [kind,setKind]=useState<SessionKind>('normal');
 const [mode,setMode]=useState<'attendance'|'shared'|'periods'>('attendance');
 const [status,setStatus]=useState<'verified'|'estimated'|'unknown'>('estimated');const [count,setCount]=useState('');const [source,setSource]=useState('');
 const [members,setMembers]=useState<string[]>([]);const [unionId,setUnionId]=useState('');const [start,setStart]=useState('1');const [end,setEnd]=useState('15');
 const [periodId,setPeriodId]=useState('');const [counts,setCounts]=useState<Record<SessionKind,string>>({normal:'',gran_grupo:'',desdoblado:''});
 const [raw,setRaw]=useState(()=>JSON.stringify({academicYear:state.config.academicYear,attendance:[],shared:[],periods:[]},null,2));
 const [feedback,setFeedback]=useState('');const [preview,setPreview]=useState<{base:AppState;result:ReturnType<typeof previewDocumentaryPatch>}|null>(null);
 const sub=state.subjects.find(x=>x.id===id);const course=state.courses.find(x=>x.id===sub?.courseId);
 const periods=sub&&course?course.semesters[sub.semesterId].weekPeriods??[]:[];
 const peers=sub?.sharedOfferKey?state.subjects.filter(x=>x.sharedOfferKey===sub.sharedOfferKey&&x.semesterId===sub.semesterId&&x.courseId!==sub.courseId):[];
 const selectedPeriod=periods.find(p=>p.id===periodId);
 function updateRaw(s:string){setRaw(s);setPreview(null);setFeedback('');}
 function build(remove=false){try{
   if(!sub)throw new Error('Selecciona una oferta');
   const patch:DocumentaryPatch={academicYear:state.config.academicYear};
   if(!remove&&!source.trim())throw new Error('Indica la procedencia documental');
   if(mode==='attendance')patch.attendance=[{subjectId:sub.id,kind,record:remove?null:status==='unknown'?{status,source:source.trim()}:{status,count:integer(count),source:source.trim()}}];
   if(mode==='periods'){
     if(!selectedPeriod)throw new Error('Selecciona un periodo');
     patch.periods=[{subjectId:sub.id,periodId:selectedPeriod.id,record:remove?null:{academicYear:state.config.academicYear,courseId:sub.courseId,semesterId:sub.semesterId,periodId:selectedPeriod.id,startWeek:selectedPeriod.startWeek,endWeek:selectedPeriod.endWeek,counts:{normal:integer(counts.normal),gran_grupo:integer(counts.gran_grupo),desdoblado:integer(counts.desdoblado)},source:source.trim()}}];
   }
   if(mode==='shared'){
     const key=unionId.trim()||(!remove?`union-${crypto.randomUUID()}`:'');if(!key)throw new Error('Indica el identificador que quieres retirar');
     if(remove)patch.shared=[{id:key,record:null}];
     else{
       if(!sub.sharedOfferKey||!members.length)throw new Error('Selecciona las ofertas participantes');
       const offers=[sub,...peers.filter(x=>members.includes(x.id))];
       if(offers.length!==members.length+1)throw new Error('Selección de ofertas desactualizada');
       patch.shared=[{id:key,record:{id:key,academicYear:state.config.academicYear,semesterId:sub.semesterId,sharedOfferKey:sub.sharedOfferKey,kind,startWeek:integer(start),endWeek:integer(end),members:offers.map(x=>{const a=resolveAttendance(state.courses.find(c=>c.id===x.courseId),kind,x);if(a.status!=='verified'||a.count===null)throw new Error('Cada oferta necesita matrícula individual declarada verificada');return {subjectId:x.id,courseId:x.courseId,count:a.count,attendanceSource:a.source};}),uniqueCount:integer(count),source:source.trim()}}];
     }
   }
   updateRaw(JSON.stringify(patch,null,2));
 }catch(e){setFeedback(e instanceof Error?e.message:String(e));setPreview(null);}}
 function check(){try{const result=previewDocumentaryPatch(state,JSON.parse(raw));setPreview({base:state,result});setFeedback('Vista previa preparada. Los datos no se han modificado.');}catch(e){setFeedback(e instanceof Error?e.message:String(e));setPreview(null);}}
 return <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
 <h2 className="font-bold text-slate-900">Conciliación documental de matrícula y periodos</h2><p className="text-xs text-slate-600">Solo recuentos agregados y referencias documentales. No introduzcas datos personales. La declaración de verificación no autentica por sí misma la fuente.</p>
 <label className="block text-xs">Tipo de registro<select className={field} value={mode} onChange={e=>{setMode(e.target.value as typeof mode);setCount('');setSource('');}}><option value="attendance">Matrícula por oferta</option><option value="shared">Recuento conjunto</option><option value="periods">Requisitos por periodo</option></select></label>
 <label className="block text-xs">Oferta académica<select className={field} value={id} onChange={e=>{setId(e.target.value);setMembers([]);setPeriodId('');setCount('');setSource('');}}>{state.subjects.map(s=><option key={s.id} value={s.id}>{s.code??s.id} · {s.name} · {state.courses.find(c=>c.id===s.courseId)?.fullTitle??s.courseId} · {s.semesterId}</option>)}</select></label>
 {mode!=='periods'&&<label className="block text-xs">Modalidad<select className={field} value={kind} onChange={e=>{setKind(e.target.value as SessionKind);setCount('');}}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>}
 {mode==='attendance'&&<><p className="text-xs">Registro vigente: {sub?JSON.stringify(sub.attendanceByKind?.[kind]??resolveAttendance(course,kind,sub)):'—'}</p><label className="block text-xs">Estado<select className={field} value={status} onChange={e=>setStatus(e.target.value as typeof status)}><option value="estimated">Estimación</option><option value="verified">Declarada verificada</option><option value="unknown">Desconocida</option></select></label></>}
 {mode==='shared'&&<><label className="block text-xs">Identificador del recuento (vacío para crear)<input className={field} value={unionId} onChange={e=>setUnionId(e.target.value)}/></label><div className="max-h-40 overflow-auto space-y-1">{peers.map(p=><label key={p.id} className="flex gap-2 text-xs"><input type="checkbox" checked={members.includes(p.id)} onChange={e=>setMembers(e.target.checked?[...members,p.id]:members.filter(i=>i!==p.id))}/>{p.name} · {p.courseId}</label>)}</div><div className="grid grid-cols-2 gap-2"><label className="text-xs">Semana inicial<input className={field} inputMode="numeric" value={start} onChange={e=>setStart(e.target.value)}/></label><label className="text-xs">Semana final<input className={field} inputMode="numeric" value={end} onChange={e=>setEnd(e.target.value)}/></label></div><p className="text-xs break-all">IDs vigentes: {(state.sharedAttendance??[]).filter(r=>r.members.some(m=>m.subjectId===id)).map(r=>r.id).join(', ')||'ninguno'}</p></>}
 {mode==='periods'?<><label className="block text-xs">Periodo<select className={field} value={periodId} onChange={e=>setPeriodId(e.target.value)}><option value="">Selecciona…</option>{periods.map(p=><option key={p.id} value={p.id}>{p.weeksLabel} ({p.id})</option>)}</select></label><p className="text-xs">Registro vigente: {JSON.stringify(sub?.periodBlockRequirements?.find(r=>r.periodId===periodId)??null)}</p><div className="grid sm:grid-cols-3 gap-2">{kinds.map(k=><label className="text-xs" key={k}>{k}<input className={field} inputMode="numeric" value={counts[k]} onChange={e=>setCounts({...counts,[k]:e.target.value})}/></label>)}</div></>: (mode==='shared'||status!=='unknown')&&<label className="block text-xs">{mode==='shared'?'Estudiantes distintos':'Estudiantes por bloque'}<input className={field} inputMode="numeric" value={count} onChange={e=>setCount(e.target.value)}/></label>}
 <label className="block text-xs">Fuente documental<input className={field} value={source} onChange={e=>setSource(e.target.value)} placeholder="Documento y fecha"/></label>
 <div className="flex flex-wrap gap-2"><button className={button} type="button" onClick={()=>build()}>Preparar alta / modificación</button><button className={button} type="button" onClick={()=>build(true)}>Preparar retirada</button></div>
 <p className="text-xs text-slate-600">La preparación reemplaza el borrador JSON de abajo, no el estado activo. Para varias operaciones, edita o importa un parche documental JSON.</p>
 <label className="block text-xs">Importar parche JSON<input type="file" accept=".json,application/json" className="block max-w-full" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>1024*1024){setFeedback('El parche supera 1 MiB');setPreview(null);return;}try{updateRaw(await f.text());}catch{setFeedback('No se pudo leer el parche');setPreview(null);}}}/></label>
 <div className="space-y-2 border rounded p-3 text-xs"><p>Importación CSV documental R06: solo altas o modificaciones agregadas. No admite directamente las matrices observacionales de cotejo ni el recuento conjunto.</p><div className="flex flex-wrap gap-2">{[["Matrícula individual",ATTENDANCE_CSV_HEADER],["Periodos",PERIOD_CSV_HEADER]].map(([label,header])=><button type="button" className={button} key={label} onClick={()=>{const url=URL.createObjectURL(new Blob(['\uFEFF'+header+'\r\n'],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=label==='Periodos'?'R06_periodos.csv':'R06_matricula.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Plantilla {label}</button>)}</div><label className="block">Importar CSV documental<input type="file" accept=".csv,text/csv" className="block max-w-full" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setPreview(null);try{if(f.size>1024*1024)throw new Error('CSV superior a 1 MiB');updateRaw(JSON.stringify(documentaryCsvPatch(state,await f.text()),null,2));setFeedback('CSV convertido a borrador JSON. Valida y confirma antes de aplicar.');}catch(e){setFeedback(e instanceof Error?e.message:String(e));}}}/></label></div>
 <label className="block text-xs">Borrador de operaciones<textarea rows={8} className={field+' font-mono'} value={raw} onChange={e=>updateRaw(e.target.value)}/></label>
 <button className={button} type="button" onClick={check}>Validar y previsualizar</button>
 {feedback&&<p role="status" className="text-xs break-words">{feedback}</p>}
 {preview&&<div className="border rounded-lg p-3 space-y-2 text-xs"><p>Operaciones: {JSON.stringify(preview.result.counts)}. Las sesiones y los catálogos no documentales se conservan.</p>{preview.result.checks.map(r=><p key={r.semester}>{r.semester}: {r.violations.length} incumplimientos independientes; {r.unknownAttendanceSessions} sesiones sin matrícula; {r.estimatedAttendanceSessions} estimadas; {r.observedPeriodGroupsWithoutRequirement??0} grupos de periodo sin requisito.</p>)}<p>Admitir evidencias no equivale a validar ni publicar el horario.</p><button disabled={preview.base!==state} className={button+' disabled:opacity-40'} type="button" onClick={()=>{if(preview.base!==state)return;if(window.confirm('¿Aplicar exclusivamente las operaciones documentales al estado de trabajo?')){onApply(preview.result.candidate,preview.base);setPreview(null);setFeedback('Se solicitó la aplicación al estado de trabajo. Comprueba los avisos de almacenamiento.');}}}>Aplicar cambios documentales</button>{preview.base!==state&&<p>Estado modificado: vuelve a validar.</p>}</div>}
 </section>;
}
