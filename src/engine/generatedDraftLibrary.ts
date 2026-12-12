import type {AppState,GenerationOptions,ScheduledSession,SessionKind} from '../types/schedule';
import type {Reservation} from './roomReservations';
import {validateReservations} from './roomReservations';
import {validateState} from './stateValidation';
import {validateGenerationTransition,validateScheduleIndependently} from './independentValidator';
import {academicTransitionErrors} from './academicTransition';
import {prepareRelocation,relocationCanApply,type Destination} from './sessionRelocation';
import {resolveAttendance,resolvePhysicalAttendance} from './attendance';
import {resolveTeachingRange} from './academicCalendar';
import {projectGeneratedDraft} from './standaloneGeneration';
const kinds:SessionKind[]=['normal','gran_grupo','desdoblado'];
const canonical=(v:unknown):unknown=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])):v;
const same=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const pos=(s:ScheduledSession)=>[s.day,s.slotId,s.roomId,s.parallelRoomId??''];
export const DRAFT_MAX_ROWS=2000;
export type DraftInput={options:GenerationOptions;reservations:Reservation[];sessions:ScheduledSession[]};
// Derive the same documented primary/continuation convention as the existing solver,
// never trust a contract or report supplied by a recovered file.
export function draftContract(before:AppState,o:GenerationOptions){
 if(!['S1','S2'].includes(o.semesterId)||!['course','degree','faculty'].includes(o.scope)||o.respectLocked!==true||o.syncLinkedGroups!==true||o.enforceProfessorMaxHours!==true||typeof o.enforceRoomCapacity!=='boolean'||!Number.isSafeInteger(o.seed)||o.seed!<1||o.seed!>2147483640||!Number.isInteger(o.multiStartRuns)||o.multiStartRuns!<1||o.multiStartRuns!>5)throw Error('Configuración de generación inválida.');
 const sem=o.semesterId,baseScope=(x:{semesterId:string;degreeId:string;courseId:string})=>x.semesterId===sem&&(o.scope==='faculty'||(o.scope==='degree'?x.degreeId===o.degreeId:x.courseId===o.courseId));
 if(!before.subjects.some(s=>baseScope(s)&&before.courses.find(c=>c.id===s.courseId)?.semesters[sem].enabled))throw Error('Ámbito sin ofertas habilitadas.');
 const links=new Set([...before.subjects,...before.sessions].filter(x=>baseScope(x)&&x.sharedOfferKey).map(x=>x.sharedOfferKey));
 const inScope=(x:{semesterId:string;degreeId:string;courseId:string;sharedOfferKey?:string})=>x.semesterId===sem&&(baseScope(x)||Boolean(x.sharedOfferKey&&links.has(x.sharedOfferKey)));
 const secondary=new Set<string>();
 for(const c of before.courses){const p=c.semesters[sem]?.weekPeriods??[];for(let i=1;i<p.length;i++)if(p[i].startWeek>p[i-1].endWeek){const now=before.sessions.filter(s=>s.semesterId===sem&&s.courseId===c.id&&s.periodId===p[i].id);const prev=new Set(before.sessions.filter(s=>s.semesterId===sem&&s.courseId===c.id&&s.periodId===p[i-1].id).map(s=>s.subjectId));if(now.length&&now.every(s=>prev.has(s.subjectId)))secondary.add(p[i].id);}}
 const primaryPeriods=new Map<string,string|undefined>();for(const s of before.subjects.filter(s=>s.semesterId===sem)){const p=before.courses.find(c=>c.id===s.courseId)?.semesters[sem].weekPeriods??[];if(p.length)primaryPeriods.set(s.id,before.sessions.find(x=>x.semesterId===sem&&x.subjectId===s.id&&x.periodId&&!secondary.has(x.periodId))?.periodId??p[0].id);}
 const preservedIds=new Set(before.sessions.filter(s=>!inScope(s)||s.locked||(s.periodId&&secondary.has(s.periodId))).map(s=>s.id));
 return {inScope,primaryPeriods,preservedIds};
}
function findingKeys(st:AppState,sem:GenerationOptions['semesterId']){const map=new Map(st.sessions.map(s=>[s.id,s]));return validateScheduleIndependently(st,sem,{distinguishOccurrences:true}).violations.map(v=>({v,key:JSON.stringify([v.code,v.detail,[...v.sessionIds].sort().map(id=>[id,map.has(id)?pos(map.get(id)!):null])])}));}
export function inspectGeneratedDraft(before:AppState,input:DraftInput){
 const {options:o,reservations:r,sessions}=input,c=draftContract(before,o),sem=o.semesterId;
 if(!Array.isArray(sessions)||sessions.length>DRAFT_MAX_ROWS)throw Error('Número de sesiones inválido.');
 const candidate={...before,sessions};const valid=validateState(candidate);if(!valid.valid)throw Error(valid.error);
 const prior=new Map(before.sessions.map(s=>[s.id,s]));
 const allowedFields=new Set(['id','degreeId','courseId','semesterId','subjectId','day','slotId','roomId','professorId','kind','parallelRoomId','sharedOfferKey','periodId','locked']);
 for(const s of sessions){if(c.preservedIds.has(s.id)){if(!same(s,prior.get(s.id)))throw Error('Registro protegido modificado: '+s.id);continue;}
  if(!c.inScope(s)||s.locked||!s.id.startsWith('auto-')&&!s.id.startsWith('draft-add-')||Object.keys(s).some(k=>!allowedFields.has(k)))throw Error('Identidad o ámbito de sesión dinámica inválido: '+s.id);
  const sub=before.subjects.find(x=>x.id===s.subjectId)!,group=before.courses.find(x=>x.id===s.courseId)!.semesters[sem],room=before.rooms.find(x=>x.id===s.roomId)!;
  if((s.professorId??'')!==(sub.professorId??'')||(s.sharedOfferKey??'')!==(sub.sharedOfferKey??''))throw Error('Encargo o vínculo incoherente: '+s.id);
  if(s.kind==='desdoblado'&&sub.desdobladoRoomId&&s.roomId!==sub.desdobladoRoomId)throw Error('Aula específica de desdoblamiento: '+s.id);
  if(room.type!==sub.requiredRoomType&&s.roomId!==sub.preferredRoomId&&!(s.kind==='desdoblado'&&s.roomId===sub.desdobladoRoomId)&&!(sub.requiredRoomType==='ordinaria'&&(s.roomId===group.defaultRoomId||group.parallelRoomIds?.includes(s.roomId))))throw Error('Tipo de aula incompatible: '+s.id);
  if((group.parallelRoomIds?.length??0)>1&&(!group.parallelRoomIds!.includes(room.id)||s.parallelRoomId!==room.id))throw Error('Columna paralela incompatible: '+s.id);
  if((group.parallelRoomIds?.length??0)<=1&&s.parallelRoomId)throw Error('Columna paralela no prevista: '+s.id);
 }
 const transition=validateGenerationTransition(before,sessions,o,c);
 const unexpected=transition.violations.filter(x=>!['MISSING_KIND','BASELINE_SHARED_LINK_LOSS'].includes(x.code));if(unexpected.length)throw Error('Conservación de propuesta: '+unexpected.slice(0,4).map(x=>x.code+' '+x.detail).join(' · '));
 const r0=validateReservations(before,sem,r,[]),r1=validateReservations(candidate,sem,r,[]);if(r0.length||r1.length)throw Error('Reserva incompatible: '+[...r0,...r1].slice(0,3).join(' · '));
 const prev=new Set(findingKeys(before,sem).map(x=>x.key)),findings=findingKeys(candidate,sem);const newHard=findings.filter(x=>!prev.has(x.key)&&!(o.enforceRoomCapacity===false&&['CAPACITY_ESTIMATE','CAPACITY_VERIFIED'].includes(x.v.code))&&x.v.code!=='PERIOD_DOCUMENTED_COUNT');
 if(newHard.length)throw Error('Nuevo hallazgo académico: '+newHard.slice(0,4).map(x=>x.v.code+' '+x.v.detail).join(' · '));
 const pending=before.subjects.filter(s=>c.inScope(s)&&before.courses.find(g=>g.id===s.courseId)?.semesters[sem].enabled).flatMap(sub=>{const periodId=c.primaryPeriods.get(sub.id);const required=sub.hasDesdoble?{normal:0,gran_grupo:sub.granGrupoSessions??1,desdoblado:sub.desdobladoSessions??2}:{normal:Math.max(1,sub.sessionsPerWeek),gran_grupo:0,desdoblado:0};return kinds.flatMap(kind=>{const actual=sessions.filter(s=>s.subjectId===sub.id&&s.semesterId===sem&&(s.periodId||undefined)===(periodId||undefined)&&s.kind===kind).length;return actual<required[kind]?[{subjectId:sub.id,periodId,kind,missing:required[kind]-actual,shared:!!sub.sharedOfferKey}]:[];});});
 return {candidate,transition,pending,findings:findings.map(x=>x.v),protectedIds:[...c.preservedIds]};
}
export function moveGeneratedDraft(before:AppState,input:DraftInput,id:string,to:Destination){
 const audit=inspectGeneratedDraft(before,input),st=audit.candidate;
 if(audit.protectedIds.includes(id))throw Error('Sesión conservada: no editable en esta propuesta.');
 const p=prepareRelocation(st,id,to);if(!relocationCanApply(p,st))throw Error(p.reasons.join(' · ')||'Movimiento no admisible.');
 if(p.ids.some(id=>audit.protectedIds.includes(id)))throw Error('El movimiento afecta a una sesión conservada.');
 const next={...st,sessions:p.sessions},errors=academicTransitionErrors(st,next,input.options.semesterId);if(errors.length)throw Error(errors.slice(0,4).join(' · '));
 const result={...input,sessions:p.sessions};inspectGeneratedDraft(before,result);return result;
}
export function addGeneratedBlock(before:AppState,input:DraftInput,subjectId:string,kind:SessionKind,to:Destination){
 const audit=inspectGeneratedDraft(before,input),row=audit.pending.find(p=>p.subjectId===subjectId&&p.kind===kind);if(!row)throw Error('No existe bloque pendiente de ese tipo.');if(row.shared)return addSharedGeneratedBlock(before,input,subjectId,kind,to);
 const sub=before.subjects.find(s=>s.id===subjectId)!,c=before.courses.find(s=>s.id===sub.courseId)!,sem=input.options.semesterId,g=c.semesters[sem],p=g.weekPeriods?.find(p=>p.id===row.periodId),room=before.rooms.find(r=>r.id===to.roomId),slot=before.config.timeSlots.find(s=>s.id===to.slotId);
 const a=resolveAttendance(c,kind,sub);if(!room||!slot||a.status==='unknown'||a.count===null||a.count>room.capacity)throw Error('Aula, franja o aforo no compatibles.');
 if(!before.config.activeDays.includes(to.day)||!(p?.days??g.days).includes(to.day)||!(p?.slotIds??g.slotIds??before.config.timeSlots.map(t=>t.id)).includes(to.slotId))throw Error('Día o franja no autorizados.');
 if(room.type!==sub.requiredRoomType&&room.id!==sub.preferredRoomId&&!(kind==='desdoblado'&&room.id===sub.desdobladoRoomId)||kind==='desdoblado'&&sub.desdobladoRoomId&&room.id!==sub.desdobladoRoomId)throw Error('Tipo de aula incompatible.');
 const parallel=(g.parallelRoomIds?.length??0)>1;if(parallel&&!g.parallelRoomIds!.includes(room.id))throw Error('Columna paralela incompatible.');
 let n=1;while(input.sessions.some(s=>s.id===`draft-add-${n}`))n++;
 const s:ScheduledSession={id:`draft-add-${n}`,subjectId,degreeId:sub.degreeId,courseId:sub.courseId,semesterId:sem,periodId:row.periodId,kind,day:to.day,slotId:to.slotId,roomId:to.roomId,professorId:sub.professorId,locked:false,...(parallel?{parallelRoomId:room.id}:{})};
 const result={...input,sessions:[...input.sessions,s]},after=inspectGeneratedDraft(before,result);const old=new Set(findingKeys(audit.candidate,sem).map(x=>x.key));if(findingKeys(after.candidate,sem).some(x=>!old.has(x.key)&&x.v.code!=='PERIOD_DOCUMENTED_COUNT'))throw Error('El bloque introduce una incompatibilidad.');
 if(after.transition.missingBlocks!==audit.transition.missingBlocks-1)throw Error('No se conserva el recuento de pendientes.');return result;
}

