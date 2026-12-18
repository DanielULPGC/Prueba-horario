import type {Professor,ScheduledSession,SessionKind,Subject} from '../types/schedule';

/** Equipo docente de una asignatura, en el orden en que se registró. */
export function teamOf(subject:Subject|undefined):string[]{
  if(!subject)return [];
  return [...new Set([...(subject.teamIds??[]),subject.professorId,...Object.values(subject.professorByKind??{})].filter((x):x is string=>Boolean(x)))];
}

/** La sesión corresponde al docente: figura en ella o pertenece al equipo y la sesión no concreta persona. */
export function sessionInvolves(session:ScheduledSession,subject:Subject|undefined,professorId:string):boolean{
  return session.professorId===professorId||(!session.professorId&&teamOf(subject).includes(professorId));
}

/** Texto del docente de una sesión: la persona concreta o, si no la hay, el equipo. */
export function teacherLabel(session:ScheduledSession,subject:Subject|undefined,professors:Map<string,Professor>):string{
  const single=professors.get(session.professorId);
  if(single)return single.name;
  return teamOf(subject).map(id=>professors.get(id)?.name).filter(Boolean).join(' / ');
}

/** Estado sin ningún docente: quita personas, equipos y atribuciones, y deja intacto el resto del horario. */
export function withoutAllProfessors<T extends {professors:Professor[];subjects:Subject[];sessions:ScheduledSession[]}>(state:T):T{
  return {
    ...state,
    professors:[],
    subjects:state.subjects.map(s=>{
      if(!s.professorId&&!s.teamIds&&!s.professorByKind)return s;
      const {teamIds:_teams,professorByKind:_kinds,...rest}=s;
      void _teams;void _kinds;
      return {...rest,professorId:''} as Subject;
    }),
    sessions:state.sessions.map(x=>x.professorId?{...x,professorId:''}:x),
  };
}

export type ProfessorSubject={subject:Subject;inTeam:boolean;sessions:number;kinds:string[]};
const KIND_TEXT:Record<string,string>={normal:'Teoría o práctica',gran_grupo:'Gran grupo',desdoblado:'Desdoble'};
/**
 * Todas las asignaturas de un docente: las del equipo y también aquellas en las que solo figura en alguna clase
 * del horario (por ejemplo, asignado desde el editor de la clase). Ordenadas por semestre, grupo y nombre.
 */
export function subjectsOfProfessor<T extends {subjects:Subject[];sessions:ScheduledSession[];courses:{id:string;fullTitle:string}[]}>(state:T,professorId:string):ProfessorSubject[]{
  const bySubject=new Map<string,ScheduledSession[]>();
  for(const x of state.sessions){const list=bySubject.get(x.subjectId);if(list)list.push(x);else bySubject.set(x.subjectId,[x]);}
  const courseTitle=new Map(state.courses.map(c=>[c.id,c.fullTitle]));
  const out:ProfessorSubject[]=[];
  for(const subject of state.subjects){
    const own=(bySubject.get(subject.id)??[]).filter(x=>sessionInvolves(x,subject,professorId));
    const inTeam=teamOf(subject).includes(professorId);
    if(!inTeam&&own.length===0)continue;
    const kinds=[...new Set(own.map(x=>KIND_TEXT[x.kind]??x.kind))];
    out.push({subject,inTeam,sessions:own.length,kinds});
  }
  return out.sort((a,b)=>a.subject.semesterId.localeCompare(b.subject.semesterId)
    ||(courseTitle.get(a.subject.courseId)??'').localeCompare(courseTitle.get(b.subject.courseId)??'','es')
    ||a.subject.name.localeCompare(b.subject.name,'es'));
}

/** Modalidades de clase que tiene una asignatura (por sus sesiones y por el reparto indicado), en orden fijo. */
export function kindsOf(subject:Subject,sessions:ScheduledSession[]):SessionKind[]{
  const found=new Set<string>(sessions.filter(x=>x.subjectId===subject.id).map(x=>x.kind));
  for(const k of Object.keys(subject.professorByKind??{}))found.add(k);
  return (['normal','gran_grupo','desdoblado'] as SessionKind[]).filter(k=>found.has(k));
}
export const KIND_LABEL:Record<SessionKind,string>={normal:'Teoría o práctica',gran_grupo:'Gran grupo',desdoblado:'Desdoble'};

/** Sustituye a una persona por otra en una asignatura: responsable, equipo y reparto por modalidad. */
export function replaceInSubject(subject:Subject,fromId:string,toId:string):Subject{
  if(!fromId||!toId||fromId===toId)return subject;
  const swap=(id:string)=>id===fromId?toId:id;
  const next:Subject={...subject,professorId:swap(subject.professorId)};
  if(subject.teamIds)next.teamIds=[...new Set(subject.teamIds.map(swap))];
  if(subject.professorByKind)next.professorByKind=Object.fromEntries(Object.entries(subject.professorByKind).map(([k,v])=>[k,v?swap(v):v])) as Subject['professorByKind'];
  return next;
}

/** Une sustituciones sucesivas (A→B y luego B→C se quedan en A→C). */
export function chainReplacement(map:Record<string,string>,fromId:string,toId:string):Record<string,string>{
  const out:Record<string,string>={};
  for(const [a,b] of Object.entries(map))out[a]=b===fromId?toId:b;
  if(!Object.values(map).includes(fromId))out[fromId]=toId;
  return out;
}

/**
 * Pone las sesiones de una asignatura de acuerdo con su equipo tras editarlo.
 * - Una modalidad con docente indicado lleva a esa persona; sin indicar (y antes sí), vuelve al equipo.
 * - Las sesiones de quien fue sustituido pasan a su sustituto.
 * - Si cambia el responsable y no hay reparto por modalidad, las sesiones pasan al nuevo responsable.
 * - Las de quien sale del equipo se quedan sin persona concreta (o con la única que queda).
 * Las sesiones de personas ajenas al equipo que no se tocan se respetan.
 */
export function reconcileSessions(prev:Subject|undefined,next:Subject,sessions:ScheduledSession[],replaced:Record<string,string>={}):ScheduledSession[]{
  const team=teamOf(next);
  const removed=new Set(prev?teamOf(prev).filter(id=>!team.includes(id)):[]);
  const profChanged=Boolean(prev)&&prev!.professorId!==next.professorId;
  const alone=team.length===1?team[0]:'';
  return sessions.map(ses=>{
    if(ses.subjectId!==next.id)return ses;
    const explicit=next.professorByKind?.[ses.kind];
    let target=ses.professorId;
    if(explicit)target=explicit;
    else if(prev?.professorByKind?.[ses.kind])target=alone;
    else if(ses.professorId&&replaced[ses.professorId]&&team.includes(replaced[ses.professorId]))target=replaced[ses.professorId];
    else if(profChanged)target=next.professorId;
    else if(ses.professorId&&removed.has(ses.professorId))target=alone;
    return target===ses.professorId?ses:{...ses,professorId:target};
  });
}
