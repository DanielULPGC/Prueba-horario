import {sessionTeachingRange} from './academicCalendar';
import type {AppState, SemesterId, ScheduledSession} from '../types/schedule';
import {DAY_LABELS} from '../types/schedule';
import {assessPublication} from './publicationPolicy';
import {escapeCsvField} from '../utils/exportSafety';

export type DocumentScope={type:'course'|'degree'|'professor'|'room'|'all';id:string};
export const DRAFT_LABEL='BORRADOR — SIN APROBACIÓN INSTITUCIONAL';
const kinds={normal:'Ordinaria',gran_grupo:'Gran grupo',desdoblado:'Desdoblamiento'};
const fmt=(h:number)=>`${String(Math.floor(Math.round(h*60)/60)).padStart(2,'0')}:${String(Math.round(h*60)%60).padStart(2,'0')}`;
function scopeName(st:AppState,scope:DocumentScope){
 if(scope.type==='all'&&scope.id==='')return 'Facultad completa';
 const item=scope.type==='course'?st.courses.find(x=>x.id===scope.id)?.fullTitle:scope.type==='degree'?st.degrees.find(x=>x.id===scope.id)?.name:scope.type==='professor'?st.professors.find(x=>x.id===scope.id)?.name:scope.type==='room'?st.rooms.find(x=>x.id===scope.id)?.name:undefined;
 if(!item)throw Error('Ámbito de documento inexistente');return item;
}
function matches(s:ScheduledSession,scope:DocumentScope){return scope.type==='all'||(scope.type==='course'?s.courseId:scope.type==='degree'?s.degreeId:scope.type==='professor'?s.professorId:s.roomId)===scope.id;}
function record(st:AppState,s:ScheduledSession){
 const course=st.courses.find(x=>x.id===s.courseId)!,subject=st.subjects.find(x=>x.id===s.subjectId)!,room=st.rooms.find(x=>x.id===s.roomId)!,slot=st.config.timeSlots.find(x=>x.id===s.slotId)!;
 const range=sessionTeachingRange(st,s);
 const known=range!==null,startWeek=range?.[0]??null,endWeek=range?.[1]??null;
 return {id:s.id,degreeId:s.degreeId,courseId:s.courseId,subjectId:s.subjectId,roomId:s.roomId,professorId:s.professorId,day:s.day,dayLabel:DAY_LABELS[s.day],slotId:s.slotId,start:Math.round(slot.startHour*60),end:Math.round(slot.endHour*60),time:fmt(slot.startHour)+'–'+fmt(slot.endHour),group:course.fullTitle,code:subject.code??'',subject:subject.name,room:room.name,building:room.building,professor:st.professors.find(x=>x.id===s.professorId)?.name??'Sin asignar',kind:kinds[s.kind],periodId:s.periodId??'',startWeek,endWeek,periodLabel:known?`${startWeek}–${endWeek}`:'No evaluable',shared:s.sharedOfferKey??'',parallelRoomId:s.parallelRoomId??'',locked:!!s.locked};
}
export function prepareScheduleDocument(st:AppState,semester:SemesterId,scope:DocumentScope,week:number|null){
 if(semester!=='S1'&&semester!=='S2')throw Error('Semestre inválido');
 if(week!==null&&(!Number.isInteger(week)||week<1||week>15))throw Error('Semana inválida');
 const policy=assessPublication(st,[semester]);if(!policy.canExportDraft)throw Error(policy.reason);
 const name=scopeName(st,scope);
 const all=st.sessions.filter(s=>s.semesterId===semester&&matches(s,scope)).map(s=>record(st,s));
 // Unknown periods remain visible, never silently placed in a particular week.
 const uncertain=all.filter(r=>r.startWeek===null);
 const rows=all.filter(r=>week===null||(r.startWeek!==null&&r.endWeek!==null&&r.startWeek<=week&&week<=r.endWeek)).sort((a,b)=>Object.keys(DAY_LABELS).indexOf(a.day)-Object.keys(DAY_LABELS).indexOf(b.day)||a.start-b.start||a.group.localeCompare(b.group)||a.id.localeCompare(b.id));
 const groupIds=new Set([...all.map(r=>r.courseId),...(scope.type==='course'?[scope.id]:scope.type==='degree'?st.courses.filter(c=>c.degreeId===scope.id&&c.semesters[semester].enabled).map(c=>c.id):[])]);
 const notes=st.courses.filter(c=>groupIds.has(c.id)).flatMap(c=>{const cfg=c.semesters[semester],texts=[cfg.headerNote,cfg.postTableNote,cfg.footnote].filter((x):x is string=>!!x);return texts.length?[{group:c.fullTitle,texts}]:[];});
 return {label:DRAFT_LABEL,notes,academicYear:st.config.academicYear,faculty:st.config.facultyName,university:st.config.universityName,semester,scope,name,week,rows,uncertain,policy,canCalendar:policy.canDistributeSchedule&&(scope.type==='course'||scope.type==='professor')&&week===null&&rows.length>0&&uncertain.length===0};
}
export type ScheduleDocument=ReturnType<typeof prepareScheduleDocument>;
export function scheduleDocumentCsv(doc:ScheduleDocument,mode:string){
 const headers=['Estado_Documental','Estado_Controles','Curso_Academico','Semestre','Propuesta','Ambito','Semana_Consulta','Sesion_ID','Oferta_ID','Grupo_ID','Grupo','Codigo','Asignatura','Dia','Inicio_min','Fin_min','Franja_ID','Aula_ID','Aula','Edificio','Docente_ID','Docente','Modalidad','Periodo_ID','Semana_Inicial','Semana_Final','Clave_Compartida','Aula_Paralela_ID','Fijado','Presencia'];
 const rows=[...doc.rows.map(r=>({r,p:r.startWeek===null?'Periodo no evaluable':'Registro de horario'})),...(doc.week===null?[]:doc.uncertain.map(r=>({r,p:'Periodo no evaluable; no asignado a semana'})))];
 return [headers.join(';'),...rows.map(({r,p})=>[doc.label,doc.policy.status,doc.academicYear,doc.semester,mode,doc.name,doc.week??'Semestre',r.id,r.subjectId,r.courseId,r.group,r.code,r.subject,r.dayLabel,r.start,r.end,r.slotId,r.roomId,r.room,r.building,r.professorId,r.professor,r.kind,r.periodId,r.startWeek??'',r.endWeek??'',r.shared,r.parallelRoomId,r.locked?'SI':'NO',p].map(escapeCsvField).join(';'))].join('\r\n')+'\r\n';
}
/** Changes against the initial state of the same selected proposal, not against another mode. */
export function documentChanges(before:AppState,after:AppState,semester:SemesterId,scope:DocumentScope,week:number|null){
 const b=prepareScheduleDocument(after,semester,scope,week);
 // A teacher registered after the baseline has no earlier matching records.
 const a=scope.type==='professor'&&!before.professors.some(t=>t.id===scope.id)?null:prepareScheduleDocument(before,semester,scope,week);
 const index=(d:ScheduleDocument)=>new Map([...d.rows,...d.uncertain].map(r=>[r.id,r]));const x=a?index(a):new Map<string,ScheduleDocument['rows'][number]>(),y=index(b);
 return [...new Set([...x.keys(),...y.keys()])].sort().flatMap(id=>{const old=x.get(id),next=y.get(id);if(old&&next&&JSON.stringify(old)===JSON.stringify(next))return [];return [{id,subject:next?.subject??old!.subject,group:next?.group??old!.group,kind:!old?'Entra en la consulta':!next?'Sale de la consulta':'Modificado',before:old,after:next}];});
}

/** A validated weekly projection, not a replacement of the semester plan. */
export function prepareEffectiveWeekDocument(st:AppState,semester:SemesterId,scope:DocumentScope,week:number,rows:ScheduledSession[]){
 const ordinary=prepareScheduleDocument(st,semester,scope,week);
 const effective=rows.filter(s=>s.semesterId===semester&&matches(s,scope)).map(s=>({...record(st,s),startWeek:week,endWeek:week,periodLabel:String(week)})).sort((a,b)=>Object.keys(DAY_LABELS).indexOf(a.day)-Object.keys(DAY_LABELS).indexOf(b.day)||a.start-b.start||a.group.localeCompare(b.group)||a.id.localeCompare(b.id));
 return {...ordinary,rows:effective,canCalendar:false};
}
