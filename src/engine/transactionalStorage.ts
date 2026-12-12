import type {AppState,ScenarioSnapshot} from '../types/schedule';
import {validateState} from './stateValidation';
import {decodeScenarios} from './scenarios';

// Experimental isolated adapter. Not the active store and not a migration.
export type WorkspacePayload={state:AppState;scenarios:ScenarioSnapshot[]};
export type WorkspaceRevision={revision:number;payload:WorkspacePayload};
const STORE='workspace', HEAD='head', PREVIOUS='previous';
function validatePayload(payload:WorkspacePayload){
  if(!payload||!validateState(payload.state).valid)throw new Error('Estado de trabajo inválido');
  decodeScenarios(JSON.stringify(payload.scenarios));
}
function validRevision(value:unknown):value is WorkspaceRevision{
  if(!value||typeof value!=='object')return false;
  const r=value as WorkspaceRevision;if(!Number.isSafeInteger(r.revision)||r.revision<1)return false;
  try{validatePayload(r.payload);return true;}catch{return false;}
}
export function openWorkspaceDatabase(name='educ_workspace_r06_experimental'):Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(name,1);let settled=false;
    request.onupgradeneeded=()=>{request.result.createObjectStore(STORE);};
    request.onerror=()=>{settled=true;reject(request.error??new Error('No se pudo abrir IndexedDB'));};
    request.onblocked=()=>{settled=true;reject(new Error('Apertura bloqueada por otra conexión'));};
    request.onsuccess=()=>{const db=request.result;if(settled){db.close();return;}settled=true;db.onversionchange=()=>db.close();resolve(db);};
  });
}
/** Consistent read of head and previous in one transaction. Invalid contents are
 * returned as an error; never silently replaced. */
export function readWorkspace(db:IDBDatabase):Promise<{head:WorkspaceRevision|null;previous:WorkspaceRevision|null}>{
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,'readonly'),s=tx.objectStore(STORE),h=s.get(HEAD),p=s.get(PREVIOUS);
    tx.onabort=()=>reject(tx.error??new Error('Lectura abortada'));
    tx.oncomplete=()=>{
      const head=h.result,previous=p.result;
      if((head!==undefined&&!validRevision(head))||(previous!==undefined&&!validRevision(previous))||(previous!==undefined&&(head===undefined||previous.revision!==head.revision-1))||(head!==undefined&&head.revision>1&&previous===undefined)){reject(new Error('Cadena de revisiones incoherente; no se sobrescribe'));return;}
      resolve({head:head??null,previous:previous??null});
    };
  });
}
/** Compare-and-swap inside a single readwrite transaction. The state and scenario
 * inventory commit together; retain the preceding revision. A stale writer or
 * malformed stored revision aborts without writing. Resolve only on completion. */
export async function commitWorkspace(db:IDBDatabase,expected:number|null,payload:WorkspacePayload):Promise<WorkspaceRevision>{
  const copy=structuredClone(payload);validatePayload(copy);
  if(expected!==null&&(!Number.isSafeInteger(expected)||expected<1))throw new Error('Revisión esperada inválida');
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,'readwrite'),s=tx.objectStore(STORE),h=s.get(HEAD),p=s.get(PREVIOUS);let next:WorkspaceRevision|undefined,reason:Error|undefined;
    const abort=(msg:string)=>{reason=new Error(msg);tx.abort();};
    tx.onabort=()=>reject(reason??tx.error??new Error('Guardado abortado'));
    tx.oncomplete=()=>{if(next)resolve(next);else reject(new Error('Sin revisión confirmada'));};
    p.onsuccess=()=>{
      const head=h.result,previous=p.result;
      if((head!==undefined&&!validRevision(head))||(previous!==undefined&&!validRevision(previous))||(previous!==undefined&&(head===undefined||previous.revision!==head.revision-1))||(head!==undefined&&head.revision>1&&previous===undefined)){abort('Cadena de revisiones incoherente');return;}
      if((head?.revision??null)!==expected){abort('Revisión obsoleta; no se sobrescribe');return;}
      if(expected===Number.MAX_SAFE_INTEGER){abort('Límite de revisión');return;}
      next={revision:(expected??0)+1,payload:copy};
      try{if(head!==undefined)s.put(head,PREVIOUS);s.put(next,HEAD);}catch(e){abort(e instanceof Error?e.message:String(e));}
    };
  });
}
/** Explicit restoration, as a new revision. Never rewinds revision numbers. */
export async function restorePreviousWorkspace(db:IDBDatabase,expected:number):Promise<WorkspaceRevision>{
  const snapshot=await readWorkspace(db);
  if(snapshot.head?.revision!==expected||!snapshot.previous)throw new Error('No hay revisión anterior vigente para restaurar');
  return commitWorkspace(db,expected,snapshot.previous.payload);
}
