import type {AppState,ExamCallId,ExamEntry} from '../types/schedule';
import {EXAM_CALLS,EXAM_CALL_LABEL} from './examCalendar';
import {examSubjects,hourLabel} from './examPlan';
import {examIssues} from './examSchedule';

/** Listado de exámenes para imprimir (PDF) o llevar a Excel: una sección por convocatoria y, dentro, un bloque por curso. */
export type ExamDocFilter={degreeId:string;call:ExamCallId|'all';courseId?:string};
export type ExamDocRow={id:string;date:string;day:string;hour:string;code:string;subject:string;oral:boolean;/** Grupos y su aula. */parts:{groups:string;room:string}[]};
export type ExamDocYear={year:number;title:string;rows:ExamDocRow[]};
export type ExamDocCall={call:ExamCallId;title:string;window:string;years:ExamDocYear[];total:number};
export type ExamDoc={degree:string;scope:string;calls:ExamDocCall[];total:number;conflicts:number;unconfirmed:number};

const WEEKDAYS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const dmy=(iso:string)=>iso.split('-').reverse().join('/');

/** El documento no incluye docentes: puede acabar publicado. */
export function buildExamDocument(state:AppState,f:ExamDocFilter):ExamDoc{
 const courses=new Map(state.courses.map(c=>[c.id,c]));
 const chosen=(state.config.exams??[]).filter(e=>e.degreeId===f.degreeId&&(f.call==='all'||e.call===f.call)&&(!f.courseId||e.courseIds.includes(f.courseId)));
 const rowOf=(e:ExamEntry):ExamDocRow=>{
  const own=e.courseIds.map(id=>courses.get(id)).filter(c=>!!c);
  return {id:e.id,date:dmy(e.date),day:WEEKDAYS[new Date(`${e.date}T00:00:00Z`).getUTCDay()],hour:hourLabel(e),
   code:[...new Set(examSubjects(state,e).map(s=>s.code).filter(Boolean))].join(', '),subject:e.subjectName,
   oral:!!e.oral,parts:[{groups:[...new Set(own.map(c=>c.groupCode?`${c.yearNumber}.º ${c.groupCode}`:`${c.yearNumber}.º`))].sort((a,b)=>a.localeCompare(b,'es')).join(', '),room:e.room??''}]};
 };
 const yearOf=(e:ExamEntry)=>f.courseId?courses.get(f.courseId)?.yearNumber??0:Math.min(...e.courseIds.map(id=>courses.get(id)?.yearNumber??0),99);
 const calls:ExamDocCall[]=[];
 for(const call of EXAM_CALLS){
  const list=chosen.filter(e=>e.call===call).sort((a,b)=>a.date.localeCompare(b.date)||(a.startHour??99)-(b.startHour??99)||a.subjectName.localeCompare(b.subjectName,'es')||a.id.localeCompare(b.id));
  if(!list.length)continue;
  const w=state.config.examCalls?.[call];
  const byYear=new Map<number,ExamDocRow[]>();
  for(const e of list){
   const y=yearOf(e),rows=byYear.get(y)??byYear.set(y,[]).get(y)!,row=rowOf(e);
   // Los grupos de una misma asignatura, a la misma hora, van en una sola fila con el aula de cada uno.
   const same=rows.find(r=>r.date===row.date&&r.hour===row.hour&&r.subject===row.subject&&r.code===row.code&&r.oral===row.oral);
   if(same){same.parts.push(...row.parts);same.parts.sort((a,b)=>a.groups.localeCompare(b.groups,'es'));}else rows.push(row);
  }
  calls.push({call,title:EXAM_CALL_LABEL[call],window:w?`Del ${dmy(w.from)} al ${dmy(w.to)}`:'',total:list.length,
   years:[...byYear].sort(([a],[b])=>a-b).map(([year,rows])=>({year,title:year>=1&&year<99?`${year}.º curso`:'Sin curso',rows}))});
 }
 const ids=new Set(chosen.map(e=>e.id));
 return {degree:state.degrees.find(d=>d.id===f.degreeId)?.name??f.degreeId,scope:f.courseId?courses.get(f.courseId)?.fullTitle??'':'',calls,total:chosen.length,
  conflicts:examIssues(state).filter(i=>i.severity==='error'&&i.examIds.some(id=>ids.has(id))).length,
  unconfirmed:chosen.filter(e=>e.startHour===undefined).length};
}
