import {sessionTeachingRange} from './academicCalendar';
import type {AppState,SemesterId} from '../types/schedule';
import {physicalClass,prepareRelocation,relocationCanApply,type Destination,type Relocation} from './sessionRelocation';
import {studentProfile,defaultStudentPreferences,optimizeStudentGroup} from './studentOptimization';
import {teacherProfile} from './teacherPlanning';
import {validateState} from './stateValidation';
export const alternativeProfiles=['balanced','student','teacher','rooms','stable','custom'] as const;
export type AlternativeProfile=typeof alternativeProfiles[number];
export const alternativeLabels:Record<AlternativeProfile,string>={balanced:'Equilibrado',student:'Alumnado',teacher:'Profesorado',rooms:'Espacios',stable:'Estabilidad',custom:'Personalizado'};
export type AlternativeWeights={student:number;teacher:number;rooms:number;changes:number};
export const defaultAlternativeWeights:AlternativeWeights={student:3,teacher:2,rooms:1,changes:1};
export type Alternative={proposal:Relocation;studentGain:number|null;teacherGain:number|null;seatGain:number;studentGroups:number;teacherCount:number;teacherComplete:boolean;changedRecords:number;studentDelta:{gapMinutes:number;buildingSwitches:number;days:number;longDayMinutes:number}|null};
// Scores are local deltas, not institutional quality certifications. Unknown is never a measured zero.
export function alternativeScore(a:Alternative,p:AlternativeProfile,w=defaultAlternativeWeights):number|null{
 if(p==='student')return a.studentGain;
 if(p==='teacher')return a.teacherComplete?a.teacherGain:null;
 if(p==='rooms')return a.seatGain/10;
 if(p==='stable')return -a.changedRecords;
 const weights=p==='balanced'?defaultAlternativeWeights:w;
 if((weights.student>0&&a.studentGain===null)||(weights.teacher>0&&(!a.teacherComplete||a.teacherGain===null)))return null;
 return (a.studentGain??0)*weights.student+(a.teacherGain??0)*weights.teacher+a.seatGain/10*weights.rooms-a.changedRecords*weights.changes;
}
export function rankAlternatives(pool:Alternative[],p:AlternativeProfile,w=defaultAlternativeWeights){
 // The unchanged timetable has score zero; only strictly positive alternatives replace it.
 const ranked=pool.map(a=>({a,score:alternativeScore(a,p,w)})).filter((x):x is {a:Alternative;score:number}=>x.score!==null&&x.score>1e-8).sort((a,b)=>b.score-a.score||a.a.changedRecords-b.a.changedRecords);
 return {profile:p,choice:ranked[0]?.a??null,score:ranked[0]?.score??0,evaluable:pool.filter(a=>alternativeScore(a,p,w)!==null).length};
}
export function generateScheduleAlternatives(state:AppState,semester:SemesterId,courseId:string,w=defaultAlternativeWeights,budget=24,allowDayChange=false){
 const valid=validateState(state);if(!valid.valid)throw Error(valid.error);
 if(!state.courses.some(c=>c.id===courseId&&c.semesters[semester].enabled))throw Error('Grupo no disponible.');
 if(!Number.isInteger(budget)||budget<1||budget>60||Object.keys(defaultAlternativeWeights).some(k=>!Number.isInteger(w[k as keyof AlternativeWeights])||w[k as keyof AlternativeWeights]<0||w[k as keyof AlternativeWeights]>5))throw Error('Presupuesto o pesos incorrectos.');
 const rows=state.sessions.filter(s=>s.courseId===courseId&&s.semesterId===semester),seen=new Set<string>();
 const queues:{id:string;dest:Destination}[][]=[];
 for(const row of rows){let members;try{members=physicalClass(state,row.id);}catch{continue;}const key=members.map(s=>s.id).sort().join('|');if(seen.has(key)||members.some(s=>s.locked))continue;seen.add(key);
 const slot=state.config.timeSlots.find(t=>t.id===row.slotId)!,room=state.rooms.find(r=>r.id===row.roomId)!;
 const rs=state.rooms.filter(r=>r.id!==room.id&&r.type===room.type&&r.capacity<=room.capacity).sort((a,b)=>b.capacity-a.capacity||a.id.localeCompare(b.id));
 const times=state.config.timeSlots.filter(t=>t.id!==slot.id&&Math.round((t.endHour-t.startHour)*60)===Math.round((slot.endHour-slot.startHour)*60));
 const a=rs.map(r=>({day:row.day,slotId:row.slotId,roomId:r.id}));
 const b=(allowDayChange?state.config.activeDays:[row.day]).flatMap(day=>(day===row.day?times:[slot,...times]).map(t=>({day,slotId:t.id,roomId:row.roomId})));
 const q:Destination[]=[];for(let i=0;i<Math.max(a.length,b.length);i++){if(b[i])q.push(b[i]);if(a[i])q.push(a[i]);}
 if(q.length)queues.push(q.map(dest=>({id:row.id,dest})));
 }
 let candidates=queues.reduce((n,q)=>n+q.length,0),pool:Alternative[]=[];let tested=0;
 const sb=new Map<string,ReturnType<typeof studentProfile>>(),tb=new Map<string,ReturnType<typeof teacherProfile>>();
 const pref={...defaultStudentPreferences,allowDayChange};
 const sp=(id:string)=>{if(!sb.has(id))sb.set(id,studentProfile(state,semester,id,pref));return sb.get(id)!;};
 const tp=(id:string)=>{if(!tb.has(id))tb.set(id,teacherProfile(state,semester,id));return tb.get(id)!;};
 const teacherCost=(p:ReturnType<typeof teacherProfile>)=>p.weeks.reduce((n,x)=>n+(x.gaps??0)/60+(x.travel??0),0);
 const admitted=new Set<string>();
 const admit=(proposal:Relocation)=>{if(!relocationCanApply(proposal,state))return;const key=JSON.stringify([[...proposal.ids].sort(),proposal.destination]);if(admitted.has(key))return;admitted.add(key);
 const next={...state,sessions:proposal.sessions},members=state.sessions.filter(s=>proposal.ids.includes(s.id)),groups=[...new Set(members.map(s=>s.courseId))],teachers=[...new Set(members.flatMap(s=>s.professorId?[s.professorId]:[]))];
 let sg:number|null=0,tg:number|null=teachers.length?0:null;const delta={gapMinutes:0,buildingSwitches:0,days:0,longDayMinutes:0};
 for(const id of groups){const a=sp(id),b=studentProfile(next,semester,id,pref);if(a.weeks.some((m,i)=>Boolean(m)!==Boolean(b.weeks[i]))||a.assessed===0||members.filter(s=>s.courseId===id).some(s=>{const range=sessionTeachingRange(state,s);return !range||a.weeks.slice(range[0]-1,range[1]).some(m=>m===null);}))sg=null;else if(sg!==null){sg+=a.score-b.score;delta.gapMinutes+=a.totals.gaps-b.totals.gaps;delta.buildingSwitches+=a.totals.travel-b.totals.travel;delta.days+=a.totals.days-b.totals.days;delta.longDayMinutes+=a.totals.longDays-b.totals.longDays;}}
 for(const id of teachers){const a=tp(id),b=teacherProfile(next,semester,id);if(a.weeks.some((x,i)=>x.gaps===null||b.weeks[i].gaps===null))tg=null;else if(tg!==null)tg+=teacherCost(a)-teacherCost(b);}
 const old=state.rooms.find(r=>r.id===members[0].roomId)!,room=state.rooms.find(r=>r.id===proposal.destination.roomId)!;
 pool.push({proposal,studentGain:sg,teacherGain:tg,seatGain:old.capacity-room.capacity,studentGroups:groups.length,teacherCount:teachers.length,teacherComplete:members.every(s=>Boolean(s.professorId)),changedRecords:members.length,studentDelta:sg===null?null:delta});
 };
 // Reserve part of the validation budget for the R13 pre-ranked student search.
 // Its screened domain overlaps the generic domain; count validation attempts, not unique destinations.
 if(budget>=6){const first=optimizeStudentGroup(state,semester,courseId,pref,Math.floor(budget/3),5);tested+=first.tested;candidates+=first.improving;for(const x of first.options)admit(x.proposal);}
 for(let depth=0;tested<budget&&queues.some(q=>q.length>depth);depth++)for(const q of queues){if(tested>=budget)break;const c=q[depth];if(!c)continue;tested++;admit(prepareRelocation(state,c.id,c.dest));}
 return {base:state,semester,courseId,tested,candidates,validMoves:pool.length,truncated:tested<candidates,profiles:alternativeProfiles.map(p=>rankAlternatives(pool,p,w)),pool};
}
