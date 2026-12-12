import type {AppState, ScheduledSession, SessionKind, SemesterId} from '../types/schedule';
import {validateState} from './stateValidation';
import {resolveAttendance} from './attendance';
import {validateScheduleIndependently} from './independentValidator';
import {detectConflicts} from './conflictDetector';

const kinds:SessionKind[]=['normal','gran_grupo','desdoblado'];
export const PERIOD_SEARCH_LIMIT=1000;
export const PERIOD_BLOCK_LIMIT=24;
export type PeriodCompletionResult={status:'COMPLETE'|'NO_CHANGE'|'BLOCKED'|'SEARCH_LIMIT'|'NO_SOLUTION_IN_SCOPE';reason:string;requested:number;added:number;attempts:number;candidate?:AppState;baselineErrors:number;finalErrors:number;unassignedAdded:number};

/** Counts all documented periods, including explicit zeros; observations alone are not requirements. */
export function periodCoverage(state:AppState, semester:SemesterId){
  return state.subjects.filter(s=>s.semesterId===semester).flatMap(sub=>{
    const course=state.courses.find(c=>c.id===sub.courseId);
    return (sub.periodBlockRequirements??[]).flatMap(req=>{
      const p=course?.semesters[semester]?.weekPeriods?.find(p=>p.id===req.periodId);
      const current=Boolean(p&&course?.semesters[semester]?.enabled&&req.academicYear===state.config.academicYear&&req.courseId===sub.courseId&&req.semesterId===semester&&req.startWeek===p.startWeek&&req.endWeek===p.endWeek);
      return kinds.map(kind=>{const observed=state.sessions.filter(s=>s.semesterId===semester&&s.subjectId===sub.id&&s.periodId===req.periodId&&s.kind===kind).length;return {subjectId:sub.id,periodId:req.periodId,kind,expected:req.counts[kind],observed,current,missing:current?Math.max(0,req.counts[kind]-observed):null,excess:current?Math.max(0,observed-req.counts[kind]):null};});
    });
  });
}

/** Add-only, single non-shared offer, explicit documentary counts. No automatic
 * deletion, change to fixed sessions, or inference from historical observations.
 * Existing errors are reported, not certified away. All additions or none. */