// Conservative atomic addition: every enabled linked offer must have an equal deficit
// for this kind and the same teaching weeks. Unequal deficits need explicit host matching.
function sharedPlan(before:AppState,input:DraftInput,subjectId:string,kind:SessionKind){
 const audit=inspectGeneratedDraft(before,input),sem=input.options.semesterId,sub=before.subjects.find(x=>x.id===subjectId);
 if(!sub?.sharedOfferKey)throw Error('No es una oferta compartida.');
 const members=before.subjects.filter(x=>x.semesterId===sem&&x.sharedOfferKey===sub.sharedOfferKey&&before.courses.find(c=>c.id===x.courseId)?.semesters[sem].enabled).map(subject=>{const course=before.courses.find(c=>c.id===subject.courseId)!;const g=course.semesters[sem],row=audit.pending.find(p=>p.subjectId===subject.id&&p.kind===kind);const p=g.weekPeriods?.find(p=>p.id===row?.periodId);return {subject,course,g,row,p,range:resolveTeachingRange(course,sem,row?.periodId,before.config.semesters[sem].weeksLabel)};});
 if(members.length<2||new Set(members.map(m=>m.course.id)).size!==members.length||members.some(m=>!m.row||m.row.missing!==members[0].row?.missing||!m.range||!same(m.range,members[0].range)))throw Error('Docencia compartida: déficit desigual, periodo distinto o vínculo no resoluble automáticamente.');
 if(new Set(members.map(m=>m.subject.professorId??'')).size!==1)throw Error('Docencia compartida: encargo docente contradictorio.');
 return {audit,sem,sub,members};
}
export function addSharedGeneratedBlock(before:AppState,input:DraftInput,subjectId:string,kind:SessionKind,to:Destination){
 const {audit,sem,sub,members}=sharedPlan(before,input,subjectId,kind),room=before.rooms.find(r=>r.id===to.roomId),slot=before.config.timeSlots.find(s=>s.id===to.slotId);
 if(!room||!slot||!before.config.activeDays.includes(to.day))throw Error('Aula, día o franja inválidos.');
 for(const m of members){const {subject:s,g,p}=m;if(!(p?.days??g.days).includes(to.day)||!(p?.slotIds??g.slotIds??before.config.timeSlots.map(t=>t.id)).includes(to.slotId))throw Error('Día o franja no autorizados para todos los grupos.');
 if((room.type!==s.requiredRoomType&&room.id!==s.preferredRoomId&&!(kind==='desdoblado'&&room.id===s.desdobladoRoomId))||(kind==='desdoblado'&&s.desdobladoRoomId&&room.id!==s.desdobladoRoomId))throw Error('Tipo de aula incompatible con algún grupo.');
 if((g.parallelRoomIds?.length??0)>1&&!g.parallelRoomIds!.includes(room.id))throw Error('Columna paralela incompatible.');}
 const [start,end]=members[0].range!;
 for(let w=start;w<=end;w++){const a=resolvePhysicalAttendance(before,sem,sub.sharedOfferKey,kind,w,members);if(a.unknown||a.count>room.capacity)throw Error('Aforo compartido desconocido o insuficiente.');}
 // Do not merge a new physical class into an existing host implicitly.
 if(input.sessions.some(s=>s.semesterId===sem&&s.sharedOfferKey===sub.sharedOfferKey&&s.kind===kind&&s.day===to.day&&s.slotId===to.slotId)){throw Error('Ya existe una clase vinculada en esa franja; requiere revisión del anfitrión.');}
 const ids=new Set(input.sessions.map(s=>s.id));let n=1;const rows:ScheduledSession[]=members.map(m=>{while(ids.has(`draft-add-${n}`))n++;const id=`draft-add-${n++}`;ids.add(id);return {id,subjectId:m.subject.id,degreeId:m.subject.degreeId,courseId:m.course.id,semesterId:sem,periodId:m.row!.periodId,kind,day:to.day,slotId:to.slotId,roomId:room.id,professorId:m.subject.professorId,sharedOfferKey:sub.sharedOfferKey,locked:false,...((m.g.parallelRoomIds?.length??0)>1?{parallelRoomId:room.id}:{})};});
 const result={...input,sessions:[...input.sessions,...rows]},after=inspectGeneratedDraft(before,result),old=new Set(findingKeys(audit.candidate,sem).map(x=>x.key));
 if(findingKeys(after.candidate,sem).some(x=>!old.has(x.key)&&x.v.code!=='PERIOD_DOCUMENTED_COUNT'))throw Error('El bloque compartido introduce una incompatibilidad.');
 if(after.transition.missingBlocks!==audit.transition.missingBlocks-rows.length)throw Error('No se conserva el recuento de pendientes.');
 return result;
}
export function* searchSharedGeneratedBlock(before:AppState,input:DraftInput,subjectId:string,kind:SessionKind,budget=24):Generator<{tested:number;input?:DraftInput},void,unknown>{
 if(!Number.isInteger(budget)||budget<1||budget>24)throw Error('Presupuesto inválido.');
 const {members,sem,sub}=sharedPlan(before,input,subjectId,kind),[start,end]=members[0].range!;
 const days=before.config.activeDays.filter(d=>members.every(m=>(m.p?.days??m.g.days).includes(d))),slots=before.config.timeSlots.filter(t=>members.every(m=>(m.p?.slotIds??m.g.slotIds??before.config.timeSlots.map(x=>x.id)).includes(t.id)));
 const rooms=before.rooms.filter(r=>members.every(m=>(r.type===m.subject.requiredRoomType||r.id===m.subject.preferredRoomId||kind==='desdoblado'&&r.id===m.subject.desdobladoRoomId)&&(!(kind==='desdoblado'&&m.subject.desdobladoRoomId)||r.id===m.subject.desdobladoRoomId)&&((m.g.parallelRoomIds?.length??0)<=1||m.g.parallelRoomIds!.includes(r.id)))&&Array.from({length:end-start+1},(_,i)=>resolvePhysicalAttendance(before,sem,sub.sharedOfferKey,kind,start+i,members)).every(a=>!a.unknown&&a.count<=r.capacity)).sort((a,b)=>a.capacity-b.capacity);
 // Skip obviously occupied rooms before consuming expensive validation attempts.
 const timeMap=new Map(before.config.timeSlots.map(t=>[t.id,t]));const courseMap=new Map(before.courses.map(c=>[c.id,c]));
 const occupied=input.sessions.filter(s=>s.semesterId===sem).map(s=>({s,t:timeMap.get(s.slotId),range:resolveTeachingRange(courseMap.get(s.courseId),sem,s.periodId,before.config.semesters[sem].weeksLabel)}));
 const subjectMap=new Map(before.subjects.map(s=>[s.id,s]));
 const viable=(day:Destination['day'],slot:typeof slots[number],room:typeof rooms[number])=>!occupied.some(({s,t,range})=>s.day===day&&t&&range&&range[0]<=end&&range[1]>=start&&slot.startHour<t.endHour&&t.startHour<slot.endHour&&(s.roomId===room.id||s.sharedOfferKey===sub.sharedOfferKey&&s.kind===kind&&s.slotId===slot.id||!!s.professorId&&members.some(m=>m.subject.professorId===s.professorId)||members.some(m=>m.course.id===s.courseId&&((m.g.parallelRoomIds?.length??0)<=1||(s.parallelRoomId??s.roomId)===room.id)&&!(s.subjectId!==m.subject.id&&(m.subject.isElective||m.subject.isMention)&&(subjectMap.get(s.subjectId)?.isElective||subjectMap.get(s.subjectId)?.isMention)))));
 let tested=0;for(const day of days)for(const slot of slots)for(const room of rooms){if(!viable(day,slot,room))continue;if(tested>=budget)return;tested++;let result:DraftInput|undefined;try{result=addSharedGeneratedBlock(before,input,subjectId,kind,{day,slotId:slot.id,roomId:room.id});}catch{}yield {tested,input:result};if(result)return;}
}
// Search exactly one missing non-shared block; no rearrangement and no unbounded retry.
export function* searchGeneratedBlock(before:AppState,input:DraftInput,subjectId:string,kind:SessionKind,budget=24):Generator<{tested:number;input?:DraftInput},void,unknown>{
 if(!Number.isInteger(budget)||budget<1||budget>24)throw Error('Presupuesto inválido.');
 const audit=inspectGeneratedDraft(before,input),row=audit.pending.find(p=>p.subjectId===subjectId&&p.kind===kind);if(!row)throw Error('Bloque pendiente no disponible.');if(row.shared){yield* searchSharedGeneratedBlock(before,input,subjectId,kind,budget);return;}
 const sub=before.subjects.find(x=>x.id===subjectId)!,course=before.courses.find(x=>x.id===sub.courseId)!,g=course.semesters[input.options.semesterId],p=g.weekPeriods?.find(p=>p.id===row.periodId),a=resolveAttendance(course,kind,sub);
 if(a.status==='unknown'||a.count===null)return;
 const rr=before.rooms.filter(x=>x.capacity>=a.count!&&(x.type===sub.requiredRoomType||x.id===sub.preferredRoomId||kind==='desdoblado'&&x.id===sub.desdobladoRoomId)&&(!(kind==='desdoblado'&&sub.desdobladoRoomId)||x.id===sub.desdobladoRoomId)&&((g.parallelRoomIds?.length??0)<=1||g.parallelRoomIds!.includes(x.id))).sort((a,b)=>Number(b.id===g.defaultRoomId)-Number(a.id===g.defaultRoomId)||b.capacity-a.capacity);
 let tested=0;for(const day of p?.days??g.days)for(const slotId of p?.slotIds??g.slotIds??before.config.timeSlots.map(t=>t.id))for(const room of rr){if(tested>=budget)return;tested++;let result:DraftInput|undefined;try{result=addGeneratedBlock(before,input,subjectId,kind,{day,slotId,roomId:room.id});}catch{}yield {tested,input:result};if(result)return;}
}
export function projectLibraryDraft(before:AppState,input:DraftInput){
 const audit=inspectGeneratedDraft(before,input);if(!input.options.enforceRoomCapacity)throw Error('Una propuesta exploratoria no se aplica al horario ordinario.');
 if(audit.transition.violations.length)throw Error('La propuesta presenta pendientes o pérdidas de conservación.');
 const projected=projectGeneratedDraft(before,input.sessions,input.options.semesterId);if(!projected)throw Error('La topología no se puede proyectar sobre los identificadores del expediente.');
 const errors=academicTransitionErrors(before,projected,input.options.semesterId);if(errors.length)throw Error(errors.slice(0,4).join(' · '));
 return projected;
}
