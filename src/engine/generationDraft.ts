import {sessionInTeachingWeek} from './academicCalendar';
import type { AppState, GenerationOptions, ScheduledSession, SemesterId } from '../types/schedule';
import type { SolverResult } from './schedulerSolver';
import { validateState } from './stateValidation';
import { validateScheduleIndependently } from './independentValidator';
import { detectConflicts } from './conflictDetector';

/** A working proposal is never the active timetable. Keep the exact source reference
 * for compare-before-apply; the store uses immutable state updates. */
export function createGenerationDraft(base: AppState, options: GenerationOptions, result: SolverResult) {
  const candidate: AppState = {...base, sessions: result.sessions};
  const structural = validateState(candidate);
  const strict = structural.valid ? validateScheduleIndependently(candidate, options.semesterId) : null;
  const detectorErrors = structural.valid ? detectConflicts(candidate, options.semesterId).filter(c=>c.severity==='error'||c.type==='room_capacity_exceeded'||c.type==='professor_overload').length : null;
  const reasons: string[]=[];
  if(options.enforceRoomCapacity===false || options.enforceProfessorMaxHours===false) reasons.push('Modo exploratorio: vuelve a generar con aforo y carga docente activados.');
  if(!structural.valid) reasons.push(`Propuesta estructuralmente incorrecta: ${structural.error}`);
  if(result.report.totalPlaced!==result.report.totalRequested || result.report.issues.length) reasons.push('Quedan bloques pendientes de colocar.');
  if(result.report.remainingErrors || detectorErrors===null || detectorErrors>0) reasons.push('El detector de restricciones comunica incumplimientos.');
  if(!result.report.independentValidation || result.report.independentValidation.violations.length || result.report.independentValidation.unknownAttendanceSessions || !strict || strict.violations.length || strict.unknownAttendanceSessions) reasons.push('El control independiente no está completo o identifica incumplimientos o matrícula desconocida.');
  if(!result.report.transitionValidation || result.report.transitionValidation.violations.length) reasons.push('El control de conservación y completitud no se supera.');
  return {base, options:{...options}, result, candidate, strict, detectorErrors, reasons};
}
export type GenerationDraft = ReturnType<typeof createGenerationDraft>;
export function draftCanApply(draft: GenerationDraft, current: AppState): boolean {
  return draft.base===current && draft.reasons.length===0;
}
export function draftGroups(draft: GenerationDraft): string[] {
  const sem=draft.options.semesterId;
  const ids=new Set<string>();
  // Include groups with unchanged sessions and groups whose entire timetable is missing.
  for(const s of [...draft.base.sessions,...draft.candidate.sessions]) if(s.semesterId===sem)ids.add(s.courseId);
  for(const s of draft.base.subjects)if(s.semesterId===sem && (draft.options.scope==='faculty'||(draft.options.scope==='degree'&&s.degreeId===draft.options.degreeId)||(draft.options.scope==='course'&&s.courseId===draft.options.courseId)))ids.add(s.courseId);
  return draft.base.courses.filter(c=>ids.has(c.id)).map(c=>c.id);
}
export function weeklyDraftRows(state: AppState, semester: SemesterId, courseId:string, week:number): ScheduledSession[] {
  if(!Number.isInteger(week)||week<1||week>15)return [];
  const course=state.courses.find(c=>c.id===courseId);if(!course)return [];
  const days=state.config.activeDays,slots=new Map(state.config.timeSlots.map(s=>[s.id,s.startHour]));
  return state.sessions.filter(s=>{
    if(s.semesterId!==semester||s.courseId!==courseId)return false;
    // Unknown periods must not be presented as a verified weekly interval.
    if(course.semesters[semester].weekPeriods?.length&&!course.semesters[semester].weekPeriods?.some(p=>p.id===s.periodId))return false;
    return sessionInTeachingWeek(state,s,week);
  }).sort((a,b)=>days.indexOf(a.day)-days.indexOf(b.day)||(slots.get(a.slotId)??0)-(slots.get(b.slotId)??0)||a.subjectId.localeCompare(b.subjectId));
}
export function draftCapacityGroups(draft: GenerationDraft) {
  const map=new Map<string,{subjectIds:string[];kind:string;blocks:number;tasks:number;required:number;maximum:number|null;unknown:boolean;estimated:boolean;roomIds:string[]}>();
  for(const d of draft.result.report.taskDomains??[]){
    // Also show deficits in the exploratory run, where the solver deliberately did not enforce capacity.
    if(d.maximumCompatibleCapacity===null || d.requiredCapacityEstimate<=d.maximumCompatibleCapacity)continue;
    const key=JSON.stringify([[...d.subjectIds].sort(),d.kind,d.requiredCapacityEstimate,d.maximumCompatibleCapacity,d.compatibleRoomIds??[]]);
    const entry=map.get(key)??{subjectIds:d.subjectIds,kind:d.kind??'normal',blocks:0,tasks:0,required:d.requiredCapacityEstimate,maximum:d.maximumCompatibleCapacity,unknown:false,estimated:false,roomIds:d.compatibleRoomIds??[]};
    entry.blocks+=d.requestedBlocks;entry.tasks++;entry.unknown ||= Boolean(d.attendanceUnknown);entry.estimated ||= Boolean(d.attendanceEstimated);map.set(key,entry);
  }
  return [...map.values()].sort((a,b)=>(b.required-(b.maximum??0))-(a.required-(a.maximum??0)));
}

/** Second, explicit route: a complete proposal whose only findings are over-capacity
 * computed from ESTIMATED attendance. Verified over-capacity, unknown attendance,
 * unplaced blocks, teacher overload or any other finding keep it blocked.
 * `draftCanApply` is unchanged; callers must ask for explicit confirmation. */
export function draftCapacityEstimateOnly(draft: GenerationDraft, current: AppState): {base: number; proposal: number} | null {
  const {report} = draft.result, semester = draft.options.semesterId;
  const independent = report.independentValidation, transition = report.transitionValidation;
  if (draft.base !== current || !draft.strict || !independent || !transition) return null;
  if (report.totalPlaced !== report.totalRequested || report.issues.length || transition.violations.length) return null;
  const findings = [...draft.strict.violations, ...independent.violations];
  if (!findings.length || findings.some(v => v.code !== 'CAPACITY_ESTIMATE')) return null;
  if (draft.strict.unknownAttendanceSessions || independent.unknownAttendanceSessions) return null;
  if (detectConflicts(draft.candidate, semester).some(c => c.severity === 'error' || c.type === 'professor_overload')) return null;
  const count = (state: AppState) => detectConflicts(state, semester).filter(c => c.type === 'room_capacity_exceeded').length;
  return {base: count(draft.base), proposal: count(draft.candidate)};
}
