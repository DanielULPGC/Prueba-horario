import {useCallback,useEffect,useRef,useState} from 'react';
import {MAX_VERSIONS,validateVersion,type Version} from '../engine/versionHistory';

/** IndexedDB: cada versión es una copia completa y no cabe holgadamente en localStorage. */
const DB='educ_horarios_versions',STORE='versions';
function open():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1);
  request.onupgradeneeded=()=>{request.result.createObjectStore(STORE,{keyPath:'id'});};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error??new Error('Almacén de versiones no disponible.'));
 });
}
async function run<T>(mode:IDBTransactionMode,work:(store:IDBObjectStore)=>IDBRequest<T>|void):Promise<T|undefined>{
 const db=await open();
 try{
  return await new Promise<T|undefined>((resolve,reject)=>{
   const tx=db.transaction(STORE,mode),request=work(tx.objectStore(STORE));
   tx.oncomplete=()=>resolve(request?request.result:undefined);
   tx.onerror=tx.onabort=()=>reject(tx.error??new Error('No se pudo completar la operación.'));
  });
 }finally{db.close();}
}
const newestFirst=(a:Version,b:Version)=>b.created.localeCompare(a.created);
const message=(e:unknown)=>e instanceof Error?e.message:String(e);

export function useVersions(){
 const [versions,setVersions]=useState<Version[]>([]),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const current=useRef(versions);
 const reload=useCallback(async()=>{
  try{
   const all=((await run<Version[]>('readonly',s=>s.getAll()))??[]) as Version[];
   const valid:Version[]=[];let damaged=0;
   for(const v of all){try{valid.push(validateVersion(v));}catch{damaged++;}}
   current.current=valid.sort(newestFirst);setVersions(current.current);
   setError(damaged?`${damaged} versiones no se pueden leer; se conservan sin modificar.`:'');
  }catch(e){setError(`Historial no disponible en este navegador: ${message(e)}`);}
  setReady(true);
 },[]);
 useEffect(()=>{void reload();},[reload]);
 const add=useCallback(async(version:Version)=>{
  if(current.current.length>=MAX_VERSIONS)throw new Error(`Límite de ${MAX_VERSIONS} versiones: descarga o elimina alguna.`);
  validateVersion(version);await run('readwrite',s=>{s.add(version);});await reload();
 },[reload]);
 const remove=useCallback(async(id:string)=>{await run('readwrite',s=>{s.delete(id);});await reload();},[reload]);
 const replaceAll=useCallback(async(next:Version[])=>{next.forEach(validateVersion);await run('readwrite',s=>{s.clear();for(const v of next)s.put(v);});await reload();},[reload]);
 return {versions,error,ready,add,remove,replaceAll};
}
export type VersionStore=ReturnType<typeof useVersions>;
