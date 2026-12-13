import type {AppState, SemesterId} from '../types/schedule';
import {validateState} from './stateValidation';
import {detectConflicts} from './conflictDetector';
import {validateScheduleIndependently} from './independentValidator';
import {weeklyQuality} from './weeklyQuality';

/** La aplicación no aprueba horarios: todo documento sale rotulado como borrador. Las incidencias
 *  se advierten, pero solo un estado ilegible impide exportar. */
export function assessPublication(state:AppState, semesters:readonly SemesterId[]){
 const label='BORRADOR — SIN APROBACIÓN INSTITUCIONAL';
 if(!semesters.length||semesters.some(s=>s!=='S1'&&s!=='S2'))return {label,status:'INVALID_STATE' as const,canExportDraft:false,canDistributeSchedule:false,details:[],reason:'Ámbito de publicación inválido'};
 const structural=validateState(state);
 if(!structural.valid)return {label,status:'INVALID_STATE' as const,canExportDraft:false,canDistributeSchedule:false,details:[],reason:structural.error??'Estado inválido'};
 try {
  const details=[...new Set(semesters)].map(semester=>{
   const conflicts=detectConflicts(state,semester), independent=validateScheduleIndependently(state,semester),quality=weeklyQuality(state,semester);
   return {semester,errors:conflicts.filter(c=>c.severity==='error').length,warnings:conflicts.filter(c=>c.severity==='warning').length,independentErrors:independent.violations.length,unassigned:independent.unassignedProfessorSessions,missingOffers:quality.missingOffers,observedWithoutRequirements:quality.observedWithoutRequirements,unassessed:quality.unassessedSessions,roomOccupiedMinutes:quality.roomOccupiedMinutes,logicalSessionMinutes:quality.logicalSessionMinutes,assessedGroupShifts:quality.assessedGroupShifts,excludedGroupShifts:quality.excludedGroupShifts,gapMinutes:quality.gapMinutes,buildingSwitches:quality.buildingSwitches};
  });
  const hard=details.some(d=>d.errors||d.independentErrors);
  const incomplete=details.some(d=>d.warnings||d.unassigned||d.missingOffers||d.observedWithoutRequirements||d.unassessed);
  return {label,status:hard?'WITH_CONFLICTS' as const:incomplete?'PENDING_EVIDENCE' as const:'CHECKS_PASSED' as const,canExportDraft:true,canDistributeSchedule:true,details,reason:hard?'El horario tiene incidencias sin resolver (por ejemplo, solapamientos). Revíselas antes de difundirlo.':incomplete?'Hay datos pendientes de completar (por ejemplo, profesorado sin asignar). Revíselo antes de difundirlo.':'Sin incidencias en las comprobaciones de la aplicación, que no sustituyen la aprobación del centro.'};
 }catch(e){return {label,status:'CHECK_FAILED' as const,canExportDraft:false,canDistributeSchedule:false,details:[],reason:e instanceof Error?e.message:String(e)};}
}
