import type {AppState, ScheduledSession, SessionKind, Subject, WeekPeriod} from '../types/schedule';
import {validateState} from './stateValidation';
import {resolveAttendance,resolvePhysicalAttendance} from './attendance';
import {detectConflicts} from './conflictDetector';
import {validateScheduleIndependently} from './independentValidator';
import {completeDocumentedPeriods,periodCoverage,PERIOD_BLOCK_LIMIT,PERIOD_SEARCH_LIMIT,type PeriodCompletionResult} from './periodCompletion';
const kinds:SessionKind[]=['normal','gran_grupo','desdoblado'];
const range=(p:WeekPeriod)=>`${p.startWeek}:${p.endWeek}`;
const stable=(v:{code:string;sessionIds:string[];detail:string})=>JSON.stringify([v.code,[...v.sessionIds].sort(),v.detail]);
/** Conservative atomic completion for exact co-teaching families. Non-identical
 * ranges/counts, multiple periods per range, and partially overlapping ranges
 * require an explicit future participation model, not automatic inference. */
export function completeCoordinatedPeriods(state:AppState,subjectId:string):PeriodCompletionResult{
 const result:PeriodCompletionResult={status:'BLOCKED',reason:'',requested:0,added:0,attempts:0,baselineErrors:0,finalErrors:0,unassignedAdded:0};
 const stop=(reason:string,status:PeriodCompletionResult['status']='BLOCKED')=>({...result,status,reason});
 const valid=validateState(state);if(!valid.valid)return stop(valid.error??'Estado inválido');
 const root=state.subjects.find(s=>s.id===subjectId);if(!root)return stop('Oferta inexistente');
 if(!root.sharedOfferKey)return completeDocumentedPeriods(state,subjectId);
 const key=root.sharedOfferKey,semester=root.semesterId;
 const members=state.subjects.filter(s=>s.semesterId===semester&&s.sharedOfferKey===key).sort((a,b)=>a.id.localeCompare(b.id));
 const memberIds=new Set(members.map(s=>s.id));
 if(members.length<2||new Set(members.map(s=>s.courseId)).size!==members.length)return stop('Familia compartida insuficiente o grupos duplicados');
 if(members.length>PERIOD_BLOCK_LIMIT)return stop('Familia demasiado amplia','SEARCH_LIMIT');
 if(new Set(members.map(s=>s.professorId)).size!==1)return stop('Asignaciones docentes incompatibles o incompletas entre ofertas');
 const related=state.sessions.filter(s=>s.semesterId===semester&&(memberIds.has(s.subjectId)||s.sharedOfferKey===key));
 if(related.some(s=>!memberIds.has(s.subjectId)||s.sharedOfferKey!==key||s.professorId!==root.professorId))return stop('Sesiones previas con clave o docente incompatible');
 const course=(s:Subject)=>state.courses.find(c=>c.id===s.courseId)!;
 const periods=new Map<string,Map<string,WeekPeriod>>();
 const allCoverage=periodCoverage(state,semester).filter(r=>memberIds.has(r.subjectId));
 for(const sub of members){
  const sem=course(sub).semesters[semester], reqs=sub.periodBlockRequirements??[];
  if(!sem.enabled||!reqs.length)return stop('Faltan requisitos documentales o semestre habilitado de alguna oferta');
  const map=new Map<string,WeekPeriod>();
  for(const req of reqs){const p=sem.weekPeriods?.find(p=>p.id===req.periodId);if(!p||map.has(range(p)))return stop('Periodo no definido o intervalo ambiguo');map.set(range(p),p);}
  const ps=[...map.values()].sort((a,b)=>a.startWeek-b.startWeek);if(ps.some((p,i)=>i>0&&ps[i-1].endWeek>=p.startWeek))return stop('Periodos documentados solapados: participación no evaluable');
  if(related.some(s=>s.subjectId===sub.id&&!reqs.some(r=>r.periodId===s.periodId)))return stop('Sesiones compartidas fuera de requisitos documentados');
  periods.set(sub.id,map);
 }
 const ranges=[...periods.get(root.id)!.keys()].sort();
 if(members.some(s=>JSON.stringify([...periods.get(s.id)!.keys()].sort())!==JSON.stringify(ranges)))return stop('Intervalos semanales no equivalentes entre ofertas');
 if(allCoverage.some(r=>!r.current||(r.excess??0)>0))return stop('Requisitos desactualizados o bloques excedentes');
 const baseline=validateScheduleIndependently(state,semester);result.baselineErrors=baseline.violations.length;result.finalErrors=result.baselineErrors;
 result.requested=allCoverage.reduce((n,r)=>n+(r.missing??0),0);
 if(result.requested>PERIOD_BLOCK_LIMIT)return stop('Límite de registros de sesión adicionales','SEARCH_LIMIT');
 const priorIndependent=new Set(baseline.violations.map(stable));
 const hardKey=(v:ReturnType<typeof detectConflicts>[number])=>JSON.stringify([v.type,[...v.sessionIds].sort(),v.subjectId??'',v.detail]);
 const priorHard=new Set(detectConflicts(state,semester).filter(v=>v.severity==='error').map(hardKey));
 const times=new Map(state.config.timeSlots.map(t=>[t.id,t]));
 const physical=(s:ScheduledSession)=>{const t=times.get(s.slotId)!;return JSON.stringify([s.day,t.startHour,t.endHour,s.roomId]);};
 const ids=new Set(state.sessions.map(s=>s.id));let serial=0;
 function nextId(){let id:string;do{id=`period-r07-${++serial}`;}while(ids.has(id));ids.add(id);return id;}
 type Batch=ScheduledSession[];type Task={count:number;domain:Batch[]};const tasks:Task[]=[];
 for(const interval of ranges)for(const kind of kinds){
  const pFor=(s:Subject)=>periods.get(s.id)!.get(interval)!;
  const expected=members.map(s=>s.periodBlockRequirements!.find(r=>r.periodId===pFor(s).id)!.counts[kind]);
  if(new Set(expected).size!==1)return stop('Recuentos documentales diferentes entre ofertas vinculadas');
  const n=expected[0];if(!n)continue;
  if(members.some(s=>resolveAttendance(course(s),kind,s).count===null))return stop('Matrícula de alguna oferta no evaluable');
  const allowedRoom=(s:Subject,roomId:string)=>{const room=state.rooms.find(r=>r.id===roomId),sem=course(s).semesters[semester];return !!room&&room.type===s.requiredRoomType&&(!(kind==='desdoblado'&&s.desdobladoRoomId)||s.desdobladoRoomId===roomId)&&((sem.parallelRoomIds?.length??0)<2||sem.parallelRoomIds!.includes(roomId));};
  const anchorMap=new Map<string,ScheduledSession[]>();
  for(const row of related.filter(s=>s.kind===kind&&s.periodId===pFor(members.find(m=>m.id===s.subjectId)!).id)){
   const k=physical(row),a=anchorMap.get(k)??[];a.push(row);anchorMap.set(k,a);
  }
  if(anchorMap.size>n||[...anchorMap.values()].some(a=>new Set(a.map(s=>s.subjectId)).size!==a.length))return stop('Sesiones existentes incompatibles con la coincidencia física documentada');
  const roomFits=(roomId:string)=>{const room=state.rooms.find(r=>r.id===roomId)!;if(!members.every(s=>allowedRoom(s,roomId)))return false;for(let w=pFor(root).startWeek;w<=pFor(root).endWeek;w++){const a=resolvePhysicalAttendance(state,semester,key,kind,w,members.map(s=>({course:course(s),subject:s})));if(a.unknown||a.count>room.capacity)return false;}return true;};
  function batch(day:ScheduledSession['day'],start:number,end:number,roomId:string,existing:ScheduledSession[]):Batch|null{
   if(!roomFits(roomId))return null;
   const additions:Batch=[];
   for(const s of members){const p=pFor(s),sem=course(s).semesters[semester];if(!p.days.includes(day)||!state.config.activeDays.includes(day))return null;
    const slots=p.slotIds.filter(id=>times.get(id)?.startHour===start&&times.get(id)?.endHour===end).sort();if(!slots.length)return null;
    const prior=existing.find(x=>x.subjectId===s.id);if(prior){if(!slots.includes(prior.slotId)||((sem.parallelRoomIds?.length??0)>1&&(prior.parallelRoomId??prior.roomId)!==roomId))return null;continue;}
    additions.push({id:'',subjectId:s.id,degreeId:s.degreeId,courseId:s.courseId,semesterId:semester,periodId:p.id,kind,day,slotId:slots[0],roomId,professorId:s.professorId,sharedOfferKey:key,...((sem.parallelRoomIds?.length??0)>1?{parallelRoomId:roomId}:{})});
   }return additions;
  }
  for(const existing of anchorMap.values()){
   const a=existing[0],t=times.get(a.slotId)!;const b=batch(a.day,t.startHour,t.endHour,a.roomId,existing);
   if(!b)return stop('Anfitrión fijo incompatible con todos los miembros, el aforo o las franjas','NO_SOLUTION_IN_SCOPE');
   if(b.length)tasks.push({count:1,domain:[b]});
  }
  const missingPhysical=n-anchorMap.size;if(!missingPhysical)continue;
  const domain:Batch[]=[],seen=new Set<string>();
  for(const day of [...new Set(pFor(root).days)])for(const slotId of [...new Set(pFor(root).slotIds)])for(const room of state.rooms){
   const t=times.get(slotId)!;const sig=JSON.stringify([day,t.startHour,t.endHour,room.id]);if(seen.has(sig)||anchorMap.has(sig))continue;seen.add(sig);
   const b=batch(day,t.startHour,t.endHour,room.id,[]);if(b){if(domain.length>=PERIOD_SEARCH_LIMIT)return stop('Dominio demasiado amplio','SEARCH_LIMIT');domain.push(b);}
  }
  if(!domain.length)return stop('Sin dominio conjunto de aula, franja y aforo','NO_SOLUTION_IN_SCOPE');
  tasks.push({count:missingPhysical,domain});
 }
 if(!result.requested)return stop('Coincidencias y recuentos documentados ya completos','NO_CHANGE');
 tasks.sort((a,b)=>a.domain.length-b.domain.length);
 const added:Batch=[];let exhausted=false;
 const independentOK=(trial:AppState)=>!validateScheduleIndependently(trial,semester).violations.some(v=>v.code!=='PERIOD_DOCUMENTED_COUNT'&&!priorIndependent.has(stable(v)));
 const detectorOK=(trial:AppState)=>!detectConflicts(trial,semester).some(v=>v.severity==='error'&&!priorHard.has(hardKey(v)));
 function search(ti:number,ordinal:number,from:number):boolean{
  if(ti===tasks.length)return true;const task=tasks[ti];if(ordinal===task.count)return search(ti+1,0,0);
  for(let i=from;i<task.domain.length;i++){
   if(result.attempts>=PERIOD_SEARCH_LIMIT){exhausted=true;return false;}result.attempts++;
   const b=task.domain[i].map(s=>({...s,id:nextId()}));const trial={...state,sessions:[...state.sessions,...added,...b]};
   if(!independentOK(trial)||!detectorOK(trial))continue;
   added.push(...b);if(search(ti,ordinal+1,i+1))return true;added.splice(added.length-b.length,b.length);if(exhausted)return false;
  }return false;
 }
 if(!search(0,0,0))return stop(exhausted?'Presupuesto agotado, no demuestra inviabilidad':'Sin solución conjunta en el dominio acotado',exhausted?'SEARCH_LIMIT':'NO_SOLUTION_IN_SCOPE');
 const candidate=structuredClone({...state,sessions:[...state.sessions,...added]});
 const final=validateScheduleIndependently(candidate,semester);result.finalErrors=final.violations.length;
 const coverage=periodCoverage(candidate,semester).filter(r=>memberIds.has(r.subjectId));
 // Independent reconstruction of the final per-member physical signatures.
 for(const interval of ranges)for(const kind of kinds){const sets=members.map(s=>candidate.sessions.filter(x=>x.subjectId===s.id&&x.semesterId===semester&&x.kind===kind&&x.periodId===periods.get(s.id)!.get(interval)!.id).map(physical).sort());if(sets.some(a=>JSON.stringify(a)!==JSON.stringify(sets[0])))return stop('Control final de coincidencias no superado');}
 if(added.length!==result.requested||!validateState(candidate).valid||coverage.some(r=>!r.current||r.missing!==0||r.excess!==0)||!independentOK(candidate)||!detectorOK(candidate))return stop('Control final de completitud o conflictos no superado');
 return {...result,status:'COMPLETE',reason:'Propuesta atómica aditiva para toda la familia documentada; borrador, no aprobación institucional',added:added.length,unassignedAdded:added.filter(s=>!s.professorId).length,candidate};
}
