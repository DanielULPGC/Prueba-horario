import {keepReferences} from '../engine/references';
import { reconcileSessions, teamOf, withoutAllProfessors } from '../engine/teachingTeam';
import {applyGenericImportIfCurrent} from '../engine/importAdmission';
import type {ParsedImportPreview} from '../utils/excelCsv';
import {createScenario, decodeScenarios, scenarioCandidate, guardedWrite} from '../engine/scenarios';
import { validateState } from '../engine/stateValidation';
import { useCallback, useEffect, useState, useRef } from 'react';
import {
  createSeedState,
  isLegacyInventedProfessorId,
  STORAGE_SCHEMA_VERSION,
} from '../data/seedData';
import { resolveUlpgcSubjectCode } from '../data/ulpgcSubjectCodes';
import {
  AppState,
  CourseGroup,
  DayId,
  Degree,
  FacultyConfig,
  Professor,
  Room,
  ScenarioSnapshot,
  ScheduledSession,
  SemesterId,
  Subject,
} from '../types/schedule';
import { syncDates } from '../engine/teachingDates';
import { migrateToV6 } from './migrateV6';

const STORAGE_KEY = 'educ_horarios_ulpgc_state_v1';
const SCENARIOS_STORAGE_KEY = 'educ_horarios_ulpgc_scenarios_v1';
const MAX_HISTORY = 25;
const MAX_SCENARIOS = 6;

/** Lleva un estado guardado (navegador o copia completa) a la versión vigente. */
function upgradeState(state: AppState): AppState {
  return (state.version ?? 1) < 6 ? migrateToV6(loadInitialState(JSON.stringify(state)), createSeedState()) : state;
}

function loadStoredState(raw:string|null): AppState {
  if (!raw) return createSeedState();
  const loaded = loadInitialState(raw);
  return ((JSON.parse(raw) as AppState).version ?? 1) < 6 ? migrateToV6(loaded, createSeedState()) : loaded;
}

