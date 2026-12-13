import type { AppState, ScheduledSession } from '../types/schedule';

/**
 * Versión 6 de los datos guardados:
 * - la aplicación deja de gestionar matrículas;
 * - los aforos que traía de fábrica (sin fuente) pasan a «sin registrar»;
 * - calendario 2026-2027: se añade el 2 de noviembre y se retira el 7 de diciembre;
 * - 3.º de Primaria, 2.º semestre: se incorporan las semanas 14-15.
 * Solo cambia valores que sigan como venían de fábrica; lo editado por la persona se conserva.
 */

/** Aforos que la aplicación traía hasta la versión 5. No proceden de ningún documento oficial. */
const SEEDED_CAPACITY: Record<string, number> = {
  'room-a11': 65, 'room-a15': 65, 'room-25': 60, 'room-05': 45, 'room-06': 45, 'room-inf1': 60,
  'room-a12': 70, 'room-11': 65, 'room-12': 65, 'room-21': 65, 'room-22': 65, 'room-31': 65,
  'room-32': 65, 'room-33': 60, 'room-04': 65, 'room-a14': 65, 'room-a17': 65, 'room-inf2': 60,
  'room-mus': 55, 'room-ef': 60, 'room-mat': 60, 'room-pla': 40, 'room-a21': 65, 'room-a22': 55,
  'room-a25': 65, 'room-a26': 55, 'room-a27': 65, 'room-20': 65, 'room-07': 55, 'room-gim': 55,
  'room-ing': 50, 'room-len': 50, 'room-exp': 50, 'room-ef2': 55,
};

const THIRD_YEAR = ['course-ep-3c', 'course-ep-3d', 'course-ep-3e', 'course-ep-3f'];

const place = (s: ScheduledSession) => [s.subjectId, s.day, s.slotId, s.roomId, s.kind].join('|');

export function migrateToV6(state: AppState, seed: AppState): AppState {
  const { sharedAttendance: _dropped, ...rest } = state as AppState & { sharedAttendance?: unknown };

  let courses = rest.courses.map((course) => {
    const { enrolledStudents: _enrolment, ...clean } = course as typeof course & { enrolledStudents?: unknown };
    return clean;
  });
  const subjects = rest.subjects.map((subject) => {
    const { attendanceByKind: _attendance, ...clean } = subject as typeof subject & { attendanceByKind?: unknown };
    return clean;
  });
  const rooms = rest.rooms.map((room) =>
    SEEDED_CAPACITY[room.id] === room.capacity ? { ...room, capacity: 0 } : room
  );

  const sameYear = rest.config.academicYear === seed.config.academicYear;
  let holidays = rest.config.nonTeachingPeriods;
  if (sameYear && holidays) {
    holidays = holidays.map((h) =>
      h.id === 'nt-s1-puente-dic' && h.startDate === '2026-12-07' && h.endDate === '2026-12-08'
        ? { ...h, startDate: '2026-12-08', label: 'Inmaculada Concepción' }
        : h
    );
    const added = seed.config.nonTeachingPeriods?.find((h) => h.id === 'nt-s1-difuntos');
    if (added && !holidays.some((h) => h.startDate <= added.startDate && h.endDate >= added.startDate)) {
      holidays = [...holidays, added].sort((a, b) => a.startDate.localeCompare(b.startDate));
    }
  }

  let sessions = rest.sessions;
  if (sameYear) {
    for (const courseId of THIRD_YEAR) {
      const stored = courses.find((c) => c.id === courseId);
      const target = seed.courses.find((c) => c.id === courseId);
      if (!stored || !target || stored.semesters.S2.weekPeriods?.length) continue;

      const mine = sessions.filter((s) => s.courseId === courseId && s.semesterId === 'S2');
      const theirs = seed.sessions.filter((s) => s.courseId === courseId && s.semesterId === 'S2');
      const early = theirs.filter((s) => s.periodId?.endsWith('-w813'));
      const late = theirs.filter((s) => s.periodId?.endsWith('-w1415'));
      // Si alguien ha movido, añadido o quitado clases de este grupo, no se toca.
      const untouched =
        mine.length === early.length &&
        early.every((s) => mine.some((m) => m.id === s.id && !m.periodId && place(m) === place(s)));
      if (!untouched) continue;

      const periodById = new Map(early.map((s) => [s.id, s.periodId]));
      const teacherBySubject = new Map(mine.map((s) => [s.subjectId, s.professorId]));
      sessions = [
        ...sessions.map((s) => (periodById.has(s.id) ? { ...s, periodId: periodById.get(s.id) } : s)),
        ...late.map((s) => ({ ...s, professorId: teacherBySubject.get(s.subjectId) ?? '' })),
      ];
      courses = courses.map((c) =>
        c.id === courseId
          ? {
              ...c,
              semesters: {
                ...c.semesters,
                S2: {
                  ...c.semesters.S2,
                  weeksLabel: target.semesters.S2.weeksLabel,
                  weeksSubLabel: target.semesters.S2.weeksSubLabel,
                  weekPeriods: target.semesters.S2.weekPeriods,
                  footnote: target.semesters.S2.footnote,
                },
              },
            }
          : c
      );
    }
  }

  return {
    ...rest,
    version: 6,
    config: holidays ? { ...rest.config, nonTeachingPeriods: holidays } : rest.config,
    courses,
    subjects,
    rooms,
    sessions,
  };
}
