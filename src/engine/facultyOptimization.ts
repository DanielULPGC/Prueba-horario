import type {AppState,SemesterId,ScheduledSession} from '../types/schedule';
import {validateState} from './stateValidation';
import {validateScheduleIndependently} from './independentValidator';
import {relocationCanApply,type Destination,type Relocation} from './sessionRelocation';
import {studentProfile,defaultStudentPreferences,optimizeStudentGroup} from './studentOptimization';
export type FacultyOptions={budget:number;maxMoves:number;allowDayChange:boolean};
export const defaultFacultyOptions:FacultyOptions={budget:48,maxMoves:8,allowDayChange:false};
type Report=ReturnType<typeof validateScheduleIndependently>;
const issueKey=(v:Report['violations'][number])=>JSON.stringify([v.code,[...v.sessionIds].sort(),v.detail]);
const unchanged=(a:ScheduledSession,b:ScheduledSession)=>a.day===b.day&&a.slotId===b.slotId&&a.roomId===b.roomId&&a.parallelRoomId===b.parallelRoomId;
function quality(state:AppState,semester:SemesterId){const map=new Map<string,ReturnType<typeof studentProfile>>();for(const c of state.courses)if(c.semesters[semester].enabled&&state.sessions.some(s=>s.semesterId===semester&&s.courseId===c.id))map.set(c.id,studentProfile(state,semester,c.id));return map;}
function comparable(a:ReturnType<typeof quality>,b:ReturnType<typeof quality>){return a.size===b.size&&[...a].every(([id,x])=>{const y=b.get(id);return !!y&&x.weeks.every((m,i)=>Boolean(m)===Boolean(y.weeks[i]));});}
function metrics(r:Report,q:ReturnType<typeof quality>){return {records:r.checkedSessions,other:r.violations.length,unassigned:r.unassignedProfessorSessions,groups:q.size,assessed:[...q.values()].reduce((n,x)=>n+x.assessed,0),excluded:[...q.values()].reduce((n,x)=>n+x.excluded,0),gaps:[...q.values()].reduce((n,x)=>n+x.totals.gaps,0),travel:[...q.values()].reduce((n,x)=>n+x.totals.travel,0),longDays:[...q.values()].reduce((n,x)=>n+x.totals.longDays,0),score:[...q.values()].reduce((n,x)=>n+x.score,0)};}
type Move={ids:string[];positions:{id:string;from:Destination;to:Destination}[];destination:Destination;studentDelta:number};
export type FacultyResult={base:AppState;semester:SemesterId;sessions:ScheduledSession[];before:ReturnType<typeof metrics>;after:ReturnType<typeof metrics>;moves:Move[];tested:number;screened:number;groupsVisited:number;changedRecords:number;stop:string};
export type FacultyProgress={tested:number;moves:number;stage:string};
/** Coordinated, bounded semester-wide local search. No new sessions or changes to documentary data. */
export function* facultyOptimizationSteps(base:AppState,semester:SemesterId,o=defaultFacultyOptions):Generator<FacultyProgress,FacultyResult,void>{
 const v=validateState(base);if(!v.valid)throw Error(v.error);if(!['S1','S2'].includes(semester)||!Number.isInteger(o.budget)||o.budget<1||o.budget>120||!Number.isInteger(o.maxMoves)||o.maxMoves<1||o.maxMoves>20||typeof o.allowDayChange!=='boolean')throw Error('Configuración de búsqueda incorrecta.');
 let state=base,r=validateScheduleIndependently(state,semester),q=quality(state,semester);const initial=r,before=metrics(r,q),moves:Move[]=[];let tested=0,screened=0,groupsVisited=0;
 function admit(p:Relocation){if(!relocationCanApply(p,state))return false;const next={...state,sessions:p.sessions},nr=validateScheduleIndependently(next,semester),old=new Set(r.violations.map(issueKey));if(nr.violations.some(x=>!old.has(issueKey(x))))return false;
 const nq=new Map(q);for(const id of new Set(state.sessions.filter(s=>p.ids.includes(s.id)).map(s=>s.courseId)))nq.set(id,studentProfile(next,semester,id));if(!comparable(q,nq))return false;const gain=metrics(r,q).score-metrics(nr,nq).score;if(gain<=1e-8)return false;
 const position=(s:ScheduledSession):Destination=>({day:s.day,slotId:s.slotId,roomId:s.roomId});const positions=p.ids.map(id=>({id,from:position(state.sessions.find(s=>s.id===id)!),to:position(next.sessions.find(s=>s.id===id)!)}));
 moves.push({ids:[...p.ids],positions,destination:p.destination,studentDelta:gain});state=next;r=nr;q=nq;return true;}
 // Recompute group profiles after every accepted move; never combine stale proposals.
 for(const id of [...q.keys()].sort((a,b)=>a.localeCompare(b))){if(tested>=o.budget||moves.length>=o.maxMoves)break;groupsVisited++;const search=optimizeStudentGroup(state,semester,id,{...defaultStudentPreferences,allowDayChange:o.allowDayChange},Math.min(2,o.budget-tested),2);tested+=search.tested;screened+=search.screened;for(const x of search.options)if(admit(x.proposal))break;yield {tested,moves:moves.length,stage:'Compactación'};}
 const old=new Set(initial.violations.map(issueKey));if(r.violations.some(x=>!old.has(issueKey(x)))||r.checkedSessions!==initial.checkedSessions)throw Error('Control final de conservación incumplido.');const previous=new Map(base.sessions.map(s=>[s.id,s]));const changedRecords=state.sessions.filter(s=>!unchanged(s,previous.get(s.id)!)).length;
 return {base,semester,sessions:state.sessions,before,after:metrics(r,q),moves,tested,screened,groupsVisited,changedRecords,stop:moves.length>=o.maxMoves?'Límite de movimientos':tested>=o.budget?'Límite de validaciones':'Barrido acotado finalizado'};
}
export function optimizeFaculty(base:AppState,semester:SemesterId,o=defaultFacultyOptions){const run=facultyOptimizationSteps(base,semester,o);let r=run.next();while(!r.done)r=run.next();return r.value;}
export function facultyCanApply(result:FacultyResult,current:AppState){return result.base===current&&result.changedRecords>0&&result.sessions!==current.sessions;}
