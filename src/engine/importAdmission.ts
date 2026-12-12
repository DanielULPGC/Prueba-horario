import type {AppState} from '../types/schedule';
import type {ParsedImportPreview} from '../utils/excelCsv';
import {validateState} from './stateValidation';
import {validateScheduleIndependently} from './independentValidator';
import {detectConflicts} from './conflictDetector';

// Import is append-only. Changes/deletions belong to explicit editors or full JSON restore.
type ImportPatch=Pick<ParsedImportPreview,'rooms'|'professors'|'subjects'|'sessions'|'removedSessionIds'>;
/** Un cuadrante sustituye el horario del grupo. Sus conflictos se muestran antes de aplicar, no lo impiden. */
function prepareGridImport(base:AppState,patch:ImportPatch&{removedSessionIds:string[]}):AppState{
  const removed=new Set(patch.removedSessionIds);
  for(const id of removed){const row=base.sessions.find(s=>s.id===id);if(!row||row.locked)throw new Error('No se puede retirar la sesión '+id);}
  const candidate={...base,subjects:[...base.subjects,...structuredClone(patch.subjects)],sessions:[...base.sessions.filter(s=>!removed.has(s.id)),...structuredClone(patch.sessions)]};
  const valid=validateState(candidate);if(!valid.valid)throw new Error('Importación rechazada: '+valid.error);
  return candidate;
}
export function prepareGenericImport(base:AppState,patch:ImportPatch):AppState{
  const checked=validateState(base);if(!checked.valid)throw new Error('Estado de referencia inválido: '+checked.error);
  if(patch.removedSessionIds)return prepareGridImport(base,{...patch,removedSessionIds:patch.removedSessionIds});
  const add=<T extends {id:string}>(original:T[],incoming:T[],label:string):T[]=>{
    const ids=new Set(original.map(x=>x.id));for(const row of incoming){if(ids.has(row.id))throw new Error(`${label}: identificador existente o duplicado ${row.id}`);ids.add(row.id);}return [...original,...structuredClone(incoming)];
  };
  const candidate={...base,rooms:add(base.rooms,patch.rooms,'Aulas'),professors:add(base.professors,patch.professors,'Docentes'),subjects:add(base.subjects,patch.subjects,'Ofertas'),sessions:add(base.sessions,patch.sessions,'Sesiones')};
  const valid=validateState(candidate);if(!valid.valid)throw new Error('Importación rechazada: '+valid.error);
  const norm=(s:string)=>s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const checkNewKeys=<T>(old:T[],added:T[],key:(x:T)=>string,label:string)=>{const seen=new Set(old.map(key));for(const r of added){const k=key(r);if(seen.has(k))throw new Error(`${label}: identidad semántica duplicada ${k}`);seen.add(k);}};
  checkNewKeys(base.rooms,patch.rooms,r=>norm(r.name),'Aula');
  checkNewKeys(base.professors,patch.professors,p=>norm(p.name),'Docente');
  checkNewKeys(base.subjects,patch.subjects,s=>JSON.stringify([s.courseId,s.semesterId,norm(s.name)]),'Oferta');
  checkNewKeys(base.subjects.filter(s=>s.code),patch.subjects.filter(s=>s.code),s=>JSON.stringify([s.courseId,s.semesterId,s.code]),'Código de oferta');
  checkNewKeys(base.sessions,patch.sessions,s=>JSON.stringify([s.courseId,s.semesterId,s.subjectId,s.day,s.slotId,s.periodId??'',s.kind,s.parallelRoomId??'']),'Sesión');
  for(const s of patch.subjects){if(!candidate.courses.find(c=>c.id===s.courseId)?.semesters[s.semesterId].enabled)throw new Error('Oferta en semestre deshabilitado: '+s.id);if(s.sharedOfferKey||s.attendanceByKind||s.periodBlockRequirements)throw new Error('Use el editor documental para evidencias o vínculos: '+s.id);}
  for(const s of patch.sessions){
    const course=candidate.courses.find(c=>c.id===s.courseId)!,sub=candidate.subjects.find(x=>x.id===s.subjectId)!;const sem=course.semesters[s.semesterId];
    if(sem.weekPeriods?.length&&!s.periodId)throw new Error('Falta periodo explícito: '+s.subjectId);
    if(sub.sharedOfferKey||s.sharedOfferKey)throw new Error('Use generación coordinada o edición revisada para ofertas compartidas: '+s.subjectId);
    if((sem.parallelRoomIds?.length??0)>1&&(!s.parallelRoomId||!sem.parallelRoomIds!.includes(s.parallelRoomId)))throw new Error('Falta aula paralela válida: '+s.subjectId);
  }
  // Existing problems remain visible; only new independent violations block this additive operation.
  for(const sem of ['S1','S2'] as const){
    const key=(x:{code:string;sessionIds:string[];detail:string})=>JSON.stringify([x.code,[...x.sessionIds].sort(),x.detail]);
    const previous=new Set(validateScheduleIndependently(base,sem).violations.map(key));
    const added=validateScheduleIndependently(candidate,sem).violations.filter(x=>!previous.has(key(x)));
    if(added.length)throw new Error(`Importación introduce hallazgos independientes (${sem}, ${added.length}): ${added.slice(0,3).map(x=>x.code+' '+x.detail).join('; ')}`);
    const hard=(x:ReturnType<typeof detectConflicts>[number])=>x.severity==='error'||x.type==='excess_sessions';
    const detectorKey=(x:ReturnType<typeof detectConflicts>[number])=>JSON.stringify([x.type,[...x.sessionIds].sort(),x.detail]);
    const known=new Set(detectConflicts(base,sem).filter(hard).map(detectorKey));
    const newHard=detectConflicts(candidate,sem).filter(x=>hard(x)&&!known.has(detectorKey(x)));
    if(newHard.length)throw new Error(`Importación introduce conflictos o exceso de sesiones (${sem}): ${newHard.slice(0,3).map(x=>x.type+' '+x.detail).join('; ')}`);
  }
  return candidate;
}

export function applyGenericImportIfCurrent(current:AppState,base:AppState,patch:ImportPatch):AppState{
  if(current!==base)return current;
  return prepareGenericImport(current,patch);
}