export function completeDocumentedPeriods(state:AppState,subjectId:string):PeriodCompletionResult{
  const result:PeriodCompletionResult={status:'BLOCKED',reason:'',requested:0,added:0,attempts:0,baselineErrors:0,finalErrors:0,unassignedAdded:0};
  const stop=(reason:string,status:PeriodCompletionResult['status']='BLOCKED')=>({...result,status,reason});
  const valid=validateState(state);if(!valid.valid)return stop(valid.error??'Estado inválido');
  const sub=state.subjects.find(x=>x.id===subjectId);if(!sub)return stop('Oferta inexistente');
  const semester=sub.semesterId,course=state.courses.find(c=>c.id===sub.courseId)!;
  const sem=course.semesters[semester];
  if(!sem.enabled)return stop('Semestre deshabilitado');
  if(sub.sharedOfferKey||state.sessions.some(s=>s.subjectId===sub.id&&s.sharedOfferKey))return stop('Oferta compartida: requiere planificación atómica de todas las ofertas vinculadas');
  if(!sub.periodBlockRequirements?.length)return stop('Sin requisitos documentales: no se deducen de las sesiones observadas');
  const rows=periodCoverage(state,semester).filter(r=>r.subjectId===subjectId);
  if(rows.some(r=>!r.current))return stop('Requisito de periodo desactualizado');
  if(rows.some(r=>(r.excess??0)>0))return stop('Exceso documental: requiere revisión manual; no se elimina ninguna sesión');
  const baseline=validateScheduleIndependently(state,semester);
  result.baselineErrors=baseline.violations.length;
  result.finalErrors=result.baselineErrors;
  result.requested=rows.reduce((n,r)=>n+(r.missing??0),0);
  if(!result.requested)return stop('Todos los recuentos documentados de la oferta coinciden','NO_CHANGE');
  if(result.requested>PERIOD_BLOCK_LIMIT)return stop('Se supera el límite de bloques por operación','SEARCH_LIMIT');
  const tasks:{periodId:string;kind:SessionKind;count:number;domain:ScheduledSession[]}[]=[];
  const existingIds=new Set(state.sessions.map(s=>s.id));let serial=0;
  const nextId=()=>{let id:string;do{id=`period-r06-${++serial}`;}while(existingIds.has(id));existingIds.add(id);return id;};
  for(const row of rows.filter(r=>(r.missing??0)>0)){
    const p=sem.weekPeriods!.find(p=>p.id===row.periodId)!;
    const a=resolveAttendance(course,row.kind,sub);
    if(a.count===null||a.status==='unknown')return stop(`Matrícula no evaluable: ${row.kind}`);
    const parallel=(sem.parallelRoomIds?.length??0)>1;
    // Use stricter intersection of declared room type, subgroup room and parallel columns.
    const forced=row.kind==='desdoblado'?sub.desdobladoRoomId:undefined;
    const rooms=state.rooms.filter(r=>r.type===sub.requiredRoomType&&r.capacity>=a.count!&&(!forced||r.id===forced)&&(!parallel||sem.parallelRoomIds!.includes(r.id)));
    if(!rooms.length)return stop(`Sin aula compatible para ${row.periodId}/${row.kind}`,'NO_SOLUTION_IN_SCOPE');
    rooms.sort((a,b)=>Number(b.id===sem.defaultRoomId)-Number(a.id===sem.defaultRoomId)||a.id.localeCompare(b.id));
    const domain:ScheduledSession[]=[];
    for(const day of [...new Set(p.days)].filter(d=>state.config.activeDays.includes(d)))for(const slotId of [...new Set(p.slotIds)])for(const room of rooms){
      if(domain.length>=PERIOD_SEARCH_LIMIT)return stop('Dominio demasiado amplio para la operación acotada','SEARCH_LIMIT');
      domain.push({id:'',subjectId,degreeId:sub.degreeId,courseId:sub.courseId,semesterId:semester,periodId:p.id,kind:row.kind,day,slotId,roomId:room.id,professorId:sub.professorId, ...(parallel?{parallelRoomId:room.id}:{})});
    }
    if(!domain.length)return stop('Periodo sin días o franjas autorizados','NO_SOLUTION_IN_SCOPE');
    tasks.push({periodId:p.id,kind:row.kind,count:row.missing!,domain});
  }
  tasks.sort((a,b)=>a.domain.length-b.domain.length);
  const ids=Array.from({length:result.requested},nextId);
  const priorHard=new Set(detectConflicts(state,semester).filter(v=>v.severity==='error').map(v=>JSON.stringify([v.type,[...v.sessionIds].sort(),v.subjectId??'',v.detail])));
  const added:ScheduledSession[]=[];
  let exhausted=false;
  function search(taskIdx:number,ordinal:number,from:number):boolean{
    if(taskIdx===tasks.length)return true;
    const task=tasks[taskIdx];
    if(ordinal===task.count)return search(taskIdx+1,0,0);
    for(let i=from;i<task.domain.length;i++){
      if(result.attempts>=PERIOD_SEARCH_LIMIT){exhausted=true;return false;}
      result.attempts++;
      const s={...task.domain[i],id:ids[added.length]};
      const trial={...state,sessions:[...state.sessions,...added,s]};
      const newIds=new Set([...added.map(s=>s.id),s.id]);
      // Incomplete documentary counts are expected during search; all other errors
      // involving additions are forbidden. Check detector hard conflicts too.
      if(validateScheduleIndependently(trial,semester).violations.some(v=>v.code!=='PERIOD_DOCUMENTED_COUNT'&&v.sessionIds.some(id=>newIds.has(id))))continue;
      if(detectConflicts(trial,semester).some(v=>v.severity==='error'&&!priorHard.has(JSON.stringify([v.type,[...v.sessionIds].sort(),v.subjectId??'',v.detail]))))continue;
      added.push(s);
      if(search(taskIdx,ordinal+1,i+1))return true;
      added.pop();if(exhausted)return false;
    }
    return false;
  }
  if(!search(0,0,0))return stop(exhausted?'Presupuesto de búsqueda agotado; no demuestra inviabilidad':'Sin solución en el dominio acotado, manteniendo las sesiones existentes',exhausted?'SEARCH_LIMIT':'NO_SOLUTION_IN_SCOPE');
  const candidate=structuredClone({...state,sessions:[...state.sessions,...added]});
  const final=validateScheduleIndependently(candidate,semester);
  const coverage=periodCoverage(candidate,semester).filter(r=>r.subjectId===subjectId);
  if(!validateState(candidate).valid||coverage.some(r=>!r.current||r.missing!==0||r.excess!==0))return stop('El control final de completitud no se supera');
  if(final.violations.some(v=>v.code!=='PERIOD_DOCUMENTED_COUNT'&&v.sessionIds.some(id=>ids.includes(id))))return stop('El control final de conflictos no se supera');
  result.finalErrors=final.violations.length;
  return {...result,status:'COMPLETE',reason:'Propuesta aditiva completa para los requisitos de esta oferta; borrador, no aprobación institucional',added:added.length,unassignedAdded:added.filter(s=>!s.professorId).length,candidate};
}
