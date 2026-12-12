import { useCallback, useEffect, useState } from 'react';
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

const STORAGE_KEY = 'educ_horarios_ulpgc_state_v1';
const SCENARIOS_STORAGE_KEY = 'educ_horarios_ulpgc_scenarios_v1';
const MAX_HISTORY = 25;
const MAX_SCENARIOS = 6;

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as AppState;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.degrees) ||
      !Array.isArray(parsed.sessions)
    ) {
      return createSeedState();
    }
    const seed = createSeedState();

    const parsedVersion = parsed.version ?? 1;
    const seedCodeBySubjectId = new Map(
      seed.subjects.filter((s) => s.code).map((s) => [s.id, s.code!])
    );

    // Auto-upgrade from earlier versions (< v5):
    // - < v4: install Educación Infantil weekPeriods + Doble Grado EI+EP 26-27
    // - < v5: remove legacy invented seed professors (keeping real user-added ones) & hydrate official ULPGC subject codes
    if (parsedVersion < STORAGE_SCHEMA_VERSION) {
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
          enrolledStudents:
            typeof c.enrolledStudents === 'number'
              ? c.enrolledStudents
              : seed.courses.find((sc) => sc.id === c.id)?.enrolledStudents ?? 50,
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
        version: STORAGE_SCHEMA_VERSION,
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

    const hydratedCourses = (parsed.courses ?? seed.courses).map((c) => {
      if (typeof c.enrolledStudents === 'number') return c;
      const seedMatch = seed.courses.find((sc) => sc.id === c.id);
      return { ...c, enrolledStudents: seedMatch?.enrolledStudents ?? 50 };
    });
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
  } catch {
    return createSeedState();
  }
}

function loadScenarios(): ScenarioSnapshot[] {
  try {
    const raw = localStorage.getItem(SCENARIOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_SCENARIOS);
  } catch {
    return [];
  }
}

