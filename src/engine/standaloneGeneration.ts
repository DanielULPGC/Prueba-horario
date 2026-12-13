import type {AppState,GenerationOptions,ScheduledSession,SolverProgress} from '../types/schedule';
import type {Reservation} from './roomReservations';
import {validateReservations} from './roomReservations';
import type {Incident} from './weeklyIncidents';
import {generateAutomatedSchedule} from './schedulerSolver';
import {validateState} from './stateValidation';
import {academicTransitionErrors} from './academicTransition';
import {semesterScopeErrors} from './semesterScope';
import {validateScheduleIndependently} from './independentValidator';
import {sessionInTeachingWeek} from './academicCalendar';

// A generated draft is not an edit of the fixed-identity R25 workspace.
// A complete strict result may be projected onto existing identities only if
// the existing academic admission rules and the portable reference both pass.
const cellKey=(s:ScheduledSession)=>JSON.stringify([s.subjectId,s.kind,s.periodId??'',s.sharedOfferKey??'']);
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function projectGeneratedDraft(before:AppState,rows:ScheduledSession[],sem:GenerationOptions['semesterId']):AppState|null{
 const assigned=new Map<string,ScheduledSession>();const unused=new Map(rows.map(s=>[s.id,s]));
 // Preserve fixed IDs and exact positions first; avoid arbitrary remapping of unchanged sessions.
 for(const a of before.sessions){const b=unused.get(a.id);if(b){if(!same(a,b)){if(a.locked||a.semesterId!==sem)return null;continue;}assigned.set(a.id,a);unused.delete(b.id);}}
 const buckets=new Map<string,ScheduledSession[]>();
 for(const b of unused.values()){if(b.semesterId!==sem)return null;const k=cellKey(b);buckets.set(k,[...(buckets.get(k)??[]),b]);}
 const remaining=before.sessions.filter(a=>!assigned.has(a.id));
 if(remaining.length!==unused.size)return null;
 const take=(a:ScheduledSession,exact:boolean)=>{if(a.semesterId!==sem||a.locked)return false;const list=buckets.get(cellKey(a))??[];const i=list.findIndex(b=>!exact||(a.day===b.day&&a.slotId===b.slotId&&a.roomId===b.roomId));if(i<0)return false;const [b]=list.splice(i,1);if(a.professorId!==b.professorId)return false;const next={...a,day:b.day,slotId:b.slotId,roomId:b.roomId};if(b.parallelRoomId!==undefined)next.parallelRoomId=b.parallelRoomId;else delete next.parallelRoomId;assigned.set(a.id,next);return true;};
 for(const a of remaining)take(a,true);
 for(const a of remaining)if(!assigned.has(a.id)&&!take(a,false))return null;
 if([...buckets.values()].some(x=>x.length)||assigned.size!==before.sessions.length)return null;
 return {...before,sessions:before.sessions.map(a=>assigned.get(a.id)!)};
}
export function generateStandaloneDraft(before:AppState,options:GenerationOptions,reservations:Reservation[]=[],incidents:Incident[]=[],onProgress?:(p:SolverProgress)=>void){
 const valid=validateState(before);if(!valid.valid)throw Error(valid.error);
 const sem=options.semesterId;if(!['S1','S2'].includes(sem)||!['course','degree','faculty'].includes(options.scope))throw Error('Ámbito inválido.');
 const eligible=before.subjects.filter(s=>s.semesterId===sem&&before.courses.find(c=>c.id===s.courseId)?.semesters[sem].enabled&&(options.scope==='faculty'||(options.scope==='course'?s.courseId===options.courseId:s.degreeId===options.degreeId)));
 if(!eligible.length)throw Error('No hay ofertas habilitadas en el ámbito.');
 if(!Number.isSafeInteger(options.seed)||options.seed!<1||options.seed!>2147483640||!Number.isInteger(options.multiStartRuns)||options.multiStartRuns!<1||options.multiStartRuns!>5)throw Error('Semilla o número de intentos inválido.');
 if(incidents.length)throw Error('Existen incidencias semanales en esta vista. Guarda una versión y resuélvelas antes de regenerar: los identificadores pueden cambiar.');
 const reserveErrors=validateReservations(before,sem,reservations,incidents);if(reserveErrors.length)throw Error('Reservas no válidas: '+reserveErrors.join(' · '));
 const opts={...options,respectLocked:true,syncLinkedGroups:true,enforceProfessorMaxHours:true};
 const result=generateAutomatedSchedule(before,opts,onProgress,reservations);
 const candidate={...before,sessions:result.sessions};const structure=validateState(candidate);if(!structure.valid)throw Error('Resultado estructuralmente inválido: '+structure.error);
 const scopeErrors=semesterScopeErrors(before,candidate,sem);if(scopeErrors.length)throw Error(scopeErrors.join(' · '));
 const afterReservationErrors=validateReservations(candidate,sem,reservations,[]);
 const strict=validateScheduleIndependently(candidate,sem,{distinguishOccurrences:true});
 const reasons:string[]=[];
 if(opts.enforceProfessorMaxHours===false)reasons.push('Exploratoria: no se admite como edición ordinaria.');
 if(result.report.totalPlaced!==result.report.totalRequested||result.report.issues.length||!result.report.transitionValidation||result.report.transitionValidation.violations.length)reasons.push('La generación no acredita la conservación y completitud del ámbito.');
 if(afterReservationErrors.length)reasons.push('Reservas incompatibles: '+afterReservationErrors.join(' · '));
 const projected=reasons.length?null:projectGeneratedDraft(before,result.sessions,sem);
 if(!projected&&!reasons.length)reasons.push('La nueva topología de sesiones no coincide con los identificadores del expediente R25.');
 if(projected){const e=academicTransitionErrors(before,projected,sem);if(e.length)reasons.push(...e);}
 return {options:opts,result,candidate,strict,afterReservationErrors,reasons,projected:reasons.length?null:projected,recordsBefore:before.sessions.filter(s=>s.semesterId===sem).length,recordsAfter:candidate.sessions.filter(s=>s.semesterId===sem).length,unassignedOffers:eligible.filter(s=>!s.professorId).length,scopeOffers:eligible.length};
}
export type StandaloneGenerationDraft=ReturnType<typeof generateStandaloneDraft>;
export function generatedWeeklyRows(draft:StandaloneGenerationDraft,courseId:string,week:number){if(!Number.isInteger(week)||week<1||week>15)return [];const st=draft.candidate;return st.sessions.filter(s=>s.semesterId===draft.options.semesterId&&s.courseId===courseId&&sessionInTeachingWeek(st,s,week)).sort((a,b)=>st.config.activeDays.indexOf(a.day)-st.config.activeDays.indexOf(b.day)||st.config.timeSlots.findIndex(t=>t.id===a.slotId)-st.config.timeSlots.findIndex(t=>t.id===b.slotId));}
