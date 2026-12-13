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
  const detectorErrors = structural.valid ? detectConflicts(candidate, options.semesterId).filter(c=>c.severity==='error'||c.type==='professor_overload').length : null;
  const reasons: string[]=[];
  if(options.enforceProfessorMaxHours===false) reasons.push('Modo exploratorio: vuelve a generar con la carga docente activada.');
  if(!structural.valid) reasons.push(`Propuesta estructuralmente incorrecta: ${structural.error}`);
  if(result.report.totalPlaced!==result.report.totalRequested || result.report.issues.length) reasons.push('Quedan bloques pendientes de colocar.');
  if(result.report.remainingErrors || detectorErrors===null || detectorErrors>0) reasons.push('El detector de restricciones comunica incumplimientos.');
  if(!result.report.independentValidation || result.report.independentValidation.violations.length || !strict || strict.violations.length) reasons.push('El control independiente no está completo o identifica incumplimientos.');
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
