import {useState} from 'react';
import type {AppState} from '../types/schedule';
import readXlsxFile from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';
import {TEACHER_HEADERS,decodeCsv,parseTeacherCsv,previewTeacherImport,teacherImportCanApply,teamTemplateRows,type TeacherTable,type TeacherImportPreview} from '../engine/teacherImport';

function save(name:string,blob:Blob){
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const saveHeader=(name:string,header:readonly string[])=>save(name,new Blob(['﻿'+header.join(';')+'\r\n'],{type:'text/csv;charset=utf-8'}));

const ADVANCED:Record<keyof typeof TEACHER_HEADERS,string>={teachers:'docentes',assignments:'encargo',availability:'disponibilidad'};
const button='border border-slate-300 rounded-lg px-3 py-2 bg-white';

export function TeacherImportPanel({state,onCommit}:{state:AppState;onCommit:(p:TeacherImportPreview)=>void}){
  const [files,setFiles]=useState<File[]>([]),[preview,setPreview]=useState<TeacherImportPreview|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[degree,setDegree]=useState('');

  async function template(){
    setError('');
    try{
      const data=teamTemplateRows(state,degree||undefined).map(r=>r.map(value=>({type:String,value})));
      const widths=[22,12,50,34,10,30,14,14,22];
      const blob=await writeXlsxFile([{sheet:'Equipos docentes',data,columns:widths.map(width=>({width}))}]).toBlob();
      save('plantilla_equipos_docentes.xlsx',blob);
    }catch(e){setError(e instanceof Error?e.message:String(e));}
  }

  async function run(){
    setBusy(true);setError('');setPreview(null);
    try{
      if(files.length>10||files.some(f=>f.size>1024*1024))throw Error('Seleccione de 1 a 10 archivos de hasta 1 MiB cada uno.');
      const tables:TeacherTable[]=[];
      for(const file of files){
        const name=file.name.toLowerCase();
        if(name.endsWith('.csv'))tables.push({name:file.name,rows:parseTeacherCsv(decodeCsv(await file.arrayBuffer()))});
        else if(name.endsWith('.xlsx'))for(const sheet of await readXlsxFile(file))tables.push({name:`${file.name} · ${sheet.sheet}`,rows:sheet.data});
        else throw Error(`${file.name}: formato no admitido. Guarde el fichero como .xlsx o .csv.`);
      }
      setPreview(previewTeacherImport(state,tables));
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }

  const skipped=preview?.errors.length??0;
  return <section className="bg-white border rounded-xl p-4 mb-4 space-y-3">
    <h2 className="font-bold text-lg">Importación masiva del profesorado</h2>
    <ol className="list-decimal pl-5 text-sm space-y-1">
      <li>Descargue la plantilla: ya contiene todas las asignaturas.</li>
      <li>Escriba el nombre en la columna <strong>docente</strong>. Para un <strong>equipo docente</strong>, repita la fila o separe los nombres con «/». La primera persona, o la marcada como «coordinación» en <strong>rol</strong>, es la responsable.</li>
      <li>Si cada persona imparte una parte, indique «gran grupo» o «desdoble» en <strong>modalidad</strong>. Las filas que deje vacías no cambian nada.</li>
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
    <label className="block">Archivos (.xlsx o .csv)
      <input type="file" multiple accept=".csv,.xlsx" disabled={busy} className="block" onChange={e=>{setFiles(Array.from(e.target.files??[]));setPreview(null);setError('')}}/>
    </label>
    <button type="button" className={button+' disabled:opacity-40'} disabled={busy||!files.length} onClick={run}>{busy?'Comprobando…':'Previsualizar'}</button>
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    {preview&&<div aria-live="polite" className="space-y-2">
      <p className="font-semibold">Filas con datos: {preview.rows} · Docentes nuevos: {preview.newTeachers} · Asignaturas: {preview.assignments.length} · Sesiones con docente: {preview.changedSessions} · Franjas de disponibilidad: {preview.newAvailability}</p>
      {preview.newTeacherNames.length>0&&<p className="text-sm">Docentes nuevos (compruebe que no haya duplicados): {preview.newTeacherNames.join(', ')}.</p>}
      {skipped>0&&<div className="text-red-700 text-sm"><p className="font-semibold">{skipped} {skipped===1?'fila con error, que no se importa':'filas con error, que no se importan'}:</p>{preview.errors.slice(0,100).map((x,i)=><p key={i}>{x}</p>)}</div>}
      {preview.warnings.length>0&&<details className="text-sm" open={preview.warnings.length<6}><summary className="cursor-pointer">{preview.warnings.length} {preview.warnings.length===1?'aviso (no impide importar)':'avisos (no impiden importar)'}</summary>{preview.warnings.slice(0,100).map((x,i)=><p key={i}>{x}</p>)}</details>}
      {preview.assignments.length>0&&<ul className="text-sm">{preview.assignments.slice(0,50).map(a=><li key={a.offerId}>{a.semester} · {a.name} · {a.group}: <strong>{a.teachers.join(' / ')}</strong></li>)}</ul>}
      {preview.assignments.length>50&&<p className="text-xs">Se muestran 50 de {preview.assignments.length} asignaturas; se aplican todas.</p>}
      <button type="button" className="bg-sky-800 text-white rounded-lg px-3 py-2 disabled:opacity-40" disabled={!teacherImportCanApply(preview,state)} onClick={()=>{if(confirm(skipped?`¿Importar lo correcto y omitir ${skipped} filas con error?`:'¿Importar el profesorado?')){onCommit(preview);setPreview(null);}}}>Importar</button>
    </div>}
    <details className="text-sm"><summary className="cursor-pointer">Disponibilidad horaria y formato avanzado</summary>
      <p className="my-2">Cabeceras para cargar por separado los datos de docentes, el encargo y la disponibilidad.</p>
      <div className="flex flex-wrap gap-2">{(Object.keys(TEACHER_HEADERS) as (keyof typeof TEACHER_HEADERS)[]).map(k=><button type="button" key={k} className={button} onClick={()=>saveHeader(`educ_${k}.csv`,TEACHER_HEADERS[k])}>Plantilla {ADVANCED[k]}</button>)}</div>
    </details>
  </section>;
}
