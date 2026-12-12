import {useCallback,useRef,useState} from 'react';
import type {SemesterId} from '../types/schedule';
import {decodeLedgers,encodeLedgers,type SemesterLedger,type WeeklyLedgers} from '../engine/weeklyLedger';
import {guardedWrite} from '../engine/scenarios';

export const WEEKLY_STORAGE_KEY='educ_horarios_ulpgc_weekly_v1';

function load(){
 let raw:string|null=null;
 try{raw=localStorage.getItem(WEEKLY_STORAGE_KEY);return {ledgers:decodeLedgers(raw),raw,error:''};}
 catch(e){return {ledgers:{} as WeeklyLedgers,raw,error:`Registro semanal protegido: ${e instanceof Error?e.message:String(e)} No se sobrescribirá.`};}
}

export function useWeeklyLedgers(){
 const [initial]=useState(load);
 const [ledgers,setLedgers]=useState<WeeklyLedgers>(initial.ledgers);
 const [warning,setWarning]=useState(initial.error);
 const current=useRef(ledgers),storedRaw=useRef(initial.raw),blocked=useRef(Boolean(initial.error));
 const replaceAll=useCallback((next:WeeklyLedgers):boolean=>{
  if(blocked.current)return false;
  try{storedRaw.current=guardedWrite(localStorage,WEEKLY_STORAGE_KEY,storedRaw.current,encodeLedgers(next));}
  catch(e){setWarning(`Registro semanal no guardado: ${e instanceof Error?e.message:String(e)}`);return false;}
  current.current=next;setLedgers(next);setWarning('');return true;
 },[]);
 const setSemester=useCallback((sem:SemesterId,value:SemesterLedger|null)=>{
  const next={...current.current};
  if(value&&(value.incidents.length||value.reservations.length))next[sem]=value;else delete next[sem];
  return replaceAll(next);
 },[replaceAll]);
 return {ledgers,warning,blocked:Boolean(initial.error),recoveryRaw:initial.error?initial.raw:null,setSemester,replaceAll};
}
export type WeeklyStore=ReturnType<typeof useWeeklyLedgers>;