function loadInitialState(raw:string|null): AppState {
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as AppState;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.degrees) ||
      !Array.isArray(parsed.sessions)
    ) {
      throw new Error("Respaldo local inválido");
    }
    const seed = createSeedState();

    const parsedVersion = parsed.version ?? 1;
    const seedCodeBySubjectId = new Map(
      seed.subjects.filter((s) => s.code).map((s) => [s.id, s.code!])
    );

    // Auto-upgrade from earlier versions (< v5):
    // - < v4: install Educación Infantil weekPeriods + Doble Grado EI+EP 26-27
    // - < v5: remove legacy invented seed professors (keeping real user-added ones) & hydrate official ULPGC subject codes
    if (parsedVersion < 5) {
      const mergedDegrees = [
        ...parsed.degrees,
        ...seed.degrees.filter((sd) => !parsed.degrees.some((d) => d.id === sd.id)),
      ];
      const mergedRooms = [
        ...parsed.rooms,
        ...seed.rooms.filter((sr) => !parsed.rooms.some((r) => r.id === sr.id)),
      ];
      const removedProfIds = new Set<string>(
        (parsed.professors ?? [])
          .filter((p) => isLegacyInventedProfessorId(p.id))
          .map((p) => p.id)
      );
      const cleanedProfs = (parsed.professors ?? []).filter((p) => !removedProfIds.has(p.id));

      const degreesToReplace = new Set<string>();
      if (parsedVersion < 4) {
        degreesToReplace.add('deg-edinf');
        degreesToReplace.add('deg-doble');
      }
      if (parsedVersion < 2) {
        degreesToReplace.add('deg-edpri');
      }

      const seedSharedBySessionId = new Map(
        seed.sessions
          .filter((s) => s.sharedOfferKey)
          .map((s) => [s.id, s.sharedOfferKey!])
      );
      const seedSharedBySubjectId = new Map(
        seed.subjects
          .filter((s) => s.sharedOfferKey)
          .map((s) => [s.id, s.sharedOfferKey!])
      );

      const preservedCourses = parsed.courses
        .filter((c) => !degreesToReplace.has(c.degreeId))
        .map((c) => ({
          ...c,
          semesters: {
            S1: { ...c.semesters.S1, slotIds: c.semesters.S1.slotIds ?? ['8-10', '10-12', '12-14'] },
            S2: { ...c.semesters.S2, slotIds: c.semesters.S2.slotIds ?? ['8-10', '10-12', '12-14'] },
          },
        }));
      const preservedSubjects = parsed.subjects
        .filter((s) => !degreesToReplace.has(s.degreeId))
        .map((s) => {
          const sk = s.sharedOfferKey ?? seedSharedBySubjectId.get(s.id);
          const code = s.code ?? seedCodeBySubjectId.get(s.id) ?? resolveUlpgcSubjectCode(s.degreeId, s.name);
          const professorId =
            s.professorId && removedProfIds.has(s.professorId) ? '' : s.professorId;
          return {
            ...s,
            professorId,
            ...(code ? { code } : {}),
            ...(sk ? { sharedOfferKey: sk } : {}),
          };
        });
      const preservedSessions = parsed.sessions
        .filter((s) => !degreesToReplace.has(s.degreeId))
        .map((s) => {
          const sk = s.sharedOfferKey ?? seedSharedBySessionId.get(s.id);
          const professorId =
            s.professorId && removedProfIds.has(s.professorId) ? '' : s.professorId;
          return {
            ...s,
            professorId,
            ...(sk ? { sharedOfferKey: sk } : {}),
          };
        });

      return {
        ...seed,
        ...parsed,
        version: 5,
        config: {
          ...seed.config,
          ...parsed.config,
          activeDays: seed.config.activeDays,
          timeSlots: seed.config.timeSlots,
          nonTeachingPeriods:
            parsed.config?.nonTeachingPeriods ?? seed.config.nonTeachingPeriods,
        },
        degrees: mergedDegrees,
        rooms: mergedRooms,
        professors: cleanedProfs,
        courses: [
          ...preservedCourses,
          ...seed.courses.filter((c) => degreesToReplace.has(c.degreeId)),
        ],
        subjects: [
          ...preservedSubjects,
          ...seed.subjects.filter((s) => degreesToReplace.has(s.degreeId)),
        ],
        sessions: [
          ...preservedSessions,
          ...seed.sessions.filter((s) => degreesToReplace.has(s.degreeId)),
        ],
      };
    }

    const hydratedCourses = parsed.courses ?? seed.courses;
    const hydratedSubjects = (parsed.subjects ?? seed.subjects).map((s) => {
      if (s.code) return s;
      const code = seedCodeBySubjectId.get(s.id) ?? resolveUlpgcSubjectCode(s.degreeId, s.name);
      return code ? { ...s, code } : s;
    });
    return {
      ...seed,
      ...parsed,
      config: {
        ...seed.config,
        ...parsed.config,
        nonTeachingPeriods:
          parsed.config?.nonTeachingPeriods ?? seed.config.nonTeachingPeriods,
      },
      courses: hydratedCourses,
      subjects: hydratedSubjects,
      version: STORAGE_SCHEMA_VERSION,
    };
}

function readProtectedState(): {state: AppState; blocked: boolean; warning: string|null; original: string|null; storageRaw:string|null} {
  let original: string|null=null;
  try {
    original=localStorage.getItem(STORAGE_KEY);
    const oldVersion=original ? JSON.parse(original).version??1 : STORAGE_SCHEMA_VERSION;
    if(original && oldVersion>=STORAGE_SCHEMA_VERSION){const rawCheck=validateState(JSON.parse(original));if(!rawCheck.valid)throw new Error(rawCheck.error);}
    const state=loadStoredState(original);
    const check=validateState(state);
    if(!check.valid) throw new Error(check.error);
    if(oldVersion<STORAGE_SCHEMA_VERSION) return {state,blocked:false,warning:'Migración pendiente de respaldo previo; conserva el JSON original.',original,storageRaw:original};
    return {state,blocked:false,warning:null,original:null,storageRaw:original};
  } catch(e) {return {state:createSeedState(),blocked:true,warning:`Recuperación protegida: ${e instanceof Error?e.message:String(e)}. Se muestran datos iniciales de trabajo; el respaldo local original NO se sobrescribirá.`,original,storageRaw:original};}
}

