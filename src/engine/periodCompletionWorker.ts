import type {AppState} from '../types/schedule';
import type {PeriodCompletionResult} from './periodCompletion';
import {completeCoordinatedPeriods} from './sharedPeriodCompletion';
export type PeriodWorkerResponse={result:PeriodCompletionResult}|{error:string};
self.onmessage=(event:MessageEvent<{state:AppState;subjectId:string}>)=>{
 try{const msg:PeriodWorkerResponse={result:completeCoordinatedPeriods(event.data.state,event.data.subjectId)};self.postMessage(msg);}
 catch(e){const msg:PeriodWorkerResponse={error:e instanceof Error?e.message:String(e)};self.postMessage(msg);}
};