export function useScheduleStore() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [past, setPast] = useState<AppState[]>([]);
  const [future, setFuture] = useState<AppState[]>([]);
  const [scenarios, setScenarios] = useState<ScenarioSnapshot[]>(() => loadScenarios());
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [storageUsageKb, setStorageUsageKb] = useState<number>(0);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(state);
      localStorage.setItem(STORAGE_KEY, serialized);
      const scenariosSerialized = localStorage.getItem(SCENARIOS_STORAGE_KEY) ?? '';
      const totalKb = Math.round((serialized.length + scenariosSerialized.length) / 1024);
      setStorageUsageKb(totalKb);
      if (totalKb > 3800) {
        setStorageWarning(
          `El almacenamiento local está cerca del límite (${totalKb} KB). Conviene descargar una copia de seguridad JSON o eliminar escenarios antiguos.`
        );
      } else {
        setStorageWarning(null);
      }
    } catch {
      setStorageWarning(
        'No se pudieron guardar los últimos cambios en el navegador por límite de espacio (QuotaExceeded). Exporta una copia JSON y elimina escenarios guardados.'
      );
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(scenarios));
    } catch {
      setStorageWarning(
        'Sin espacio suficiente para guardar el escenario en el navegador. Elimina algún escenario previo o exporta una copia JSON.'
      );
    }
  }, [scenarios]);

  const commit = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previousState = prevPast[prevPast.length - 1];
      setState((current) => {
        setFuture((f) => [current, ...f.slice(0, MAX_HISTORY - 1)]);
        return previousState;
      });
      return prevPast.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const nextState = prevFuture[0];
      setState((current) => {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), current]);
        return nextState;
      });
      return prevFuture.slice(1);
    });
  }, []);

  // Scenario Snapshots (Escenario A vs Escenario B) — compact per-semester storage (~50% smaller localStorage footprint)
  const saveScenario = useCallback(
    (name: string, semesterId: SemesterId, notes?: string) => {
      const trimmed =
        name.trim() ||
        `Escenario ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
      const semesterSessions = state.sessions.filter((s) => s.semesterId === semesterId);
      const snapshot: ScenarioSnapshot = {
        id: `scen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        createdAt: new Date().toISOString(),
        semesterId,
        sessions: JSON.parse(JSON.stringify(semesterSessions)),
        notes: notes?.trim() || undefined,
      };
      setScenarios((prev) => [snapshot, ...prev].slice(0, MAX_SCENARIOS));
      return snapshot;
    },
    [state.sessions]
  );

  const deleteScenario = useCallback((scenarioId: string) => {
    setScenarios((prev) => prev.filter((s) => s.id !== scenarioId));
  }, []);

  const renameScenario = useCallback((scenarioId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setScenarios((prev) =>
      prev.map((s) => (s.id === scenarioId ? { ...s, name: trimmed } : s))
    );
  }, []);

  const restoreScenario = useCallback(
    (scenarioId: string) => {
      const target = scenarios.find((s) => s.id === scenarioId);
      if (!target) return false;
      commit((prev) => {
        const targetSemSessions = target.sessions.filter(
          (s) => s.semesterId === target.semesterId
        );
        const preservedOtherSem = prev.sessions.filter(
          (s) => s.semesterId !== target.semesterId
        );
        return {
          ...prev,
          sessions: [
            ...preservedOtherSem,
            ...JSON.parse(JSON.stringify(targetSemSessions)),
          ],
        };
      });
      return true;
    },
    [scenarios, commit]
  );

  const updateConfig = useCallback(
    (patch: Partial<FacultyConfig>) => {
      commit((prev) => {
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

        const nextSessions = prev.sessions.filter(
          (ses) => validDaySet.has(ses.day) && validSlotSet.has(ses.slotId)
        );

        return {
          ...prev,
          config: nextConfig,
          courses: nextCourses,
          sessions: nextSessions,
        };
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
        subjects: prev.subjects.map((s) =>
          s.professorId === professorId ? { ...s, professorId: '' } : s
        ),
        sessions: prev.sessions.map((ses) =>
          ses.professorId === professorId ? { ...ses, professorId: '' } : ses
        ),
      }));
    },
    [commit]
  );

  // Subjects (with sharedOfferKey professor propagation)
  const upsertSubject = useCallback(
    (subject: Subject) => {
      commit((prev) => {
        const existing = prev.subjects.find((s) => s.id === subject.id);
        const sharedKey = subject.sharedOfferKey ?? existing?.sharedOfferKey;
        const profChanged = existing && existing.professorId !== subject.professorId;

        const nextSubjects = existing
          ? prev.subjects.map((s) => {
              if (s.id === subject.id) return subject;
              if (
                profChanged &&
                sharedKey &&
                s.sharedOfferKey === sharedKey &&
                s.semesterId === subject.semesterId
              ) {
                return { ...s, professorId: subject.professorId };
              }
              return s;
            })
          : [...prev.subjects, subject];

        const nextSessions = existing
          ? prev.sessions.map((ses) => {
              if (ses.subjectId === subject.id) {
                return { ...ses, professorId: subject.professorId };
              }
              if (
                profChanged &&
                sharedKey &&
                ses.sharedOfferKey === sharedKey &&
                ses.semesterId === subject.semesterId
              ) {
                return { ...ses, professorId: subject.professorId };
              }
              return ses;
            })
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
      commit(() => ({ ...nextState, version: STORAGE_SCHEMA_VERSION }));
    },
    [commit]
  );

  const mergeCatalogData = useCallback(
    (
      patch: Partial<
        Pick<AppState, 'degrees' | 'courses' | 'rooms' | 'professors' | 'subjects' | 'sessions'>
      >,
      mode: 'merge' | 'replace'
    ) => {
      commit((prev) => {
        if (mode === 'replace') {
          return {
            ...prev,
            degrees: patch.degrees && patch.degrees.length > 0 ? patch.degrees : prev.degrees,
            courses: patch.courses && patch.courses.length > 0 ? patch.courses : prev.courses,
            rooms: patch.rooms && patch.rooms.length > 0 ? patch.rooms : prev.rooms,
            professors:
              patch.professors && patch.professors.length > 0 ? patch.professors : prev.professors,
            subjects: patch.subjects && patch.subjects.length > 0 ? patch.subjects : prev.subjects,
            sessions: patch.sessions !== undefined ? patch.sessions : prev.sessions,
          };
        }

        const mergeById = <T extends { id: string }>(base: T[], incoming?: T[]): T[] => {
          if (!incoming || incoming.length === 0) return base;
          const map = new Map(base.map((item) => [item.id, item]));
          for (const item of incoming) {
            map.set(item.id, item);
          }
          return Array.from(map.values());
        };

        return {
          ...prev,
          degrees: mergeById(prev.degrees, patch.degrees),
          courses: mergeById(prev.courses, patch.courses),
          rooms: mergeById(prev.rooms, patch.rooms),
          professors: mergeById(prev.professors, patch.professors),
          subjects: mergeById(prev.subjects, patch.subjects),
          sessions: mergeById(prev.sessions, patch.sessions),
        };
      });
    },
    [commit]
  );

  const resetToSeed = useCallback(() => {
    commit(() => createSeedState());
  }, [commit]);

  return {
    state,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    scenarios,
    storageWarning,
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
    upsertSubject,
    deleteSubject,
    upsertSession,
    deleteSession,
    toggleSessionLock,
    moveOrSwapSession,
    replaceSessionsWithUndo,
    clearSessionsByScope,
    importFullState,
    mergeCatalogData,
    resetToSeed,
  };
}
