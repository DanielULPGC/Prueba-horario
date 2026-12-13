import React,{useState} from 'react';
import type {AppState,SessionKind} from '../types/schedule';
import {previewDocumentaryPatch,type DocumentaryPatch} from '../engine/documentaryPatch';
import {documentaryCsvPatch,PERIOD_CSV_HEADER} from '../engine/documentaryCsv';
const kinds:SessionKind[]=['normal','gran_grupo','desdoblado'];
const field='w-full border border-slate-300 rounded-lg p-2 text-sm bg-white';
const button='border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold bg-white';
function integer(s:string){if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s)))throw new Error('Introduce un entero no negativo');return Number(s);}
export function DocumentaryEditor({state,onApply}:{state:AppState;onApply:(candidate:AppState,base:AppState)=>void}){
 const [id,setId]=useState(state.subjects[0]?.id??'');const [source,setSource]=useState('');
 const [periodId,setPeriodId]=useState('');const [counts,setCounts]=useState<Record<SessionKind,string>>({normal:'',gran_grupo:'',desdoblado:''});
 const [raw,setRaw]=useState(()=>JSON.stringify({academicYear:state.config.academicYear,periods:[]},null,2));
 const [feedback,setFeedback]=useState('');const [preview,setPreview]=useState<{base:AppState;result:ReturnType<typeof previewDocumentaryPatch>}|null>(null);
 const sub=state.subjects.find(x=>x.id===id);const course=state.courses.find(x=>x.id===sub?.courseId);
 const periods=sub&&course?course.semesters[sub.semesterId].weekPeriods??[]:[];
 const selectedPeriod=periods.find(p=>p.id===periodId);
 function updateRaw(s:string){setRaw(s);setPreview(null);setFeedback('');}
 function build(remove=false){try{
   if(!sub)throw new Error('Selecciona una oferta');
   const patch:DocumentaryPatch={academicYear:state.config.academicYear};
   if(!remove&&!source.trim())throw new Error('Indica la procedencia documental');
   if(!selectedPeriod)throw new Error('Selecciona un periodo');
   patch.periods=[{subjectId:sub.id,periodId:selectedPeriod.id,record:remove?null:{academicYear:state.config.academicYear,courseId:sub.courseId,semesterId:sub.semesterId,periodId:selectedPeriod.id,startWeek:selectedPeriod.startWeek,endWeek:selectedPeriod.endWeek,counts:{normal:integer(counts.normal),gran_grupo:integer(counts.gran_grupo),desdoblado:integer(counts.desdoblado)},source:source.trim()}}];
   updateRaw(JSON.stringify(patch,null,2));
 }catch(e){setFeedback(e instanceof Error?e.message:String(e));setPreview(null);}}
 function check(){try{const result=previewDocumentaryPatch(state,JSON.parse(raw));setPreview({base:state,result});setFeedback('Vista previa preparada. Los datos no se han modificado.');}catch(e){setFeedback(e instanceof Error?e.message:String(e));setPreview(null);}}
 return <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
 <h2 className="font-bold text-slate-900">Clases previstas por tramo de semanas</h2><p className="text-xs text-slate-600">Permite anotar cuántas clases debe tener una asignatura en cada tramo de semanas, con su documento de origen, para que la aplicación avise si faltan o sobran. No introduzca datos personales.</p>
 <label className="block text-xs">Asignatura<select className={field} value={id} onChange={e=>{setId(e.target.value);setPeriodId('');setSource('');}}>{state.subjects.map(s=><option key={s.id} value={s.id}>{s.code??s.id} · {s.name} · {state.courses.find(c=>c.id===s.courseId)?.fullTitle??s.courseId} · {s.semesterId}</option>)}</select></label>
 <label className="block text-xs">Tramo<select className={field} value={periodId} onChange={e=>setPeriodId(e.target.value)}><option value="">Selecciona…</option>{periods.map(p=><option key={p.id} value={p.id}>{p.weeksLabel}</option>)}</select></label>{periods.length===0&&<p className="text-xs">Esta asignatura se imparte sin tramos diferenciados; no requiere este registro.</p>}<p className="text-xs">Registro vigente: {(()=>{const r=sub?.periodBlockRequirements?.find(r=>r.periodId===periodId);return r?`${r.counts.normal} ordinarias, ${r.counts.gran_grupo} de gran grupo, ${r.counts.desdoblado} de desdoblamiento (${r.source})`:'ninguno';})()}</p><div className="grid sm:grid-cols-3 gap-2">{kinds.map(k=><label className="text-xs" key={k}>{k==='normal'?'Ordinarias':k==='gran_grupo'?'Gran grupo':'Desdoblamiento'}<input className={field} inputMode="numeric" value={counts[k]} onChange={e=>setCounts({...counts,[k]:e.target.value})}/></label>)}</div>
 <label className="block text-xs">Fuente documental<input className={field} value={source} onChange={e=>setSource(e.target.value)} placeholder="Documento y fecha"/></label>
 <div className="flex flex-wrap gap-2"><button className={button} type="button" onClick={()=>build()}>Preparar alta / modificación</button><button className={button} type="button" onClick={()=>build(true)}>Preparar retirada</button></div>
 <p className="text-xs text-slate-600">La preparación reemplaza el borrador JSON de abajo, no el estado activo. Para varias operaciones, edita o importa un parche documental JSON.</p>
 <label className="block text-xs">Importar parche JSON<input type="file" accept=".json,application/json" className="block max-w-full" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>1024*1024){setFeedback('El parche supera 1 MiB');setPreview(null);return;}try{updateRaw(await f.text());}catch{setFeedback('No se pudo leer el parche');setPreview(null);}}}/></label>
 <div className="space-y-2 border rounded p-3 text-xs"><p>Importación CSV: solo altas o modificaciones de clases por tramo.</p><div className="flex flex-wrap gap-2">{[["Periodos",PERIOD_CSV_HEADER]].map(([label,header])=><button type="button" className={button} key={label} onClick={()=>{const url=URL.createObjectURL(new Blob(['\uFEFF'+header+'\r\n'],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='R06_periodos.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Plantilla {label}</button>)}</div><label className="block">Importar CSV documental<input type="file" accept=".csv,text/csv" className="block max-w-full" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setPreview(null);try{if(f.size>1024*1024)throw new Error('CSV superior a 1 MiB');updateRaw(JSON.stringify(documentaryCsvPatch(state,await f.text()),null,2));setFeedback('CSV convertido a borrador JSON. Valida y confirma antes de aplicar.');}catch(e){setFeedback(e instanceof Error?e.message:String(e));}}}/></label></div>
 <label className="block text-xs">Borrador de operaciones<textarea rows={8} className={field+' font-mono'} value={raw} onChange={e=>updateRaw(e.target.value)}/></label>
 <button className={button} type="button" onClick={check}>Validar y previsualizar</button>
 {feedback&&<p role="status" className="text-xs break-words">{feedback}</p>}
 {preview&&<div className="border rounded-lg p-3 space-y-2 text-xs"><p>Operaciones: {JSON.stringify(preview.result.counts)}. Las sesiones y los catálogos no documentales se conservan.</p>{preview.result.checks.map(r=><p key={r.semester}>{r.semester}: {r.violations.length} incidencias; {r.observedPeriodGroupsWithoutRequirement??0} grupos de periodo sin requisito.</p>)}<p>Admitir evidencias no equivale a validar ni publicar el horario.</p><button disabled={preview.base!==state} className={button+' disabled:opacity-40'} type="button" onClick={()=>{if(preview.base!==state)return;if(window.confirm('¿Aplicar exclusivamente las operaciones documentales al estado de trabajo?')){onApply(preview.result.candidate,preview.base);setPreview(null);setFeedback('Se solicitó la aplicación al estado de trabajo. Comprueba los avisos de almacenamiento.');}}}>Aplicar cambios documentales</button>{preview.base!==state&&<p>Estado modificado: vuelve a validar.</p>}</div>}
 </section>;
}
