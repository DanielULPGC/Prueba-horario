import type {AppState,SemesterId} from '../types/schedule';
import {DAY_LABELS} from '../types/schedule';
import {validateState} from './stateValidation';
import {parseLedgers,type WeeklyLedgers} from './weeklyLedger';

export type Version={id:string;name:string;note:string;created:string;state:AppState;weekly:WeeklyLedgers};
export const MAX_VERSIONS=12;
export const VERSION_FORMAT='educ-versions-v1';
const MAX_FILE=32*1024*1024;

export function validateVersion(v:Version):Version{
 if(!v||typeof v.id!=='string'||!/^v-[a-zA-Z0-9-]{1,100}$/.test(v.id)||typeof v.name!=='string'||!v.name.trim()||v.name.length>100||typeof v.note!=='string'||v.note.length>500||typeof v.created!=='string'||!Number.isFinite(Date.parse(v.created)))throw new Error('Datos de versión no válidos.');
 const check=validateState(v.state);if(!check.valid)throw new Error(`Versión «${v.name}»: ${check.error}`);
 parseLedgers(v.weekly);return v;
}
export function encodeVersions(versions:Version[]){
 versions.forEach(validateVersion);
 return JSON.stringify({format:VERSION_FORMAT,versions});
}
export function decodeVersions(raw:string):Version[]{
 if(raw.length>MAX_FILE)throw new Error('Archivo demasiado grande.');
 const parsed=JSON.parse(raw);
 if(!parsed||parsed.format!==VERSION_FORMAT||!Array.isArray(parsed.versions)||parsed.versions.length>MAX_VERSIONS)throw new Error('El archivo no es un historial compatible.');
 const ids=new Set<string>();
 for(const v of parsed.versions as Version[]){validateVersion(v);if(ids.has(v.id))throw new Error('Versiones duplicadas en el archivo.');ids.add(v.id);}
 return parsed.versions;
}

export type DiffRow={type:'Sesión'|'Asignatura'|'Docente'|'Aula'|'Incidencia'|'Reserva';id:string;label:string;change:'Alta'|'Baja'|'Modificación';before:string;after:string};
type Snapshot={state:AppState;weekly:WeeklyLedgers};
type Item={id:string};
const canonical=(x:unknown):unknown=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical((x as Record<string,unknown>)[k])])):x;
const same=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));

export function compareSnapshots(a:Snapshot,b:Snapshot,semester:SemesterId):DiffRow[]{
 const rows:DiffRow[]=[];
 function diff<T extends Item>(type:DiffRow['type'],left:T[],right:T[],label:(x:T,s:AppState)=>string,describe:(x:T,s:AppState)=>string){
  const l=new Map(left.map(x=>[x.id,x])),r=new Map(right.map(x=>[x.id,x]));
  for(const id of [...new Set([...l.keys(),...r.keys()])].sort()){
   const old=l.get(id),next=r.get(id);
   if(old&&next&&same(old,next))continue;
   const before=old?describe(old,a.state):'—',after=next?describe(next,b.state):'—';
   rows.push({type,id,label:next?label(next,b.state):label(old!,a.state),change:!old?'Alta':!next?'Baja':'Modificación',before,after:old&&next&&before===after?after+' (cambian otros datos)':after});
  }
 }
 const subject=(s:AppState,id:string)=>s.subjects.find(x=>x.id===id)?.name??id;
 const room=(s:AppState,id:string)=>s.rooms.find(x=>x.id===id)?.name??id;
 const teacher=(s:AppState,id?:string)=>s.professors.find(x=>x.id===id)?.name??'Sin docente';
 const slot=(s:AppState,id:string)=>s.config.timeSlots.find(x=>x.id===id)?.label??id;
 const group=(s:AppState,id:string)=>s.courses.find(x=>x.id===id)?.fullTitle??id;
 diff('Sesión',a.state.sessions.filter(x=>x.semesterId===semester),b.state.sessions.filter(x=>x.semesterId===semester),(x,s)=>`${subject(s,x.subjectId)} · ${group(s,x.courseId)}`,(x,s)=>`${DAY_LABELS[x.day]} ${slot(s,x.slotId)} · ${room(s,x.roomId)} · ${teacher(s,x.professorId)}${x.locked?' · fijada':''}`);
 diff('Asignatura',a.state.subjects.filter(x=>x.semesterId===semester),b.state.subjects.filter(x=>x.semesterId===semester),x=>x.name,(x,s)=>`${x.name} · ${teacher(s,x.professorId)}`);
 diff('Docente',a.state.professors,b.state.professors,x=>x.name,x=>`${x.name} · ${x.department||'sin departamento'} · máximo ${x.maxWeeklyHours||'sin límite'} h`);
 diff('Aula',a.state.rooms,b.state.rooms,x=>x.name,x=>`${x.name} · ${x.building}${x.capacity?` · ${x.capacity} plazas`:''}`);
 diff('Incidencia',a.weekly[semester]?.incidents??[],b.weekly[semester]?.incidents??[],x=>x.reason,x=>`${x.kind==='cancel'?'Suspensión':x.kind==='replace'?'Sustitución':x.kind==='move'?'Cambio puntual':'Recuperación'} · semana ${x.week}`);
 diff('Reserva',a.weekly[semester]?.reservations??[],b.weekly[semester]?.reservations??[],x=>x.title,(x,s)=>`${room(s,x.roomId)} · ${DAY_LABELS[x.day]} ${slot(s,x.slotId)} · semanas ${x.startWeek}–${x.endWeek}`);
 return rows;
}
