import {useCallback,useEffect,useRef,useState} from 'react';
import {daysToRemind,noteBackup,noteChange,parseBackupLog,snooze,type BackupLog} from '../engine/backupReminder';

const KEY='educ_backup_log_v1';
const read=():BackupLog=>{try{return parseBackupLog(localStorage.getItem(KEY));}catch{return {};}};

/** `watched` son los datos que entran en la copia; `hasWork`, si ya hay trabajo propio cuando aún no existe registro. */
export function useBackupReminder(watched:unknown[],hasWork:boolean){
 const [log,setLog]=useState<BackupLog>(read);
 const seen=useRef(watched);
 const update=useCallback((change:(log:BackupLog)=>BackupLog)=>{
  const before=read(),next=change(before);
  if(next!==before)try{localStorage.setItem(KEY,JSON.stringify(next));}catch{/* sin almacenamiento solo se pierde el aviso */}
  setLog(next);
 },[]);
 useEffect(()=>{if(hasWork)update(l=>l.last||l.pendingSince?l:noteChange(l,new Date()));
 // Solo al abrir la aplicación.
 },[]);
 useEffect(()=>{
  if(watched.every((v,i)=>v===seen.current[i]))return;
  seen.current=watched;update(l=>noteChange(l,new Date()));
 },watched);
 return {last:log.last,days:daysToRemind(log,new Date()),done:()=>update(()=>noteBackup(new Date())),later:()=>update(l=>snooze(l,new Date()))};
}
