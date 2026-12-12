import {resolveTeachingRange} from './academicCalendar';
import type {AppState,SemesterId,ScheduledSession} from '../types/schedule';
import {validateState} from './stateValidation';
import {physicalClass,prepareRelocation,relocationCanApply,type Destination,type Relocation} from './sessionRelocation';
export type StudentWeights={gaps:number;longDays:number;travel:number;days:number;balance:number;offShift:number};
export const defaultStudentWeights:StudentWeights={gaps:3,longDays:2,travel:2,days:1,balance:1,offShift:0};
export type StudentPreferences={weights:StudentWeights;maxDayMinutes:number;preferredShift:''|'manana'|'tarde';allowDayChange:boolean};
export const defaultStudentPreferences:StudentPreferences={weights:defaultStudentWeights,maxDayMinutes:360,preferredShift:'',allowDayChange:false};
type Metrics={gaps:number;longDays:number;travel:number;days:number;balance:number;offShift:number};
const zero=():Metrics=>({gaps:0,longDays:0,travel:0,days:0,balance:0,offShift:0});
function preferences(p:StudentPreferences){if(!Number.isInteger(p.maxDayMinutes)||p.maxDayMinutes<60||p.maxDayMinutes>1440||!['','manana','tarde'].includes(p.preferredShift)||Object.keys(defaultStudentWeights).some(k=>{const n=p.weights[k as keyof StudentWeights];return !Number.isInteger(n)||n<0||n>5;}))throw Error('Preferencias incorrectas.');}
function score(m:Metrics,p:StudentPreferences){return m.gaps/60*p.weights.gaps+m.longDays/60*p.weights.longDays+m.travel*p.weights.travel+m.days*p.weights.days+m.balance/60*p.weights.balance+m.offShift/60*p.weights.offShift;}
function indices(state:AppState){return {semesterLabels:state.config.semesters,courses:new Map(state.courses.map(x=>[x.id,x])),subjects:new Map(state.subjects.map(x=>[x.id,x])),slots:new Map(state.config.timeSlots.map(x=>[x.id,x])),rooms:new Map(state.rooms.map(x=>[x.id,x]))};}
type Index=ReturnType<typeof indices>;
function range(s:ScheduledSession,idx:Index){return resolveTeachingRange(idx.courses.get(s.courseId),s.semesterId,s.periodId,idx.semesterLabels[s.semesterId].weeksLabel);}
// Unit: group-week, full observed day. Any ambiguous itinerary excludes the entire week.
function profile(state:AppState,semester:SemesterId,courseId:string,p:StudentPreferences,idx:Index,rows:ScheduledSession[]){
 const group=idx.courses.get(courseId);const selected=rows.filter(s=>s.courseId===courseId&&s.semesterId===semester);const weeks:(Metrics|null)[]=[],uncertain=selected.some(s=>!range(s,idx));
 for(let w=1;w<=15;w++){
  const active=selected.filter(s=>{const r=range(s,idx);return r&&r[0]<=w&&w<=r[1];});
  if(uncertain||active.some(s=>{const sub=idx.subjects.get(s.subjectId),sem=group?.semesters[semester],period=sem?.weekPeriods?.find(x=>x.id===s.periodId);return !sub||!sem||!idx.slots.has(s.slotId)||!idx.rooms.get(s.roomId)?.building||!state.config.activeDays.includes(s.day)||!(period?.days??sem.days).includes(s.day)||!(period?.slotIds??sem.slotIds??state.config.timeSlots.map(t=>t.id)).includes(s.slotId)||Boolean((sem.parallelRoomIds?.length??0)>1||sub.isElective||sub.isMention||s.kind==='desdoblado');})){weeks.push(null);continue;}
  const m=zero();let peak=0,bad=false,total=0;
  for(const day of state.config.activeDays){const lessons=active.filter(s=>s.day===day).map(s=>{const t=idx.slots.get(s.slotId)!;return {start:Math.round(t.startHour*60),end:Math.round(t.endHour*60),shift:t.shift,building:idx.rooms.get(s.roomId)!.building};}).sort((a,b)=>a.start-b.start||a.end-b.end);if(!lessons.length)continue;
   if(lessons.some((l,i)=>i>0&&lessons[i-1].end>l.start)){bad=true;break;}
   m.days++;const span=lessons[lessons.length-1].end-lessons[0].start;m.longDays+=Math.max(0,span-p.maxDayMinutes);let teaching=0;
   for(let i=0;i<lessons.length;i++){const l=lessons[i];teaching+=l.end-l.start;if(p.preferredShift&&l.shift!==p.preferredShift)m.offShift+=l.end-l.start;if(i){m.gaps+=l.start-lessons[i-1].end;if(l.building!==lessons[i-1].building)m.travel++;}}
   peak=Math.max(peak,teaching);total+=teaching;
  }
  // Peak teaching minutes above average across all configured active days (not only occupied days).
  m.balance=Math.max(0,peak-total/Math.max(1,state.config.activeDays.length));weeks.push(bad?null:m);
 }
 const totals=zero();let assessed=0;for(const m of weeks){if(!m)continue;assessed++;for(const k of Object.keys(totals) as (keyof Metrics)[])totals[k]+=m[k];}
 return {weeks,totals,assessed,excluded:15-assessed,score:score(totals,p),records:selected.length};
}
export function studentProfile(state:AppState,semester:SemesterId,courseId:string,p=defaultStudentPreferences){preferences(p);const v=validateState(state);if(!v.valid)throw Error(v.error);if(!state.courses.some(c=>c.id===courseId&&c.semesters[semester].enabled))throw Error('Grupo no disponible.');return profile(state,semester,courseId,p,indices(state),state.sessions);}
// Searches single physical class moves, same room, all affected weeks. Full validation only for best candidates.
export function optimizeStudentGroup(state:AppState,semester:SemesterId,courseId:string,p=defaultStudentPreferences,budget=16,limit=5){
 const before=studentProfile(state,semester,courseId,p);if(!Number.isInteger(budget)||budget<1||budget>40||!Number.isInteger(limit)||limit<1||limit>10)throw Error('Límite de búsqueda incorrecto.');
 const idx=indices(state),cache=new Map([[courseId,before]]),baseline=(id:string)=>{if(!cache.has(id))cache.set(id,profile(state,semester,id,p,idx,state.sessions));return cache.get(id)!;};
 const candidates:{id:string;to:Destination;gain:number;after:typeof before;groups:string[]}[]=[],seen=new Set<string>();let screened=0,ambiguous=0;
 for(const row of state.sessions.filter(s=>s.semesterId===semester&&s.courseId===courseId)){
  let members:ScheduledSession[];try{members=physicalClass(state,row.id);}catch{continue;}const identity=members.map(s=>s.id).sort().join('|');if(seen.has(identity))continue;seen.add(identity);if(members.some(s=>s.locked))continue;
  const groups=[...new Set(members.map(s=>s.courseId))];if(members.some(s=>{const r=range(s,idx);return !r||baseline(s.courseId).weeks.slice(r[0]-1,r[1]).some(x=>!x);})){ambiguous++;continue;}
  const slot=idx.slots.get(row.slotId)!;for(const day of p.allowDayChange?state.config.activeDays:[row.day])for(const t of state.config.timeSlots){if(day===row.day&&t.id===row.slotId||Math.round((t.endHour-t.startHour)*60)!==Math.round((slot.endHour-slot.startHour)*60))continue;
   const ids=new Set(members.map(s=>s.id)),hyp=state.sessions.map(s=>ids.has(s.id)?{...s,day,slotId:t.id}:s);screened++;
   let valid=true;let after=before;
   for(const g of groups){const a=baseline(g),b=profile(state,semester,g,p,idx,hyp);if(g===courseId)after=b;if(a.weeks.some((m,i)=>Boolean(m)!==Boolean(b.weeks[i])||(m&&b.weeks[i]&&score(b.weeks[i]!,p)>score(m,p)+1e-8))){valid=false;break;}}
   if(valid&&before.score-after.score>1e-8)candidates.push({id:row.id,to:{day,slotId:t.id,roomId:row.roomId},gain:before.score-after.score,after,groups});
  }
 }
 candidates.sort((a,b)=>b.gain-a.gain||a.id.localeCompare(b.id)||a.to.day.localeCompare(b.to.day)||a.to.slotId.localeCompare(b.to.slotId));
 const options:{proposal:Relocation;after:typeof before;gain:number;groups:string[]}[]=[];let tested=0;
 for(const c of candidates){if(tested>=budget||options.length>=limit)break;tested++;const proposal=prepareRelocation(state,c.id,c.to);if(relocationCanApply(proposal,state))options.push({proposal,after:c.after,gain:c.gain,groups:c.groups});}
 return {before,options,screened,improving:candidates.length,tested,ambiguous,truncated:tested<candidates.length};
}
