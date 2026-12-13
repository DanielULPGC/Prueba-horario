import type {AppState,ScenarioSnapshot} from '../types/schedule';
import {validateState} from './stateValidation';
import {parseLedgers,type WeeklyLedgers} from './weeklyLedger';
import {validateVersion,type Version} from './versionHistory';
import {decodeScenarios} from './scenarios';

/** Copia completa: un solo archivo con todo lo que la aplicación guarda en el navegador. */
export const FULL_BACKUP_FORMAT='educ-copia-completa';
export const MAX_FULL_BACKUP=32*1024*1024;
export type FullBackup={state:AppState;weekly:WeeklyLedgers;versions:Version[];scenarios:ScenarioSnapshot[]};

export function encodeFullBackup(b:FullBackup,exported=new Date().toISOString()):string{
 return JSON.stringify({format:FULL_BACKUP_FORMAT,exported,state:b.state,weekly:b.weekly,versions:b.versions,scenarios:b.scenarios});
}
export function isFullBackup(raw:unknown):boolean{
 return !!raw&&typeof raw==='object'&&(raw as {format?:unknown}).format===FULL_BACKUP_FORMAT;
}
/** Valida todo antes de devolver nada: una copia dañada no se aplica a medias. */
export function decodeFullBackup(raw:unknown):FullBackup{
 if(!isFullBackup(raw))throw new Error('El archivo no es una copia completa.');
 const r=raw as Record<string,unknown>;
 const check=validateState(r.state);
 if(!check.valid||!check.data)throw new Error(check.error??'El horario de la copia no es válido.');
 if(!Array.isArray(r.versions)||!Array.isArray(r.scenarios))throw new Error('Copia incompleta.');
 return {state:check.data,weekly:parseLedgers(r.weekly),versions:(r.versions as Version[]).map(validateVersion),scenarios:decodeScenarios(JSON.stringify(r.scenarios))};
}