export function useScheduleStore() {
  const [initial] = useState(readProtectedState);
  const [{state,past,future},setHistory] = useState<{state:AppState;past:AppState[];future:AppState[]}>(()=>({state:initial.state,past:[],future:[]}));
  const [scenarioLoad] = useState(()=>{let raw:string|null=null;try{raw=localStorage.getItem(SCENARIOS_STORAGE_KEY);return {items:decodeScenarios(raw),raw,blocked:false};}catch{return {items:[] as ScenarioSnapshot[],raw,blocked:true};}});
  const [scenarios, setScenarios] = useState<ScenarioSnapshot[]>(scenarioLoad.items);
  const scenarioRef=useRef(scenarioLoad.items);
  const scenarioRaw=useRef(scenarioLoad.raw);
  const stateRaw=useRef(initial.storageRaw);
  const [scenarioWarning,setScenarioWarning]=useState<string|null>(scenarioLoad.blocked?'Escenarios locales no legibles: no se sobrescribirán.':null);
  const [storageWarning, setStorageWarning] = useState<string | null>(initial.warning);
  const [storageUsageKb, setStorageUsageKb] = useState<number>(0);

  useEffect(() => {
    try {
      if(initial.blocked) {setStorageWarning(initial.warning);return;}
      if(scenarioLoad.blocked) setStorageWarning("Escenarios locales no legibles: no se sobrescribirán.");
      if(initial.original!==null) {
        const backupKey=STORAGE_KEY+'_pre_migration';
        const existing=localStorage.getItem(backupKey);
        if(existing!==initial.original) {
          if(existing!==null) throw new Error('Ya existe un respaldo de migración distinto; no se sobrescribe.');
          localStorage.setItem(backupKey,initial.original);
          if(localStorage.getItem(backupKey)!==initial.original) throw new Error('No se pudo verificar respaldo previo');
        }
      }
      const check=validateState(state);
      if(!check.valid){setStorageWarning(`Cambios no persistidos: ${check.error}. El respaldo previo se conserva.`);return;}
      const serialized = JSON.stringify(state);
      stateRaw.current=guardedWrite(localStorage,STORAGE_KEY,stateRaw.current,serialized);
      const scenariosSerialized = localStorage.getItem(SCENARIOS_STORAGE_KEY) ?? '';
      const totalKb = Math.round((serialized.length + scenariosSerialized.length) / 1024);
      setStorageUsageKb(totalKb);
      if (totalKb > 3800) {
        setStorageWarning(
          `El almacenamiento local está cerca del límite (${totalKb} KB). Conviene descargar una copia de seguridad JSON o eliminar escenarios antiguos.`
        );
      } else if(scenarioLoad.blocked) {
        setStorageWarning("Escenarios locales no legibles: no se sobrescribirán.");
      } else {
        setStorageWarning(null);
      }
    } catch(e) {
      setStorageWarning(`Cambios no guardados: ${(e instanceof Error?e.message:String(e)).replace(/\.$/,'')}. Exporta una copia JSON.`);
    }
  }, [state,initial,scenarioLoad]);

  const persistScenarios=useCallback((items:ScenarioSnapshot[])=>{
    try{
      if(initial.blocked||scenarioLoad.blocked)throw new Error('Recuperación protegida: no se guardan escenarios.');
      const serialized=JSON.stringify(items);decodeScenarios(serialized);
      scenarioRaw.current=guardedWrite(localStorage,SCENARIOS_STORAGE_KEY,scenarioRaw.current,serialized);
      scenarioRef.current=items;setScenarios(items);setScenarioWarning(null);
      setStorageUsageKb(Math.round(((stateRaw.current?.length??0)+serialized.length)/1024));return true;
    }catch(e){setScenarioWarning(`Escenarios no modificados: ${e instanceof Error?e.message:String(e)}`);return false;}
  },[initial,scenarioLoad]);

  const commit = useCallback((updater: (prev: AppState) => AppState) => {
    setHistory(h=>{const next=keepReferences(h.state,updater(h.state));return next===h.state?h:{state:next,past:[...h.past.slice(-(MAX_HISTORY-1)),h.state],future:[]};});
  }, []);
  const undo=useCallback(()=>setHistory(h=>h.past.length?{state:h.past[h.past.length-1],past:h.past.slice(0,-1),future:[h.state,...h.future.slice(0,MAX_HISTORY-1)]}:h),[]);
  const redo=useCallback(()=>setHistory(h=>h.future.length?{state:h.future[0],past:[...h.past.slice(-(MAX_HISTORY-1)),h.state],future:h.future.slice(1)}:h),[]);

  // Full immutable scenario snapshots; never silently evict older ones.
  const saveScenario=useCallback((name:string,semesterId:SemesterId,notes?:string)=>{
    if(scenarioRef.current.length>=MAX_SCENARIOS){setScenarioWarning('Límite de seis escenarios: exporta o elimina uno explícitamente.');return null;}
    try{
      const snapshot=createScenario(state,`scen-${crypto.randomUUID()}`,name.trim()||'Escenario',semesterId,new Date().toISOString(),notes?.trim()||undefined);
      return persistScenarios([snapshot,...scenarioRef.current])?snapshot:null;
    }catch(e){setScenarioWarning(`Escenario no guardado: ${e instanceof Error?e.message:String(e)}`);return null;}
  },[state,persistScenarios]);
  const deleteScenario=useCallback((id:string)=>persistScenarios(scenarioRef.current.filter(s=>s.id!==id)),[persistScenarios]);
  const renameScenario=useCallback((id:string,name:string)=>name.trim()?persistScenarios(scenarioRef.current.map(s=>s.id===id?{...s,name:name.trim()}:s)):false,[persistScenarios]);
  const restoreScenario=useCallback((id:string)=>{
    if(initial.blocked||scenarioLoad.blocked)return false;
    const target=scenarioRef.current.find(s=>s.id===id);if(!target)return false;
    try{const candidate=scenarioCandidate(target);commit(()=>candidate);return true;}catch{return false;}
  },[commit,initial,scenarioLoad]);

  const updateConfig = useCallback(
    (patch: Partial<FacultyConfig>, dates: 'follow' | 'all' = 'follow') => {
      commit((prev) => {
        const apply = (): AppState => {
        const nextConfig: FacultyConfig = { ...prev.config, ...patch };
        const validDaySet = new Set(nextConfig.activeDays);
        const validSlotSet = new Set(nextConfig.timeSlots.map((t) => t.id));
        const allSlotIds = nextConfig.timeSlots.map((t) => t.id);

        const cleanSem = (sem: CourseGroup['semesters']['S1']) => {
          const nextDays = sem.days.filter((d) => validDaySet.has(d));
          const nextSlotIds = sem.slotIds
            ? sem.slotIds.filter((id) => validSlotSet.has(id))
            : undefined;
          const nextPeriods = sem.weekPeriods?.map((wp) => ({
            ...wp,
            days:
              wp.days.filter((d) => validDaySet.has(d)).length > 0
                ? wp.days.filter((d) => validDaySet.has(d))
                : [...nextConfig.activeDays],
            slotIds:
              wp.slotIds.filter((id) => validSlotSet.has(id)).length > 0
                ? wp.slotIds.filter((id) => validSlotSet.has(id))
                : [...allSlotIds],
          }));
          return {
            ...sem,
            days: nextDays.length > 0 ? nextDays : [...nextConfig.activeDays],
            slotIds:
              nextSlotIds && nextSlotIds.length > 0
                ? nextSlotIds
                : nextSlotIds
                ? [...allSlotIds]
                : undefined,
            weekPeriods: nextPeriods,
          };
        };

        const nextCourses = prev.courses.map((c) => ({
          ...c,
          semesters: {
            S1: cleanSem(c.semesters.S1),
            S2: cleanSem(c.semesters.S2),
          },
        }));

        if (prev.sessions.some(ses=>!validDaySet.has(ses.day)||!validSlotSet.has(ses.slotId))) return prev;
        const nextSessions = prev.sessions;

        return {
          ...prev,
          config: nextConfig,
          courses: nextCourses,
          sessions: nextSessions,
        };
        };
        const next = apply();
        // Si cambia el calendario, las fechas de los periodos le siguen.
        return patch.semesters || patch.nonTeachingPeriods ? syncDates(prev, next, dates) : next;
      });
    },
    [commit]
  );

  // Degrees
  const upsertDegree = useCallback(
    (degree: Degree) => {
      commit((prev) => {
        const exists = prev.degrees.some((d) => d.id === degree.id);
        return {
          ...prev,
          degrees: exists
            ? prev.degrees.map((d) => (d.id === degree.id ? degree : d))
            : [...prev.degrees, degree],
        };
      });
    },
    [commit]
  );

  const deleteDegree = useCallback(
    (degreeId: string) => {
      commit((prev) => ({
        ...prev,
        degrees: prev.degrees.filter((d) => d.id !== degreeId),
        courses: prev.courses.filter((c) => c.degreeId !== degreeId),
        subjects: prev.subjects.filter((s) => s.degreeId !== degreeId),
        sessions: prev.sessions.filter((ses) => ses.degreeId !== degreeId),
      }));
    },
    [commit]
  );

  // Courses
  const upsertCourse = useCallback(
    (course: CourseGroup) => {
      commit((prev) => {
        const exists = prev.courses.some((c) => c.id === course.id);
        const nextCourses = exists
          ? prev.courses.map((c) => (c.id === course.id ? course : c))
          : [...prev.courses, course];

        // Referential integrity: respect weekPeriods (different shifts/days per sub-table) before removing sessions
        const nextSessions = prev.sessions.filter((ses) => {
          if (ses.courseId !== course.id) return true;
          const semCfg = course.semesters[ses.semesterId];
          if (!semCfg) return true;
          const periods = semCfg.weekPeriods;
          if (periods && periods.length > 0) {
            const matchedPeriod = ses.periodId
              ? periods.find((p) => p.id === ses.periodId)
              : undefined;
            if (matchedPeriod) {
              return (
                matchedPeriod.days.includes(ses.day) &&
                matchedPeriod.slotIds.includes(ses.slotId)
              );
            }
            const anyPeriodMatch = periods.some(
              (p) => p.days.includes(ses.day) && p.slotIds.includes(ses.slotId)
            );
            if (anyPeriodMatch) return true;
          }
          if (!semCfg.days.includes(ses.day)) return false;
          if (semCfg.slotIds && semCfg.slotIds.length > 0 && !semCfg.slotIds.includes(ses.slotId)) {
            return false;
          }
          return true;
        });

        return {
          ...prev,
          courses: nextCourses,
          sessions: nextSessions,
        };
      });
    },
    [commit]
  );

  const deleteCourse = useCallback(
    (courseId: string) => {
      commit((prev) => ({
        ...prev,
        courses: prev.courses.filter((c) => c.id !== courseId),
        subjects: prev.subjects.filter((s) => s.courseId !== courseId),
        sessions: prev.sessions.filter((ses) => ses.courseId !== courseId),
      }));
    },
    [commit]
  );

  // Rooms with cascade referential integrity
  const upsertRoom = useCallback(
    (room: Room) => {
      commit((prev) => {
        const exists = prev.rooms.some((r) => r.id === room.id);
        return {
          ...prev,
          rooms: exists
            ? prev.rooms.map((r) => (r.id === room.id ? room : r))
            : [...prev.rooms, room],
        };
      });
    },
    [commit]
  );

  const deleteRoom = useCallback(
    (roomId: string) => {
      commit((prev) => {
        const remainingRooms = prev.rooms.filter((r) => r.id !== roomId);
        if (remainingRooms.length === 0) return prev;
        const fallbackRoomId =
          remainingRooms.find((r) => r.type === 'ordinaria')?.id ?? remainingRooms[0].id;

        const nextCourses = prev.courses.map((c) => {
          const cleanSem = (sem: CourseGroup['semesters']['S1']) => {
            const nextDefault =
              sem.defaultRoomId === roomId ? fallbackRoomId : sem.defaultRoomId;
            const nextParallel = sem.parallelRoomIds
              ? sem.parallelRoomIds.filter((id) => id !== roomId)
              : undefined;
            return {
              ...sem,
              defaultRoomId: nextDefault,
              parallelRoomIds:
                nextParallel && nextParallel.length > 1 ? nextParallel : undefined,
            };
          };
          return {
            ...c,
            semesters: {
              S1: cleanSem(c.semesters.S1),
              S2: cleanSem(c.semesters.S2),
            },
          };
        });

        const nextSubjects = prev.subjects.map((s) => ({
          ...s,
          preferredParallelRoomId:
            s.preferredParallelRoomId === roomId ? undefined : s.preferredParallelRoomId,
          preferredRoomId: s.preferredRoomId === roomId ? undefined : s.preferredRoomId,
          desdobladoRoomId: s.desdobladoRoomId === roomId ? undefined : s.desdobladoRoomId,
        }));

        const nextSessions = prev.sessions.map((ses) => {
          if (ses.roomId !== roomId && ses.parallelRoomId !== roomId) return ses;
          const crs = nextCourses.find((c) => c.id === ses.courseId);
          const replacement =
            crs?.semesters[ses.semesterId]?.defaultRoomId ?? fallbackRoomId;
          return {
            ...ses,
            roomId: ses.roomId === roomId ? replacement : ses.roomId,
            parallelRoomId:
              ses.parallelRoomId === roomId ? undefined : ses.parallelRoomId,
          };
        });

        return {
          ...prev,
          rooms: remainingRooms,
          courses: nextCourses,
          subjects: nextSubjects,
          sessions: nextSessions,
        };
      });
    },
    [commit]
  );

  // Professors with cascade referential integrity
  const upsertProfessor = useCallback(
    (prof: Professor) => {
      commit((prev) => {
        const exists = prev.professors.some((p) => p.id === prof.id);
        return {
          ...prev,
          professors: exists
            ? prev.professors.map((p) => (p.id === prof.id ? prof : p))
            : [...prev.professors, prof],
        };
      });
    },
    [commit]
  );

  const deleteProfessor = useCallback(
    (professorId: string) => {
      commit((prev) => ({
        ...prev,
        professors: prev.professors.filter((p) => p.id !== professorId),
        subjects: prev.subjects.map((s) => {
          if (!teamOf(s).includes(professorId)) return s;
          const next = { ...s, professorId: s.professorId === professorId ? '' : s.professorId };
          if (s.teamIds) next.teamIds = s.teamIds.filter((id) => id !== professorId);
          if (s.professorByKind) next.professorByKind = Object.fromEntries(Object.entries(s.professorByKind).filter(([, id]) => id !== professorId));
          return next;
        }),
        sessions: prev.sessions.map((ses) =>
          ses.professorId === professorId ? { ...ses, professorId: '' } : ses
        ),
      }));
    },
    [commit]
  );

  // Subjects (with sharedOfferKey professor propagation)
  const upsertSubject = useCallback(
    (subject: Subject, replaced: Record<string, string> = {}) => {
      commit((prev) => {
        const existing = prev.subjects.find((s) => s.id === subject.id);
        const sharedKey = subject.sharedOfferKey ?? existing?.sharedOfferKey;
        const profChanged = existing && existing.professorId !== subject.professorId;

        const teamChanged = existing && JSON.stringify(existing.teamIds ?? []) !== JSON.stringify(subject.teamIds ?? []);
        const kindChanged = existing && JSON.stringify(existing.professorByKind ?? {}) !== JSON.stringify(subject.professorByKind ?? {});

        // Pares (antes, después) de cada asignatura cuyo reparto cambia, la propia y las hermanas de una oferta compartida.
        const pairs: Array<[Subject | undefined, Subject]> = [[existing, subject]];
        const nextSubjects = existing
          ? prev.subjects.map((s) => {
              if (s.id === subject.id) return subject;
              if (
                (profChanged || teamChanged || kindChanged) &&
                sharedKey &&
                s.sharedOfferKey === sharedKey &&
                s.semesterId === subject.semesterId
              ) {
                const sibling = { ...s, professorId: subject.professorId, teamIds: subject.teamIds, professorByKind: subject.professorByKind };
                pairs.push([s, sibling]);
                return sibling;
              }
              return s;
            })
          : [...prev.subjects, subject];

        // Solo se reasigna lo que el cambio exige: guardar otros datos no borra el reparto del equipo.
        const nextSessions = existing
          ? pairs.reduce((acc, [before, after]) => reconcileSessions(before, after, acc, replaced), prev.sessions)
          : prev.sessions;

        return {
          ...prev,
          subjects: nextSubjects,
          sessions: nextSessions,
        };
      });
    },
    [commit]
  );

  const deleteSubject = useCallback(
    (subjectId: string) => {
      commit((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== subjectId),
        sessions: prev.sessions.filter((ses) => ses.subjectId !== subjectId),
      }));
    },
    [commit]
  );

  // Sessions (with optional sharedOfferKey and subject-professor bidirectional synchronization)
  const upsertSession = useCallback(
    (session: ScheduledSession, propagateShared = false, syncSubjectProf = false) => {
      commit((prev) => {
        const existing = prev.sessions.find((s) => s.id === session.id);
        const sharedKey = session.sharedOfferKey ?? existing?.sharedOfferKey;
        const targetSub = prev.subjects.find((sub) => sub.id === session.subjectId);
        const effectiveSharedKey = sharedKey ?? targetSub?.sharedOfferKey;

        let nextSessions = !existing
          ? [...prev.sessions, session]
          : prev.sessions.map((s) => {
              if (s.id === session.id) return session;
              if (
                propagateShared &&
                sharedKey &&
                s.sharedOfferKey === sharedKey &&
                s.semesterId === existing.semesterId &&
                s.day === existing.day &&
                s.slotId === existing.slotId
              ) {
                return {
                  ...s,
                  day: session.day,
                  slotId: session.slotId,
                  roomId: session.roomId,
                  professorId: session.professorId,
                };
              }
              return s;
            });

        // If updating titular professor on the subject, also sync all sessions of that subject
        // (and linked sharedOfferKey siblings when propagateShared is active)
        if (syncSubjectProf) {
          nextSessions = nextSessions.map((s) => {
            if (s.id === session.id) return s;
            if (s.subjectId === session.subjectId) {
              return { ...s, professorId: session.professorId };
            }
            if (
              propagateShared &&
              effectiveSharedKey &&
              s.sharedOfferKey === effectiveSharedKey &&
              s.semesterId === session.semesterId
            ) {
              return { ...s, professorId: session.professorId };
            }
            return s;
          });
        }

        // Keep subject.professorId synchronized when requested or when all sessions of this subject share the same professor
        const subjectSessions = nextSessions.filter((s) => s.subjectId === session.subjectId);
        const allSubjectSessionsMatch =
          subjectSessions.length > 0 &&
          subjectSessions.every((s) => s.professorId === session.professorId);

        const shouldUpdateSubject = syncSubjectProf || allSubjectSessionsMatch;
        const nextSubjects = shouldUpdateSubject
          ? prev.subjects.map((sub) => {
              if (sub.id === session.subjectId) {
                return { ...sub, professorId: session.professorId };
              }
              if (
                propagateShared &&
                effectiveSharedKey &&
                sub.sharedOfferKey === effectiveSharedKey &&
                sub.semesterId === session.semesterId
              ) {
                return { ...sub, professorId: session.professorId };
              }
              return sub;
            })
          : prev.subjects;

        return { ...prev, subjects: nextSubjects, sessions: nextSessions };
      });
    },
    [commit]
  );

  const deleteSession = useCallback(
    (sessionId: string, deleteShared = false) => {
      commit((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target) return prev;
        if (deleteShared && target.sharedOfferKey) {
          return {
            ...prev,
            sessions: prev.sessions.filter(
              (s) =>
                !(
                  s.id === sessionId ||
                  (s.sharedOfferKey === target.sharedOfferKey &&
                    s.semesterId === target.semesterId &&
                    s.day === target.day &&
                    s.slotId === target.slotId)
                )
            ),
          };
        }
        return {
          ...prev,
          sessions: prev.sessions.filter((s) => s.id !== sessionId),
        };
      });
    },
    [commit]
  );

  const toggleSessionLock = useCallback(
    (sessionId: string) => {
      commit((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId ? { ...s, locked: !s.locked } : s
        ),
      }));
    },
    [commit]
  );

  // Direct Drag & Drop Move, Smart Swap, or Stack (with period & sharedOfferKey sync)
  const moveOrSwapSession = useCallback(
    (
      sourceSessionId: string,
      targetDay: DayId,
      targetSlotId: string,
      targetParallelRoomId?: string,
      targetPeriodId?: string,
      mode: 'swap' | 'stack' = 'swap',
      propagateShared = true
    ) => {
      commit((prev) => {
        const source = prev.sessions.find((s) => s.id === sourceSessionId);
        if (!source) return prev;
        const resolvedPeriodId = targetPeriodId ?? source.periodId;
        if (
          source.day === targetDay &&
          source.slotId === targetSlotId &&
          (source.parallelRoomId ?? undefined) === (targetParallelRoomId ?? undefined) &&
          (source.periodId ?? undefined) === (resolvedPeriodId ?? undefined)
        ) {
          return prev;
        }

        const course = prev.courses.find((c) => c.id === source.courseId);
        const hasParallel = Boolean(
          course?.semesters[source.semesterId]?.parallelRoomIds &&
            course.semesters[source.semesterId].parallelRoomIds!.length > 1
        );

        const occupant =
          mode === 'stack'
            ? undefined
            : prev.sessions.find((s) => {
                if (s.id === source.id) return false;
                if (s.courseId !== source.courseId || s.semesterId !== source.semesterId) return false;
                if (s.day !== targetDay || s.slotId !== targetSlotId) return false;
                if ((s.periodId ?? undefined) !== (resolvedPeriodId ?? undefined)) return false;
                if (!hasParallel) return true;
                return (s.parallelRoomId || s.roomId) === targetParallelRoomId;
              });

        const nextRoomForSource =
          hasParallel && targetParallelRoomId ? targetParallelRoomId : source.roomId;
        const nextRoomForOccupant =
          occupant && hasParallel && source.parallelRoomId
            ? source.parallelRoomId
            : occupant?.roomId;

        const nextSessions = prev.sessions.map((s) => {
          if (s.id === source.id) {
            return {
              ...s,
              day: targetDay,
              slotId: targetSlotId,
              periodId: resolvedPeriodId,
              parallelRoomId: hasParallel ? targetParallelRoomId : s.parallelRoomId,
              roomId: nextRoomForSource,
            };
          }
          if (occupant && s.id === occupant.id) {
            return {
              ...s,
              day: source.day,
              slotId: source.slotId,
              periodId: source.periodId,
              parallelRoomId: hasParallel ? source.parallelRoomId : s.parallelRoomId,
              roomId: nextRoomForOccupant ?? s.roomId,
            };
          }
          // Synchronize sibling sessions linked via sharedOfferKey
          if (
            propagateShared &&
            source.sharedOfferKey &&
            s.sharedOfferKey === source.sharedOfferKey &&
            s.semesterId === source.semesterId &&
            s.day === source.day &&
            s.slotId === source.slotId
          ) {
            return {
              ...s,
              day: targetDay,
              slotId: targetSlotId,
              roomId: nextRoomForSource,
            };
          }
          if (
            propagateShared &&
            occupant?.sharedOfferKey &&
            s.sharedOfferKey === occupant.sharedOfferKey &&
            s.semesterId === occupant.semesterId &&
            s.day === occupant.day &&
            s.slotId === occupant.slotId
          ) {
            return {
              ...s,
              day: source.day,
              slotId: source.slotId,
              roomId: nextRoomForOccupant ?? s.roomId,
            };
          }
          return s;
        });

        return { ...prev, sessions: nextSessions };
      });
    },
    [commit]
  );

  const replaceSessionsWithUndo = useCallback(
    (nextSessions: ScheduledSession[]) => {
      commit((prev) => ({
        ...prev,
        sessions: nextSessions,
      }));
    },
    [commit]
  );

  // Compare within the state updater, not only in the modal's event handler.
  const replaceSessionsIfCurrent = useCallback((expected: AppState, nextSessions: ScheduledSession[]) => {
    commit(prev => prev === expected ? {...prev, sessions: nextSessions} : prev);
  }, [commit]);

  const clearSessionsByScope = useCallback(
    (
      scope: 'course' | 'degree' | 'faculty',
      semesterId: SemesterId,
      degreeId: string,
      courseId: string,
      keepLocked: boolean
    ) => {
      commit((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((ses) => {
          if (ses.semesterId !== semesterId) return true;
          const inScope =
            scope === 'faculty' ||
            (scope === 'degree' && ses.degreeId === degreeId) ||
            (scope === 'course' && ses.courseId === courseId);
          if (!inScope) return true;
          return keepLocked && Boolean(ses.locked);
        }),
      }));
    },
    [commit]
  );

  const importFullState = useCallback(
    (nextState: AppState) => {
      if(!validateState(nextState).valid) return;
      commit(() => ({ ...upgradeState(nextState), version: STORAGE_SCHEMA_VERSION }));
    },
    [commit]
  );

  const mergeScenarios = useCallback((incoming: ScenarioSnapshot[]) => {
    const known = new Set(scenarioRef.current.map((s) => s.id));
    const extra = incoming.filter((s) => !known.has(s.id)).slice(0, MAX_SCENARIOS - scenarioRef.current.length);
    return extra.length ? persistScenarios([...scenarioRef.current, ...extra]) : true;
  }, [persistScenarios]);

  const clearProfessors = useCallback(() => commit((prev) => (prev.professors.length ? withoutAllProfessors(prev) : prev)), [commit]);

  const updatePeriodDates = useCallback(() => commit((prev) => syncDates(prev, prev, 'outdated')), [commit]);

  const resetToSeed = useCallback(() => {
    commit(() => createSeedState());
  }, [commit]);

  return {
    state,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undoDepth: past.length,
    redoDepth: future.length,
    scenarios,
    storageWarning: [storageWarning,scenarioWarning].filter(Boolean).join(" · ") || null,
    recoveryRaw: initial.original,
    storageUsageKb,
    undo,
    redo,
    saveScenario,
    deleteScenario,
    renameScenario,
    restoreScenario,
    updateConfig,
    upsertDegree,
    deleteDegree,
    upsertCourse,
    deleteCourse,
    upsertRoom,
    deleteRoom,
    upsertProfessor,
    deleteProfessor,
    clearProfessors,
    upsertSubject,
    deleteSubject,
    upsertSession,
    deleteSession,
    toggleSessionLock,
    moveOrSwapSession,
    replaceSessionsWithUndo,
    replaceSessionsIfCurrent,
    clearSessionsByScope,
    importFullState,
    mergeScenarios,
    updatePeriodDates,
    applyGenericImport: (patch:ParsedImportPreview,base:AppState)=>commit(prev=>applyGenericImportIfCurrent(prev,base,patch)),
    applyDocumentary: (candidate:AppState,base:AppState)=>commit(prev=>prev===base&&validateState(candidate).valid?candidate:prev),
    resetToSeed,
  };
}
