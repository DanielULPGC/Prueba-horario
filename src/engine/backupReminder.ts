/** Recordatorio de copia: cuenta los días con cambios que aún no están en ninguna copia descargada. Solo guarda fechas. */
export type BackupLog={last?:string;pendingSince?:string;snoozedUntil?:string};
export const REMIND_AFTER_DAYS=7;
const DAY=86400000;
const iso=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))?v:undefined;

export function parseBackupLog(raw:string|null):BackupLog{
 try{
  const v=JSON.parse(raw??'{}') as Record<string,unknown>|null;
  if(!v||typeof v!=='object')return {};
  return {last:iso(v.last),pendingSince:iso(v.pendingSince),snoozedUntil:iso(v.snoozedUntil)};
 }catch{return {};}
}
/** Primer cambio sin copiar; los siguientes no retrasan el aviso. */
export const noteChange=(log:BackupLog,now:Date):BackupLog=>log.pendingSince?log:{...log,pendingSince:now.toISOString()};
export const noteBackup=(now:Date):BackupLog=>({last:now.toISOString()});
export const snooze=(log:BackupLog,now:Date):BackupLog=>({...log,snoozedUntil:new Date(now.getTime()+DAY).toISOString()});
/** Días con cambios sin copia, o null si todavía no toca avisar. */
export function daysToRemind(log:BackupLog,now:Date):number|null{
 if(!log.pendingSince||(log.snoozedUntil&&now.getTime()<Date.parse(log.snoozedUntil)))return null;
 const days=Math.floor((now.getTime()-Date.parse(log.pendingSince))/DAY);
 return days>=REMIND_AFTER_DAYS?days:null;
}
