import {useState} from 'react';
import type {AppState,SemesterId} from '../types/schedule';
import {compareSnapshots,decodeVersions,encodeVersions,MAX_VERSIONS,type DiffRow,type Version} from '../engine/versionHistory';
import type {WeeklyLedgers} from '../engine/weeklyLedger';
import type {VersionStore} from '../store/useVersions';
import {button,card,DataTable,download,Field,field,primary} from './weeklyShared';

const when=(iso:string)=>new Date(iso).toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'});

export function VersionsView({state,weekly,history,onRestore,notify}:{state:AppState;weekly:WeeklyLedgers;history:VersionStore;onRestore:(v:Version)=>void;notify:(m:string)=>void}){
 const [name,setName]=useState(''),[note,setNote]=useState(''),[before,setBefore]=useState(''),[after,setAfter]=useState('current'),[semester,setSemester]=useState<SemesterId>('S1');
 const [diff,setDiff]=useState<{basis:unknown[];rows:DiffRow[]}|null>(null);
 const {versions}=history;
 const basis=[state,weekly,versions,before,after,semester],shown=diff&&diff.basis.every((x,i)=>x===basis[i])?diff:null;
 const attempt=async(work:()=>Promise<void>)=>{try{await work();}catch(e){window.alert(e instanceof Error?e.message:String(e));}};
 const save=()=>attempt(async()=>{
  await history.add({id:`v-${crypto.randomUUID()}`,name:name.trim(),note:note.trim(),created:new Date().toISOString(),state:structuredClone(state),weekly:structuredClone(weekly)});
  setName('');setNote('');notify('Versión guardada en este navegador.');
 });
 const load=(file:File|undefined)=>attempt(async()=>{
  if(!file)return;
  const next=decodeVersions(await file.text());
  if(!window.confirm(`¿Sustituir las ${versions.length} versiones guardadas por las ${next.length} del archivo? El horario activo no cambia.`))return;
  await history.replaceAll(next);notify('Historial cargado.');
 });
 const compare=()=>{
  const a=versions.find(v=>v.id===before),b=after==='current'?{state,weekly}:versions.find(v=>v.id===after);
  if(!a||!b){window.alert('Elige la versión anterior y la posterior.');return;}
  setDiff({basis,rows:compareSnapshots(a,b,semester)});
 };
 return <div className="space-y-4">
  <section className={card}>
   <header><h2 className="text-xl font-semibold text-[#005A8C]">Historial de versiones</h2><p className="text-sm text-slate-600">Copias con nombre del horario completo, con sus incidencias y reservas. Se guardan en este navegador (máximo {MAX_VERSIONS}); descarga el historial para conservarlo fuera de él.</p></header>
   {history.error&&<p role="alert" className="text-sm text-amber-800">{history.error}</p>}
   <div className="grid gap-3 sm:grid-cols-2"><Field label="Nombre de la versión"><input className={field} maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></Field><Field label="Nota (opcional)"><input className={field} maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></Field></div>
   <div className="flex flex-wrap gap-2">
    <button type="button" className={primary} disabled={!history.ready||!name.trim()} onClick={()=>void save()}>Guardar versión</button>
    <button type="button" className={button} disabled={!versions.length} onClick={()=>download(encodeVersions(versions),'educ_historial_versiones.json')}>Descargar historial</button>
    <label className={button+' cursor-pointer focus-within:ring-2 focus-within:ring-[#005A8C]'}>Cargar historial<input type="file" accept=".json" className="sr-only" onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}}/></label>
   </div>
   {history.ready&&!versions.length&&<p className="text-xs text-slate-600">No hay versiones guardadas.</p>}
   {versions.map(v=><div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2 text-xs"><div><strong>{v.name}</strong><p className="text-slate-600">{when(v.created)} · {v.state.sessions.length} sesiones{v.note?` · ${v.note}`:''}</p></div><div className="flex gap-2"><button type="button" className={button} onClick={()=>onRestore(v)}>Recuperar</button><button type="button" className={button} onClick={()=>{if(window.confirm(`¿Eliminar la versión «${v.name}»? No se puede deshacer.`))void attempt(()=>history.remove(v.id));}}>Eliminar</button></div></div>)}
  </section>
  <section className={card}>
   <h3 className="font-semibold">Comparar</h3>
   <div className="grid gap-3 sm:grid-cols-3">
    <Field label="Versión anterior"><select className={field} value={before} onChange={e=>setBefore(e.target.value)}><option value="">Selecciona</option>{versions.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
    <Field label="Versión posterior"><select className={field} value={after} onChange={e=>setAfter(e.target.value)}><option value="current">Estado actual</option>{versions.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
    <Field label="Semestre"><select className={field} value={semester} onChange={e=>setSemester(e.target.value as SemesterId)}><option value="S1">Primero</option><option value="S2">Segundo</option></select></Field>
   </div>
   <button type="button" className={button} disabled={!before} onClick={compare}>Comparar</button>
   {shown&&<><p aria-live="polite" className="text-xs">{shown.rows.length} diferencias.{shown.rows.length>200?' Se muestran 200; la descarga las incluye todas.':''}</p>
    <DataTable label="Diferencias entre versiones" headers={['Tipo','Elemento','Cambio','Antes','Después']} rows={shown.rows.slice(0,200).map(r=>[r.type,r.label,r.change,r.before,r.after])}/>
    <button type="button" className={button} onClick={()=>download(JSON.stringify(shown.rows,null,2),'educ_comparacion_versiones.json')}>Descargar comparación</button></>}
  </section>
 </div>;
}
