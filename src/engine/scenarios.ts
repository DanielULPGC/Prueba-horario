import type {AppState, ScenarioSnapshot, SemesterId} from '../types/schedule';
import {validateState} from './stateValidation';
export const MAX_SCENARIOS=6;
export function createScenario(state:AppState,id:string,name:string,semesterId:SemesterId,createdAt:string,notes?:string):ScenarioSnapshot {
  const check=validateState(state);if(!check.valid)throw new Error(check.error);
  const fullState=structuredClone(state);
  return {id,name,semesterId,createdAt,notes,formatVersion:2,fullState,sessions:fullState.sessions.filter(s=>s.semesterId===semesterId)};
}
export function decodeScenarios(raw:string|null):ScenarioSnapshot[]{
  if(raw===null)return [];
  const items=JSON.parse(raw);if(!Array.isArray(items)||items.length>MAX_SCENARIOS)throw new Error('Inventario de escenarios inválido');
  const ids=new Set<string>();
  for(const s of items){
    if(!s||typeof s.id!=='string'||!s.id.trim()||ids.has(s.id)||typeof s.name!=='string'||!s.name.trim()||typeof s.createdAt!=='string'||!Number.isFinite(Date.parse(s.createdAt))||!['S1','S2'].includes(s.semesterId)||!Array.isArray(s.sessions)||s.sessions.some((x:unknown)=>!x||typeof x!=='object'||Array.isArray(x)))throw new Error('Escenario inválido');ids.add(s.id);
    if(s.formatVersion===undefined){if(s.fullState!==undefined)throw new Error('Versión ausente');continue;}
    if(s.formatVersion!==2||!validateState(s.fullState).valid||JSON.stringify(s.sessions)!==JSON.stringify(s.fullState.sessions.filter((x:AppState['sessions'][number])=>x.semesterId===s.semesterId)))throw new Error('Escenario completo incoherente');
  }
  return items;
}
export function scenarioCandidate(snapshot:ScenarioSnapshot):AppState {
  if(snapshot.formatVersion!==2||!snapshot.fullState)throw new Error('Escenario histórico sin catálogo: restaure su respaldo original');
  decodeScenarios(JSON.stringify([snapshot]));return structuredClone(snapshot.fullState);
}
export function scenarioDiff(current:AppState,candidate:AppState){
  const fields=['config','degrees','courses','rooms','professors','subjects','sharedAttendance','sessions'] as const;
  return fields.filter(k=>JSON.stringify(current[k])!==JSON.stringify(candidate[k]));
}
/** Single-key compare-before-write. Detects stale sequential writers, not an atomic
 * compare-and-swap between browser processes. No cross-tab transaction guarantee. */
export function guardedWrite(storage:Pick<Storage,'getItem'|'setItem'>,key:string,expected:string|null,next:string){
  const actual=storage.getItem(key);if(actual!==expected)throw new Error('El almacenamiento cambió en otra sesión; exporta tu trabajo antes de recargar.');
  if(actual!==next)storage.setItem(key,next);
  if(storage.getItem(key)!==next)throw new Error('No se pudo verificar el guardado');return next;
}
