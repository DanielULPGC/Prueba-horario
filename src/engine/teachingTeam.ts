import type {Professor,ScheduledSession,Subject} from '../types/schedule';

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
