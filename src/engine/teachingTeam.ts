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
