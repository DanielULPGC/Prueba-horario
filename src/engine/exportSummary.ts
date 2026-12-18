import type {AppState,ScheduledSession,SemesterId,SubjectDateChange} from '../types/schedule';
import {DAY_LABELS} from '../types/schedule';
import {sessionInvolves} from './teachingTeam';
import {describeChange} from './subjectDateChanges';

/** Qué se entregó la última vez, en pocas líneas: permite decir qué ha cambiado sin guardar el estado entero. */
export type ExportTarget={semester:SemesterId;type:'course'|'professor';id:string};
export type Baseline={at:string;sessions:Record<string,string>;changes:SubjectDateChange[]};
export type Summary={added:string[];removed:string[];modified:string[];changesAdded:string[];changesRemoved:string[]};
export const targetKey=(t:ExportTarget)=>`${t.semester}|${t.type}|${t.id}`;
const SEP='|';
const FIELDS=['subject','course','day','slot','room','professor','kind'] as const;
const describe=(x:ScheduledSession)=>[x.subjectId,x.courseId,x.day,x.slotId,x.roomId,x.professorId||'',x.kind].join(SEP);

function scopedSessions(state:AppState,t:ExportTarget):ScheduledSession[]{
 const subjects=new Map(state.subjects.map(s=>[s.id,s]));
 return state.sessions.filter(x=>x.semesterId===t.semester&&(t.type==='course'?x.courseId===t.id:sessionInvolves(x,subjects.get(x.subjectId),t.id)));
}
function scopedChanges(state:AppState,t:ExportTarget,subjectIds:Set<string>):SubjectDateChange[]{
 return (state.config.subjectDateChanges??[]).filter(c=>subjectIds.has(c.subjectId)&&state.subjects.find(s=>s.id===c.subjectId)?.semesterId===t.semester);
}

export function takeBaseline(state:AppState,t:ExportTarget,now=new Date()):Baseline{
 const sessions=scopedSessions(state,t);
 return {at:now.toISOString(),sessions:Object.fromEntries(sessions.map(x=>[x.id,describe(x)])),changes:scopedChanges(state,t,new Set(sessions.map(x=>x.subjectId)))};
}

export function summarize(base:Baseline,state:AppState,t:ExportTarget):Summary{
 const subjects=new Map(state.subjects.map(s=>[s.id,s.name]));
 const slots=new Map(state.config.timeSlots.map(s=>[s.id,s.label]));
 const now=new Map(scopedSessions(state,t).map(x=>[x.id,x]));
 const label=(desc:string[])=>`${subjects.get(desc[0])??desc[0]} · ${DAY_LABELS[desc[2] as keyof typeof DAY_LABELS]??desc[2]} ${slots.get(desc[3])??desc[3]}`;
 const NAMES:Record<string,string>={day:'día',slot:'hora',room:'aula',professor:'docente',kind:'tipo de clase',subject:'asignatura',course:'grupo'};
 const out:Summary={added:[],removed:[],modified:[],changesAdded:[],changesRemoved:[]};
 for(const [id,x] of now){
  const before=base.sessions[id];
  if(before===undefined){out.added.push(label(describe(x).split(SEP)));continue;}
  const a=before.split(SEP),b=describe(x).split(SEP);
  if(before===describe(x))continue;
  const changed=FIELDS.filter((_,i)=>a[i]!==b[i]&&!(FIELDS[i]==='day'||FIELDS[i]==='slot'));
  const moved=a[2]!==b[2]||a[3]!==b[3];
  const what=[...(moved?['día u hora']:[]),...changed.map(f=>NAMES[f])];
  out.modified.push(`${label(b)}: cambia ${what.join(', ')}`);
 }
 for(const [id,desc] of Object.entries(base.sessions))if(!now.has(id))out.removed.push(label(desc.split(SEP)));
 const ids=new Set([...Object.values(base.sessions).map(d=>d.split(SEP)[0]),...[...now.values()].map(x=>x.subjectId)]);
 const current=scopedChanges(state,t,ids),before=new Map(base.changes.map(c=>[c.id,c])),after=new Map(current.map(c=>[c.id,c]));
 for(const c of current)if(!before.has(c.id))out.changesAdded.push(describeChange(state,c));
 for(const c of base.changes)if(!after.has(c.id))out.changesRemoved.push(describeChange(state,c));
 for(const k of ['added','removed','modified','changesAdded','changesRemoved'] as const)out[k].sort((x,y)=>x.localeCompare(y,'es'));
 return out;
}
export const isEmptySummary=(s:Summary)=>Object.values(s).every(l=>l.length===0);
