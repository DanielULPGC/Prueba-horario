import {useEffect,useRef,useState} from 'react';
import {Upload} from 'lucide-react';
import type {AppState} from '../types/schedule';
import {readWorkbook} from '../utils/readWorkbook';
import writeXlsxFile from 'write-excel-file/browser';
import {TEACHER_HEADERS,previewTeacherImport,teacherImportCanApply,teamTemplateRows,type TeacherTable,type TeacherImportPreview} from '../engine/teacherImport';

function save(name:string,blob:Blob){
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const saveHeader=(name:string,header:readonly string[])=>save(name,new Blob(['﻿'+header.join(';')+'\r\n'],{type:'text/csv;charset=utf-8'}));

const ADVANCED:Record<keyof typeof TEACHER_HEADERS,string>={teachers:'docentes',assignments:'encargo',availability:'disponibilidad'};
const button='border border-slate-300 rounded-lg px-3 py-2 bg-white';

export function TeacherImportPanel({state,onCommit,incoming,onIncomingRead,canUndo,onUndo,onClearAll}:{state:AppState;onCommit:(p:TeacherImportPreview)=>boolean|void;incoming?:File|null;onIncomingRead?:()=>void;canUndo?:boolean;onUndo?:()=>void;onClearAll?:()=>void}){
  const picker=useRef<HTMLInputElement>(null);
  const [fileNames,setFileNames]=useState(''),[preview,setPreview]=useState<TeacherImportPreview|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[degree,setDegree]=useState('');
  const [done,setDone]=useState('');

  async function template(){
    setError('');
    try{
      const data=teamTemplateRows(state,degree||undefined).map(r=>r.map(value=>({type:String,value})));
      const widths=[22,12,50,34,10,30,14,14,22];
      const blob=await writeXlsxFile([{sheet:'Equipos docentes',data,columns:widths.map(width=>({width}))}]).toBlob();
      save('plantilla_equipos_docentes.xlsx',blob);
    }catch(e){setError(e instanceof Error?e.message:String(e));}
  }

  async function run(selected:File[]){
    if(!selected.length)return;
    setBusy(true);setError('');setDone('');setPreview(null);setFileNames(selected.map(f=>f.name).join(', '));
    try{
      if(selected.length>10)throw Error('Seleccione como máximo 10 archivos a la vez.');
      // Un Word con logotipos o imágenes pesa mucho más que sus datos: solo se lee su texto.
      const tooBig=selected.find(f=>f.size>(/\.docx$/i.test(f.name)?25:1)*1024*1024);
      if(tooBig)throw Error(`${tooBig.name}: pesa demasiado (${/\.docx$/i.test(tooBig.name)?'máximo 25 MiB en Word':'máximo 1 MiB'}).`);
      const tables:TeacherTable[]=[];
      for(const file of selected)for(const sheet of await readWorkbook(file))tables.push({name:`${file.name} · ${sheet.sheet}`,rows:sheet.data});
      setPreview(previewTeacherImport(state,tables));
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }

  // Archivo recibido desde «Excel y respaldo»: se previsualiza aquí directamente.
  useEffect(()=>{
    if(!incoming)return;
    void run([incoming]);onIncomingRead?.();
  },[incoming]); // eslint-disable-line react-hooks/exhaustive-deps

  const skipped=preview?.errors.length??0;
  return <section className="bg-white border rounded-xl p-4 mb-4 space-y-3">
    <h2 className="font-bold text-lg">Importación masiva del profesorado</h2>
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="inline-flex items-center gap-2 min-h-11 bg-sky-800 text-white font-semibold rounded-lg px-4 py-2 disabled:opacity-40" disabled={busy} onClick={()=>picker.current?.click()}>
        <Upload className="w-4 h-4" aria-hidden="true"/>{busy?'Comprobando…':'Subir listado de profesorado'}
      </button>
      <input ref={picker} type="file" multiple accept=".xls,.xlsx,.csv,.docx" className="hidden" aria-label="Archivos de profesorado"
        onChange={e=>{const selected=Array.from(e.target.files??[]);e.target.value='';void run(selected);}}/>
      <span className="text-sm text-slate-600 min-w-0 break-all">{fileNames||'Listado oficial (.xls), plantilla (.xlsx, .csv) o tabla en Word (.docx). Puede elegir varios.'}</span>
    </div>
    <p className="text-sm text-slate-600">En Word, los datos deben ir en una <strong>tabla con fila de encabezado</strong> (por ejemplo: código, asignatura, grupo, semestre, docente). Se leen solo las tablas; el texto suelto, las imágenes y las macros se ignoran o se rechazan.</p>
    <p className="text-sm">Se muestra una vista previa; no se cambia nada hasta pulsar <strong>Importar</strong>.</p>
    <details className="text-sm"><summary className="cursor-pointer">Sin listado oficial: rellenar la plantilla</summary><ol className="list-decimal pl-5 space-y-1 my-2">
      <li>Descargue la plantilla: ya contiene todas las asignaturas.</li>
      <li>Escriba el nombre en la columna <strong>docente</strong>. Para un <strong>equipo docente</strong>, repita la fila o separe los nombres con «/». Escriba «coordinación» en <strong>rol</strong> solo si procede.</li>
      <li>Si cada persona imparte una parte, indique «gran grupo» o «desdoble» en <strong>modalidad</strong>. Las filas sin nombre (o con «Por asignar», «Pendiente»…) no cambian nada ni dan error.</li>
    </ol>
    <div className="flex flex-wrap items-end gap-2">
      <label className="block text-sm">Titulación
        <select className="block border border-slate-300 rounded-lg px-2 py-2 bg-white" value={degree} onChange={e=>setDegree(e.target.value)}>
          <option value="">Todas</option>
          {state.degrees.map(d=><option key={d.id} value={d.id}>{d.shortName}</option>)}
        </select>
      </label>
      <button type="button" className={button} onClick={template}>Descargar plantilla (Excel)</button>
    </div>
    </details>
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    {done&&<p role="status" className="text-sm font-semibold text-emerald-800">{done} Si fue un error, use «Deshacer» en la barra superior o en el aviso.</p>}
    {preview&&<div aria-live="polite" className="space-y-2">
      <p className="font-semibold">Filas con datos: {preview.rows} · Docentes nuevos: {preview.newTeachers} · Asignaturas: {preview.assignments.length} · Sesiones con docente: {preview.changedSessions} · Franjas de disponibilidad: {preview.newAvailability}</p>
      {skipped>0&&<div className="text-red-700 text-sm"><p className="font-semibold">{skipped} {skipped===1?'fila con error, que no se importa':'filas con error, que no se importan'}:</p>{preview.errors.slice(0,100).map((x,i)=><p key={i}>{x}</p>)}</div>}
      {preview.warnings.length>0&&<details className="text-sm" open={preview.warnings.length<6}><summary className="cursor-pointer">{preview.warnings.length} {preview.warnings.length===1?'aviso (no impide importar)':'avisos (no impiden importar)'}</summary>{preview.warnings.slice(0,100).map((x,i)=><p key={i}>{x}</p>)}</details>}
      {preview.withoutTeacher.length>0&&<details className="text-sm" open={preview.withoutTeacher.length<6}><summary className="cursor-pointer">{preview.withoutTeacher.length} {preview.withoutTeacher.length===1?'asignatura sin docente en el fichero':'asignaturas sin docente en el fichero'} (no es un error: se dejan como están)</summary>
        <ul className="list-disc pl-5">{preview.withoutTeacher.slice(0,100).map(x=><li key={x}>{x}</li>)}</ul>
        {preview.withoutTeacher.length>100&&<p className="text-xs">Se muestran 100 de {preview.withoutTeacher.length}.</p>}
      </details>}
      {preview.candidate===preview.base&&!skipped&&preview.rows>0&&<p className="text-sm font-semibold">No hay nada nuevo que importar: este profesorado ya está registrado.</p>}
      <button type="button" className="bg-sky-800 text-white rounded-lg px-3 py-2 disabled:opacity-40" disabled={!teacherImportCanApply(preview,state)} onClick={()=>{if(confirm(skipped?`¿Importar lo correcto y omitir ${skipped} filas con error?`:'¿Importar el profesorado?')){if(onCommit(preview)!==false){setDone(`Importado: ${preview.newTeachers} docentes nuevos y ${preview.assignments.length} asignaturas con profesorado.`);setPreview(null);}}}}>Importar</button>
      {preview.newTeacherNames.length>0&&<details className="text-sm" open={preview.newTeacherNames.length<12}><summary className="cursor-pointer">Docentes nuevos: {preview.newTeacherNames.length} (compruebe que no haya duplicados)</summary><p>{preview.newTeacherNames.join(', ')}.</p></details>}
      {preview.assignments.length>0&&<details className="text-sm" open={preview.assignments.length<12}><summary className="cursor-pointer">Profesorado por asignatura y grupo ({preview.assignments.length})</summary>
        <ul>{preview.assignments.slice(0,100).map(a=><li key={a.offerId}>{a.semester} · {a.name} · {a.group}: <strong>{a.teachers.join(' / ')}</strong></li>)}</ul>
        {preview.assignments.length>100&&<p className="text-xs">Se muestran 100 de {preview.assignments.length}; se aplican todas.</p>}
      </details>}
    </div>}
    <details className="text-sm"><summary className="cursor-pointer">¿Se ha equivocado? Deshacer o quitar el profesorado</summary>
      <p className="my-2">«Deshacer» revierte el último cambio de la aplicación, sea cual sea, y vale hasta que se recargue la página. Si el lote era erróneo y ya no se puede deshacer, puede quitar todo el profesorado y empezar de nuevo; el resto del horario no cambia.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button+' disabled:opacity-40'} disabled={!canUndo||!onUndo} onClick={()=>{onUndo?.();setDone('');}}>Deshacer el último cambio</button>
        <button type="button" className="border border-red-300 text-red-800 rounded-lg px-3 py-2 bg-white disabled:opacity-40" disabled={!state.professors.length||!onClearAll}
          onClick={()=>{if(confirm(`¿Quitar a los ${state.professors.length} docentes registrados y todos los equipos docentes? Las asignaturas y las sesiones se conservan sin docente. Podrá deshacerlo hasta recargar la página.`)){onClearAll?.();setPreview(null);setDone('');}}}>Quitar todo el profesorado ({state.professors.length})</button>
      </div>
    </details>
    <details className="text-sm"><summary className="cursor-pointer">Disponibilidad horaria y formato avanzado</summary>
      <p className="my-2">Cabeceras para cargar por separado los datos de docentes, el encargo y la disponibilidad.</p>
      <div className="flex flex-wrap gap-2">{(Object.keys(TEACHER_HEADERS) as (keyof typeof TEACHER_HEADERS)[]).map(k=><button type="button" key={k} className={button} onClick={()=>saveHeader(`educ_${k}.csv`,TEACHER_HEADERS[k])}>Plantilla {ADVANCED[k]}</button>)}</div>
    </details>
  </section>;
}
