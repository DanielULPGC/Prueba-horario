import {resolveTeachingRange,calendarCourseIndex} from './academicCalendar';
import { resolveAttendance, resolvePhysicalAttendance } from './attendance';
import {
  AppState,
  ConflictItem,
  CourseGroup,
  DAY_LABELS,
  DayId,
  ROOM_TYPE_LABELS,
  ScheduledSession,
  ScheduleQualityMetrics,
  SemesterId,
  SessionKind,
  Subject,
} from '../types/schedule';

export function getRequiredSessionCount(subject: Subject): number {
  if (subject.hasDesdoble) {
    return (subject.granGrupoSessions ?? 1) + (subject.desdobladoSessions ?? 2);
  }
  return Math.max(1, subject.sessionsPerWeek);
}

export function getRequiredCapacity(
  course: CourseGroup | undefined,
  kind: SessionKind,
  subject?: Subject
): number {
  // Legacy numeric callers use the known component; unknown remains explicit in the independent report.
  return resolveAttendance(course,kind,subject).count ?? 0;
}

export function getSessionWeekRange(
  course: CourseGroup | undefined,
  ses: ScheduledSession,
  semesterLabel?: string
): [number, number] {
  // Unknown ranges remain conservative for collision detection, and are flagged separately.
  return resolveTeachingRange(course,ses.semesterId,ses.periodId,semesterLabel) ?? [1,15];
}

export function weekRangesOverlap(a: [number, number], b: [number, number]): boolean {
  return a[0] <= b[1] && b[0] <= a[1];
}

export function getCourseActiveTimeSlots(
  state: AppState,
  course: CourseGroup | undefined,
  semesterId: SemesterId
) {
  const slotIds = course?.semesters[semesterId]?.slotIds;
  if (slotIds && slotIds.length > 0) {
    const idSet = new Set(slotIds);
    const filtered = state.config.timeSlots.filter((t) => idSet.has(t.id));
    if (filtered.length > 0) return filtered;
  }
  return state.config.timeSlots;
}

export function deduplicateSharedSessions(list: ScheduledSession[]): ScheduledSession[] {
  const seenShared = new Set<string>();
  const unique: ScheduledSession[] = [];
  for (const ses of list) {
    if (ses.sharedOfferKey) {
      const k = `${ses.semesterId}__${ses.day}__${ses.slotId}__${ses.roomId}__${ses.professorId}__${ses.kind}__${ses.sharedOfferKey}`;
      if (seenShared.has(k)) continue;
      seenShared.add(k);
    }
    unique.push(ses);
  }
  return unique;
}

function deduplicateSharedSessionsForPeriodCheck(
  list: ScheduledSession[],
  courseMap: Map<string, CourseGroup>
): ScheduledSession[] {
  const seenShared = new Map<string, [number, number][]>();
  const unique: ScheduledSession[] = [];
  for (const ses of list) {
    const range = getSessionWeekRange(courseMap.get(ses.courseId), ses);
    if (ses.sharedOfferKey) {
      const k = `${ses.semesterId}__${ses.day}__${ses.slotId}__${ses.roomId}__${ses.professorId}__${ses.kind}__${ses.sharedOfferKey}`;
      const ranges = seenShared.get(k) ?? [];
      if (ranges.some((r) => r[0] === range[0] && r[1] === range[1])) {
        continue;
      }
      ranges.push(range);
      seenShared.set(k, ranges);
    }
    unique.push(ses);
  }
  return unique;
}

function findOverlappingSessions(
  list: ScheduledSession[],
  courseMap: Map<string, CourseGroup>,
  slotMap?: Map<string, {startHour: number; endHour: number}>,
  ignoreShared = false,
  skipPair?: (a: ScheduledSession,b: ScheduledSession) => boolean
): ScheduledSession[] {
  if (list.length <= 1) return [];
  const ranges = list.map((s) => getSessionWeekRange(courseMap.get(s.courseId), s));
  const overlapping = new Set<number>();
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (skipPair?.(a,b)) continue;
      const x = slotMap?.get(a.slotId), y = slotMap?.get(b.slotId);
      if (ignoreShared && a.sharedOfferKey && a.sharedOfferKey === b.sharedOfferKey && (a.slotId === b.slotId || Boolean(x&&y&&x.startHour===y.startHour&&x.endHour===y.endHour)) && a.roomId === b.roomId && a.kind === b.kind && a.courseId !== b.courseId) continue;
      if (slotMap && (!x || !y || x.startHour >= y.endHour || y.startHour >= x.endHour)) continue;
      if (weekRangesOverlap(ranges[i], ranges[j])) {
        overlapping.add(i);
        overlapping.add(j);
      }
    }
  }
  return Array.from(overlapping)
    .sort((a, b) => a - b)
    .map((idx) => list[idx]);
}

export function computeProfessorPeakWeeklyHours(
  sessions: ScheduledSession[],
  courseMap: Map<string, CourseGroup>,
  slotDurationMap: Map<string, number>
): number {
  const unique = deduplicateSharedSessionsForPeriodCheck(sessions, courseMap);
  let maxHours = 0;
  for (let w = 1; w <= 15; w++) {
    let weekHours = 0;
    const seen = new Set<string>();
    for (const s of unique) {
      const [sw, ew] = getSessionWeekRange(courseMap.get(s.courseId), s);
      if (w >= sw && w <= ew) {
        const key = s.sharedOfferKey ? JSON.stringify([s.day,s.slotId,s.roomId,s.professorId,s.kind,s.sharedOfferKey]) : s.id;
        if (seen.has(key)) continue;
        seen.add(key);
        weekHours += slotDurationMap.get(s.slotId) ?? 2;
      }
    }
    if (weekHours > maxHours) maxHours = weekHours;
  }
  return maxHours;
}

export function getProfessorSemesterHoursMap(
  state: AppState,
  semesterId: SemesterId
): Map<string, number> {
  const courseMap = calendarCourseIndex(state);
  const slotDurationMap = new Map(
    state.config.timeSlots.map((t) => [t.id, Math.max(0, t.endHour - t.startHour)])
  );
  const byProf = new Map<string, ScheduledSession[]>();
  for (const s of state.sessions) {
    if (s.semesterId !== semesterId || !s.professorId) continue;
    const list = byProf.get(s.professorId) ?? [];
    list.push(s);
    byProf.set(s.professorId, list);
  }
  const result = new Map<string, number>();
  for (const [pid, list] of byProf.entries()) {
    result.set(pid, computeProfessorPeakWeeklyHours(list, courseMap, slotDurationMap));
  }
  return result;
}

export function computeRoomPeakWeeklyHours(
  sessions: ScheduledSession[],
  courseMap: Map<string, CourseGroup>,
  slotDurationMap: Map<string, number>
): number {
  const unique = deduplicateSharedSessionsForPeriodCheck(sessions, courseMap);
  let maxHours = 0;
  for (let w = 1; w <= 15; w++) {
    let weekHours = 0;
    const seenDaySlot = new Set<string>();
    for (const s of unique) {
      const [sw, ew] = getSessionWeekRange(courseMap.get(s.courseId), s);
      if (w >= sw && w <= ew) {
        const dk = `${s.day}__${s.slotId}`;
        if (!seenDaySlot.has(dk)) {
          seenDaySlot.add(dk);
          weekHours += slotDurationMap.get(s.slotId) ?? 2;
        }
      }
    }
    if (weekHours > maxHours) maxHours = weekHours;
  }
  return maxHours;
}

export function getRoomSemesterHoursMap(
  state: AppState,
  semesterId: SemesterId
): Map<string, number> {
  const courseMap = calendarCourseIndex(state);
  const slotDurationMap = new Map(
    state.config.timeSlots.map((t) => [t.id, Math.max(0, t.endHour - t.startHour)])
  );
  const byRoom = new Map<string, ScheduledSession[]>();
  for (const s of state.sessions) {
    if (s.semesterId !== semesterId || !s.roomId) continue;
    const list = byRoom.get(s.roomId) ?? [];
    list.push(s);
    byRoom.set(s.roomId, list);
  }
  const result = new Map<string, number>();
  for (const [rid, list] of byRoom.entries()) {
    result.set(rid, computeRoomPeakWeeklyHours(list, courseMap, slotDurationMap));
  }
  return result;
}

export function computeScheduleMetrics(
  state: AppState,
  semesterId: SemesterId,
  courseFilterId?: string
): ScheduleQualityMetrics {
  const sessions = state.sessions.filter(
    (s) => s.semesterId === semesterId && (!courseFilterId || s.courseId === courseFilterId)
  );
  const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));
  const courseMap = calendarCourseIndex(state);
  const slotMetaMap = new Map(state.config.timeSlots.map((t, i) => [t.id, { ...t, idx: i }]));
  const slotDurationMap = new Map(
    state.config.timeSlots.map((t) => [t.id, Math.max(0, t.endHour - t.startHour)])
  );

  let morningStudentGaps = 0;
  let afternoonStudentGaps = 0;
  let studentBuildingSwitches = 0;

  const targetCourses = courseFilterId
    ? state.courses.filter((c) => c.id === courseFilterId)
    : state.courses;

  for (const crs of targetCourses) {
    const semCfg = crs.semesters[semesterId];
    if (!semCfg?.enabled) continue;
    const hasParallel = Boolean(semCfg.parallelRoomIds && semCfg.parallelRoomIds.length > 1);
    if (hasParallel) continue;

    // Evaluate per week period (or default single grid) and per shift (never penalize lunch 12-14 -> 15-17)
    const periods =
      semCfg.weekPeriods && semCfg.weekPeriods.length > 0
        ? semCfg.weekPeriods
        : [
            {
              id: '__default__',
              days: semCfg.days,
              slotIds: getCourseActiveTimeSlots(state, crs, semesterId).map((t) => t.id),
              startWeek: 1,
              endWeek: 15,
            },
          ];

    // Skip secondary disjoint continuation periods that duplicate the exact same course subjects
    // (e.g. W7-10 continuation of W1-6, or W15 single-week continuation) so we don't double-count gaps
    const seenPeriods = periods.filter((p, idx) => {
      if (idx === 0) return true;
      const prev = periods[idx - 1];
      if (p.startWeek > prev.endWeek) {
        const pSes = sessions.filter((s) => s.courseId === crs.id && s.periodId === p.id);
        const prevSes = sessions.filter((s) => s.courseId === crs.id && s.periodId === prev.id);
        const prevSubs = new Set(prevSes.map((s) => s.subjectId));
        if (pSes.length > 0 && pSes.every((s) => prevSubs.has(s.subjectId))) {
          return false;
        }
      }
      return true;
    });

    for (const period of seenPeriods) {
      const periodSlots = state.config.timeSlots.filter((t) => period.slotIds.includes(t.id));
      const shifts: Array<'manana' | 'tarde'> = ['manana', 'tarde'];

      for (const shift of shifts) {
        const shiftSlots = periodSlots.filter((t) => t.shift === shift);
        if (shiftSlots.length < 2) continue;
        const shiftSlotIdx = new Map(shiftSlots.map((t, i) => [t.id, i]));

        for (const day of period.days) {
          const bySlot = new Map<string, ScheduledSession>();
          for (const s of sessions) {
            if (s.courseId !== crs.id || s.day !== day) continue;
            if (period.id !== '__default__' && s.periodId && s.periodId !== period.id) continue;
            if (!shiftSlotIdx.has(s.slotId)) continue;
            if (!bySlot.has(s.slotId)) bySlot.set(s.slotId, s);
          }
          const daySes = Array.from(bySlot.values()).sort(
            (a, b) => (shiftSlotIdx.get(a.slotId) ?? 0) - (shiftSlotIdx.get(b.slotId) ?? 0)
          );
          for (let i = 1; i < daySes.length; i++) {
            const diff =
              (shiftSlotIdx.get(daySes[i].slotId) ?? 0) -
              (shiftSlotIdx.get(daySes[i - 1].slotId) ?? 0);
            if (diff > 1) {
              if (shift === 'manana') morningStudentGaps += diff - 1;
              else afternoonStudentGaps += diff - 1;
            } else if (diff === 1) {
              const b1 = roomMap.get(daySes[i - 1].roomId)?.building;
              const b2 = roomMap.get(daySes[i].roomId)?.building;
              if (b1 && b2 && b1 !== b2) {
                studentBuildingSwitches++;
              }
            }
          }
        }
      }
    }
  }

  const studentGaps = morningStudentGaps + afternoonStudentGaps;

  // Professor consecutive building switches, preferred-slot hits & overload count
  let profBuildingSwitches = 0;
  let preferredSlotsHit = 0;
  let overloadedProfessors = 0;

  const allSemSessions = deduplicateSharedSessionsForPeriodCheck(
    state.sessions.filter((s) => s.semesterId === semesterId),
    courseMap
  );
  const scopedUnique = deduplicateSharedSessionsForPeriodCheck(sessions, courseMap);
  const involvedProfIds = new Set(scopedUnique.map((s) => s.professorId).filter(Boolean));

  for (const pid of involvedProfIds) {
    const prof = profMap.get(pid);
    if (!prof) continue;
    const pSesScope = scopedUnique.filter((s) => s.professorId === pid);
    for (const s of pSesScope) {
      if (prof.availability[`${s.day}__${s.slotId}`] === 'preferente') {
        preferredSlotsHit++;
      }
    }
    const pSesAll = allSemSessions.filter((s) => s.professorId === pid);
    const peakHours = computeProfessorPeakWeeklyHours(pSesAll, courseMap, slotDurationMap);
    if (prof.maxWeeklyHours > 0 && peakHours > prof.maxWeeklyHours) {
      overloadedProfessors++;
    }

    for (const day of state.config.activeDays) {
      const daySes = pSesAll
        .filter((s) => s.day === day)
        .sort((a, b) => (slotMetaMap.get(a.slotId)?.idx ?? 0) - (slotMetaMap.get(b.slotId)?.idx ?? 0));
      for (let i = 1; i < daySes.length; i++) {
        const prevMeta = slotMetaMap.get(daySes[i - 1].slotId);
        const currMeta = slotMetaMap.get(daySes[i].slotId);
        if (!prevMeta || !currMeta) continue;
        if (currMeta.idx - prevMeta.idx === 1 && prevMeta.shift === currMeta.shift) {
          const r1 = getSessionWeekRange(courseMap.get(daySes[i - 1].courseId), daySes[i - 1]);
          const r2 = getSessionWeekRange(courseMap.get(daySes[i].courseId), daySes[i]);
          if (!weekRangesOverlap(r1, r2)) continue;
          const b1 = roomMap.get(daySes[i - 1].roomId)?.building;
          const b2 = roomMap.get(daySes[i].roomId)?.building;
          if (b1 && b2 && b1 !== b2) {
            profBuildingSwitches++;
          }
        }
      }
    }
  }

  // Room stability per subject (skip subjects that intentionally use a workshop only for desdobles)
  let roomInstabilityCount = 0;
  const subRooms = new Map<string, Set<string>>();
  for (const ses of sessions) {
    const sub = subjectMap.get(ses.subjectId);
    if (sub?.desdobladoRoomId && ses.kind === 'desdoblado') continue;
    const set = subRooms.get(ses.subjectId) ?? new Set<string>();
    if (ses.roomId) set.add(ses.roomId);
    subRooms.set(ses.subjectId, set);
  }
  for (const [, rSet] of subRooms.entries()) {
    if (rSet.size > 1) roomInstabilityCount++;
  }

  const objectivePenalty = Math.max(
    0,
    studentGaps * 30 +
      studentBuildingSwitches * 16 +
      profBuildingSwitches * 14 +
      roomInstabilityCount * 20 +
      overloadedProfessors * 35 -
      preferredSlotsHit * 5
  );

  return {
    studentGaps,
    morningStudentGaps,
    afternoonStudentGaps,
    studentBuildingSwitches,
    profBuildingSwitches,
    roomInstabilityCount,
    preferredSlotsHit,
    overloadedProfessors,
    totalSessions: sessions.length,
    objectivePenalty,
  };
}

export function detectConflicts(state: AppState, semesterFilter?: SemesterId): ConflictItem[] {
  const conflicts: ConflictItem[] = [];

  const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));
  const courseMap = calendarCourseIndex(state);
  const slotDurationMap = new Map(
    state.config.timeSlots.map((t) => [t.id, Math.max(0, t.endHour - t.startHour)])
  );

  const slotMap = new Map(state.config.timeSlots.map(t => [t.id,t]));
  const relevantSessions = semesterFilter
    ? state.sessions.filter((s) => s.semesterId === semesterFilter)
    : state.sessions;

  const byRoomSlot = new Map<string, ScheduledSession[]>();
  const byProfSlot = new Map<string, ScheduledSession[]>();
  const byCourseColumnSlot = new Map<string, ScheduledSession[]>();
  const bySubjectDay = new Map<string, ScheduledSession[]>();
  const byProfSemester = new Map<string, { sessions: ScheduledSession[]; sem: SemesterId; profId: string }>();
  const bySharedOfferSlot = new Map<string, ScheduledSession[]>();
  const bySubjectSemesterRooms = new Map<
    string,
    { roomIds: Set<string>; sessionIds: string[]; sem: SemesterId; subId: string; courseId: string }
  >();

  for (const ses of relevantSessions) {
    const course = courseMap.get(ses.courseId);
    const sub = subjectMap.get(ses.subjectId);
    const room = roomMap.get(ses.roomId);
    const prof = profMap.get(ses.professorId);

    const sem = course?.semesters[ses.semesterId];
    const period = sem?.weekPeriods?.find(p => p.id === ses.periodId);
    const problems: string[] = [];
    if (!course || !sub || !room || !slotMap.has(ses.slotId) || (ses.professorId && !prof)) problems.push('Referencia inexistente');
    if (course && sub && (course.degreeId !== ses.degreeId || sub.degreeId !== ses.degreeId || sub.courseId !== ses.courseId || sub.semesterId !== ses.semesterId)) problems.push('Asignatura, curso, titulación o semestre incompatibles');
    if (!sem?.enabled) problems.push('Semestre no habilitado');
    if (ses.periodId && !period) problems.push('Periodo inexistente');
    if (sem?.weekPeriods?.length && !ses.periodId) problems.push('Periodo no especificado');
    if (!resolveTeachingRange(course,ses.semesterId,ses.periodId,state.config.semesters[ses.semesterId].weeksLabel)) problems.push('Semanas lectivas no evaluables');
    if (ses.sharedOfferKey && ses.sharedOfferKey!==sub?.sharedOfferKey) problems.push('Clave compartida no corresponde a la oferta');
    if (!state.config.activeDays.includes(ses.day) || !(period?.days ?? sem?.days ?? []).includes(ses.day)) problems.push('Día no autorizado');
    const allowed = period?.slotIds ?? sem?.slotIds;
    if (allowed && !allowed.includes(ses.slotId)) problems.push('Franja no autorizada');
    if (problems.length) conflicts.push({id:`invalid-${ses.id}`,type:'invalid_session',severity:'error',semesterId:ses.semesterId,day:ses.day,slotId:ses.slotId,sessionIds:[ses.id],courseId:ses.courseId,subjectId:ses.subjectId,title:'Sesión inválida',detail:problems.join('; ')});
    if (ses.roomId) {
      const kRoom = `${ses.semesterId}__${ses.day}__${ses.roomId}`;
      const list = byRoomSlot.get(kRoom) ?? [];
      list.push(ses);
      byRoomSlot.set(kRoom, list);
    }

    if (ses.professorId) {
      const kProf = `${ses.semesterId}__${ses.day}__${ses.professorId}`;
      const list = byProfSlot.get(kProf) ?? [];
      list.push(ses);
      byProfSlot.set(kProf, list);

      const kProfSem = `${ses.semesterId}__${ses.professorId}`;
      const acc = byProfSemester.get(kProfSem) ?? {
        sessions: [],
        sem: ses.semesterId,
        profId: ses.professorId,
      };
      acc.sessions.push(ses);
      byProfSemester.set(kProfSem, acc);
    }

    const semSettings = course?.semesters[ses.semesterId];
    const hasParallel = Boolean(semSettings?.parallelRoomIds && semSettings.parallelRoomIds.length > 1);
    const colKey = hasParallel ? ses.parallelRoomId || ses.roomId : 'single';
    const kGroup = `${ses.semesterId}__${ses.courseId}__${ses.day}__${colKey}`;
    const gList = byCourseColumnSlot.get(kGroup) ?? [];
    gList.push(ses);
    byCourseColumnSlot.set(kGroup, gList);

    const kSubDay = `${ses.semesterId}__${ses.subjectId}__${ses.day}__${ses.periodId ?? 'default'}`;
    const sdList = bySubjectDay.get(kSubDay) ?? [];
    sdList.push(ses);
    bySubjectDay.set(kSubDay, sdList);

    if (ses.roomId && !(sub?.desdobladoRoomId && ses.kind === 'desdoblado')) {
      const kSubRooms = `${ses.semesterId}__${ses.subjectId}`;
      const rAcc = bySubjectSemesterRooms.get(kSubRooms) ?? {
        roomIds: new Set<string>(),
        sessionIds: [],
        sem: ses.semesterId,
        subId: ses.subjectId,
        courseId: ses.courseId,
      };
      rAcc.roomIds.add(ses.roomId);
      rAcc.sessionIds.push(ses.id);
      bySubjectSemesterRooms.set(kSubRooms, rAcc);
    }

    // 5. Professor unavailability
    const availKey = `${ses.day}__${ses.slotId}`;
    if (prof && (prof.availability[availKey] === 'no_disponible' || state.config.timeSlots.some(t => { const x=slotMap.get(ses.slotId); return x && t.startHour < x.endHour && x.startHour < t.endHour && prof.availability[`${ses.day}__${t.id}`] === 'no_disponible'; }))) {
      conflicts.push({
        id: `unavail-${ses.id}`,
        type: 'professor_unavailable',
        severity: 'error',
        semesterId: ses.semesterId,
        day: ses.day,
        slotId: ses.slotId,
        sessionIds: [ses.id],
        courseId: ses.courseId,
        subjectId: ses.subjectId,
        professorId: ses.professorId,
        title: `Docente no disponible (${prof.name})`,
        detail: `${sub?.name ?? 'Asignatura'} en ${course?.fullTitle ?? ''} está asignada el ${DAY_LABELS[ses.day]} de ${ses.slotId}, franja marcada como no disponible.`,
      });
    }

    // 6. Room type mismatch
    if (sub && room && sub.requiredRoomType !== 'ordinaria' && room.type !== sub.requiredRoomType) {
      conflicts.push({
        id: `roomtype-${ses.id}`,
        type: 'room_type_mismatch',
        severity: 'error',
        semesterId: ses.semesterId,
        day: ses.day,
        slotId: ses.slotId,
        sessionIds: [ses.id],
        courseId: ses.courseId,
        subjectId: ses.subjectId,
        roomId: ses.roomId,
        title: `Tipo de aula incompatible (${room.name})`,
        detail: `${sub.name} requiere ${ROOM_TYPE_LABELS[sub.requiredRoomType]}, pero tiene asignada ${room.name} (${ROOM_TYPE_LABELS[room.type]}).`,
      });
    }

    // 7. Room capacity vs enrolled cohort size (50% for desdoblado, 55% for mention/elective)
    const attendance = resolveAttendance(course, ses.kind, sub);
    const reqCap = attendance.count ?? 0;
    if (room && reqCap > 0 && room.capacity < reqCap) {
      conflicts.push({
        id: `roomcap-${ses.id}`,
        type: 'room_capacity_exceeded',
        severity: 'warning',
        semesterId: ses.semesterId,
        day: ses.day,
        slotId: ses.slotId,
        sessionIds: [ses.id],
        courseId: ses.courseId,
        subjectId: ses.subjectId,
        roomId: ses.roomId,
        title: `Aforo superado en ${room.name}`,
        detail: `${sub?.name ?? 'Asignatura'} (${course?.fullTitle ?? ''}) requiere ${reqCap} plazas (${attendance.status === 'verified' ? 'registro declarado verificado' : 'estimación'})${ses.kind === 'desdoblado' ? ' (grupo desdoblado)' : ''}, pero ${room.name} tiene capacidad para ${room.capacity}.`,
      });
    }

    if (ses.sharedOfferKey) {
      const kShared = JSON.stringify([ses.semesterId,ses.day,slotMap.get(ses.slotId)?.startHour,slotMap.get(ses.slotId)?.endHour,ses.kind,ses.sharedOfferKey]);
      const shList = bySharedOfferSlot.get(kShared) ?? [];
      shList.push(ses);
      bySharedOfferSlot.set(kShared, shList);
    }

    const expectedProfessor=sub?.professorByKind?.[ses.kind]??sub?.professorId;
    // 8. Broken professor reference, missing professor on a subject with a real titular, or mismatch against titular
    if (ses.professorId && !prof) {
      conflicts.push({
        id: `prof-unassigned-${ses.id}`,
        type: 'professor_unassigned',
        severity: 'warning',
        semesterId: ses.semesterId,
        day: ses.day,
        slotId: ses.slotId,
        sessionIds: [ses.id],
        courseId: ses.courseId,
        subjectId: ses.subjectId,
        title: 'Docente no encontrado en catálogo',
        detail: `${sub?.name ?? 'Asignatura'} (${course?.fullTitle ?? ''}) el ${DAY_LABELS[ses.day]} ${ses.slotId} referencia a un docente que ya no existe en el catálogo.`,
      });
    } else if (!ses.professorId && sub && Boolean(expectedProfessor)) {
      const titular = profMap.get(expectedProfessor!);
      conflicts.push({
        id: `prof-unassigned-${ses.id}`,
        type: 'professor_unassigned',
        severity: 'warning',
        semesterId: ses.semesterId,
        day: ses.day,
        slotId: ses.slotId,
        sessionIds: [ses.id],
        courseId: ses.courseId,
        subjectId: ses.subjectId,
        title: 'Bloque sin docente asignado',
        detail: `${sub.name} (${course?.fullTitle ?? ''}) el ${DAY_LABELS[ses.day]} ${ses.slotId} no tiene docente asignado, aunque la asignatura tiene titular (${titular?.name ?? expectedProfessor}).`,
      });
    } else if (prof && sub && expectedProfessor && ses.professorId !== expectedProfessor) {
      const titular = profMap.get(expectedProfessor!);
      conflicts.push({
        id: `prof-sub-mismatch-${ses.id}`,
        type: 'professor_subject_mismatch',
        severity: 'warning',
        semesterId: ses.semesterId,
        day: ses.day,
        slotId: ses.slotId,
        sessionIds: [ses.id],
        courseId: ses.courseId,
        subjectId: ses.subjectId,
        professorId: ses.professorId,
        title: 'Docente distinto al titular de la asignatura',
        detail: `${sub.name} (${course?.fullTitle ?? ''}) el ${DAY_LABELS[ses.day]} ${ses.slotId} tiene asignado a ${prof.name}, pero el titular configurado en la asignatura es ${titular?.name ?? expectedProfessor}.`,
      });
    }
  }

  // Emit shared offer professor mismatch (same physical shared class with different professors)
  for (const [, rawList] of bySharedOfferSlot.entries()) {
    const list = findOverlappingSessions(rawList, courseMap);
    if (list.length <= 1) continue;
    for (let week=1;week<=15;week++) {
      const active=list.filter(s=>{const [a,b]=getSessionWeekRange(courseMap.get(s.courseId),s);return week>=a&&week<=b;});
      if (active.length<2) continue;
      const rooms=new Set(active.map(s=>s.roomId));
      const first=active[0];
      if (rooms.size>1) { conflicts.push({id:`shared-room-${first.id}-${week}`,type:'shared_room_mismatch',severity:'error',semesterId:first.semesterId,sessionIds:active.map(s=>s.id),title:'Aula desincronizada en clase compartida',detail:`Semana ${week}: aulas distintas.`}); break; }
      const room=roomMap.get(first.roomId);
      const attendance=resolvePhysicalAttendance(state,first.semesterId,first.sharedOfferKey,first.kind,week,active.map(s=>({course:courseMap.get(s.courseId),subject:subjectMap.get(s.subjectId)})));
      const capacity=attendance.count;
      if(room && capacity>room.capacity) {conflicts.push({id:`shared-cap-${first.id}-${week}`,type:'room_capacity_exceeded',severity:'warning',semesterId:first.semesterId,sessionIds:active.map(s=>s.id),roomId:room.id,title:'Aforo conjunto superado',detail:`Semana ${week}: ${capacity} plazas para ${room.capacity}. ${attendance.recordId?"Recuento conjunto declarado: "+attendance.recordId:attendance.estimated?"Incluye estimaciones; verificar alumnado no duplicado.":"Suma de componentes conocidos."}`}); break;}
    }
    for(let w=1;w<=15;w++) {
      const active=list.filter(s=>{const [a,b]=getSessionWeekRange(courseMap.get(s.courseId),s);return w>=a&&w<=b;});
      const distinctProfs=new Set(active.map(s=>s.professorId).filter(Boolean));
      if(distinctProfs.size>1) {
        const first=active[0];
        conflicts.push({id:`shared-prof-mismatch-${first.id}-${w}`,type:'shared_professor_mismatch',severity:'error',semesterId:first.semesterId,day:first.day,slotId:first.slotId,sessionIds:active.map(s=>s.id),title:'Docente desincronizado en clase compartida',detail:`Semana ${w}: docentes distintos asignados (${Array.from(distinctProfs).map(id=>profMap.get(id)?.name??id).join(' / ')}).`});
        break;
      }
    }
  }

  // Emit room overlaps (ignore sharedOfferKey AND disjoint week periods)
  for (const [, rawList] of byRoomSlot.entries()) {
    const list = findOverlappingSessions(rawList, courseMap, slotMap, true);
    if (list.length > 1) {
      const first = list[0];
      const room = roomMap.get(first.roomId);
      const labels = list.map((s) => {
        const sub = subjectMap.get(s.subjectId)?.name ?? 'Asignatura';
        const crs = courseMap.get(s.courseId)?.fullTitle ?? '';
        return `${sub} (${crs})`;
      });
      conflicts.push({
        id: `room-ov-${first.semesterId}-${first.day}-${first.slotId}-${first.roomId}`,
        type: 'room_overlap',
        severity: 'error',
        semesterId: first.semesterId,
        day: first.day,
        slotId: first.slotId,
        sessionIds: list.map((s) => s.id),
        roomId: first.roomId,
        title: `Solapamiento de aula: ${room?.name ?? first.roomId}`,
        detail: `${DAY_LABELS[first.day]} ${first.slotId} — Coinciden: ${labels.join(' y ')}.`,
      });
    }
  }

  // Emit professor overlaps (ignore sharedOfferKey AND disjoint week periods)
  for (const [, rawList] of byProfSlot.entries()) {
    const list = findOverlappingSessions(rawList, courseMap, slotMap, true);
    if (list.length > 1) {
      const first = list[0];
      const prof = profMap.get(first.professorId);
      const labels = list.map((s) => {
        const sub = subjectMap.get(s.subjectId)?.name ?? 'Asignatura';
        const crs = courseMap.get(s.courseId)?.fullTitle ?? '';
        return `${sub} (${crs})`;
      });
      conflicts.push({
        id: `prof-ov-${first.semesterId}-${first.day}-${first.slotId}-${first.professorId}`,
        type: 'professor_overlap',
        severity: 'error',
        semesterId: first.semesterId,
        day: first.day,
        slotId: first.slotId,
        sessionIds: list.map((s) => s.id),
        professorId: first.professorId,
        title: `Solapamiento docente: ${prof?.name ?? first.professorId}`,
        detail: `${DAY_LABELS[first.day]} ${first.slotId} — Imparte a la vez: ${labels.join(' y ')}.`,
      });
    }
  }

  // Emit group overlaps (allow stacked parallel electives/mentions AND disjoint week periods)
  for (const [, rawList] of byCourseColumnSlot.entries()) {
    const list = findOverlappingSessions(rawList, courseMap, slotMap, false, (a,b)=> Boolean(a.subjectId !== b.subjectId && (subjectMap.get(a.subjectId)?.isElective || subjectMap.get(a.subjectId)?.isMention) && (subjectMap.get(b.subjectId)?.isElective || subjectMap.get(b.subjectId)?.isMention)));
    if (list.length > 1) {
      const allParallelChoices = list.every((s) => {
        const sub = subjectMap.get(s.subjectId);
        return Boolean(sub?.isElective || sub?.isMention);
      });
      if (allParallelChoices && new Set(list.map(s=>s.subjectId)).size===list.length) continue;

      const first = list[0];
      const crs = courseMap.get(first.courseId);
      const labels = list.map((s) => subjectMap.get(s.subjectId)?.name ?? 'Asignatura');
      conflicts.push({
        id: `group-ov-${first.semesterId}-${first.courseId}-${first.day}-${first.slotId}`,
        type: 'group_overlap',
        severity: 'error',
        semesterId: first.semesterId,
        day: first.day,
        slotId: first.slotId,
        sessionIds: list.map((s) => s.id),
        courseId: first.courseId,
        title: `Solapamiento en curso: ${crs?.fullTitle ?? first.courseId}`,
        detail: `${DAY_LABELS[first.day]} ${first.slotId} — Múltiples sesiones en la misma celda: ${labels.join(' y ')}.`,
      });
    }
  }

  // Emit professor maxWeeklyHours overload and extreme daily load (>6h/day or 8-10 + 19-21)
  for (const [, acc] of byProfSemester.entries()) {
    const prof = profMap.get(acc.profId);
    if (!prof || prof.maxWeeklyHours <= 0) continue;
    const peakHours = computeProfessorPeakWeeklyHours(acc.sessions, courseMap, slotDurationMap);
    if (peakHours > prof.maxWeeklyHours) {
      conflicts.push({
        id: `prof-overload-${acc.sem}-${acc.profId}`,
        type: 'professor_overload',
        severity: 'warning',
        semesterId: acc.sem,
        sessionIds: acc.sessions.map((s) => s.id),
        professorId: acc.profId,
        title: `Carga docente superada: ${prof.name}`,
        detail: `Alcanza ${peakHours} h/semana en ${acc.sem} frente a un máximo de ${prof.maxWeeklyHours} h/semana.`,
      });
    }

    // Extreme daily workload check (respecting disjoint week periods)
    const dedupProf = deduplicateSharedSessionsForPeriodCheck(acc.sessions, courseMap);
    const byDay = new Map<DayId, ScheduledSession[]>();
    for (const s of dedupProf) {
      const list = byDay.get(s.day) ?? [];
      list.push(s);
      byDay.set(s.day, list);
    }
    for (const [day, daySessions] of byDay.entries()) {
      let maxDayHours = 0;
      let hasEarlyLate = false;
      for (let w = 1; w <= 15; w++) {
        let wh = 0;
        const seen = new Set<string>();
        const activeSlots = new Set<string>();
        for (const s of daySessions) {
          const [sw, ew] = getSessionWeekRange(courseMap.get(s.courseId), s);
          if (w >= sw && w <= ew) {
            const key = s.sharedOfferKey ? JSON.stringify([s.day,s.slotId,s.roomId,s.kind,s.sharedOfferKey]) : s.id;
            if (seen.has(key)) continue;
            seen.add(key);
            wh += slotDurationMap.get(s.slotId) ?? 2;
            activeSlots.add(s.slotId);
          }
        }
        if (wh > maxDayHours) maxDayHours = wh;
        if (activeSlots.has('8-10') && activeSlots.has('19-21')) hasEarlyLate = true;
      }
      if (maxDayHours > 6 || hasEarlyLate) {
        conflicts.push({
          id: `prof-extreme-day-${acc.sem}-${acc.profId}-${day}`,
          type: 'professor_extreme_day',
          severity: 'warning',
          semesterId: acc.sem,
          day,
          sessionIds: daySessions.map((s) => s.id),
          professorId: acc.profId,
          title: `Jornada docente extrema: ${prof.name}`,
          detail: `El ${DAY_LABELS[day]} acumula ${maxDayHours} h${hasEarlyLate ? ' con franjas extremas (8-10 y 19-21)' : ''} en ${acc.sem}. Conviene redistribuir alguna sesión.`,
        });
      }
    }
  }

  // Emit room instability (same subject split across multiple rooms)
  for (const [, rAcc] of bySubjectSemesterRooms.entries()) {
    if (rAcc.roomIds.size > 1) {
      const sub = subjectMap.get(rAcc.subId);
      const crs = courseMap.get(rAcc.courseId);
      const rNames = Array.from(rAcc.roomIds)
        .map((id) => roomMap.get(id)?.name ?? id)
        .join(', ');
      conflicts.push({
        id: `room-instab-${rAcc.sem}-${rAcc.subId}`,
        type: 'room_instability',
        severity: 'warning',
        semesterId: rAcc.sem,
        sessionIds: rAcc.sessionIds,
        courseId: rAcc.courseId,
        subjectId: rAcc.subId,
        title: `Estabilidad de aula: ${sub?.name ?? ''}`,
        detail: `${crs?.fullTitle ?? ''} imparte esta asignatura en aulas distintas (${rNames}). Conviene unificarla en la misma aula.`,
      });
    }
  }

  // Emit same subject same day (warning; skip when all sessions on that day are desdoblado)
  for (const [, list] of bySubjectDay.entries()) {
    if (list.length > 1) {
      const allDesdoblado = list.every((s) => s.kind === 'desdoblado');
      if (allDesdoblado) continue;
      const first = list[0];
      const sub = subjectMap.get(first.subjectId);
      const crs = courseMap.get(first.courseId);
      conflicts.push({
        id: `sameday-${first.semesterId}-${first.subjectId}-${first.day}`,
        type: 'same_subject_same_day',
        severity: 'warning',
        semesterId: first.semesterId,
        day: first.day,
        slotId: first.slotId,
        sessionIds: list.map((s) => s.id),
        courseId: first.courseId,
        subjectId: first.subjectId,
        title: `Asignatura repetida el mismo día`,
        detail: `${sub?.name ?? ''} (${crs?.fullTitle ?? ''}) tiene ${list.length} sesiones el ${DAY_LABELS[first.day]}.`,
      });
    }
  }

  // Emit unassigned sessions warnings (evaluating primary period when disjoint week periods exist)
  const relevantSubjects = semesterFilter
    ? state.subjects.filter((s) => s.semesterId === semesterFilter)
    : state.subjects;

  for (const sub of relevantSubjects) {
    const course = courseMap.get(sub.courseId);
    if (!course || !course.semesters[sub.semesterId]?.enabled) continue;
    const allSubSes = relevantSessions.filter((s) => s.subjectId === sub.id);

    // If the subject appears in multiple disjoint week periods (e.g. W1-6 + W7-10),
    // evaluate its primary (earliest startWeek) period against sessionsPerWeek
    const periods = course.semesters[sub.semesterId].weekPeriods;
    let subSes = allSubSes;
    if (periods && periods.length > 1 && allSubSes.length > 0) {
      const periodIds = Array.from(new Set(allSubSes.map((s) => s.periodId).filter(Boolean)));
      if (periodIds.length > 1) {
        const earliestPeriod = periods
          .filter((p) => periodIds.includes(p.id))
          .sort((a, b) => a.startWeek - b.startWeek)[0];
        if (earliestPeriod) {
          subSes = allSubSes.filter((s) => s.periodId === earliestPeriod.id);
        }
      }
    }

    const excessive = sub.hasDesdoble ? subSes.filter(s=>s.kind==='gran_grupo').length > (sub.granGrupoSessions??1) || subSes.filter(s=>s.kind==='desdoblado').length > (sub.desdobladoSessions??2) || subSes.some(s=>s.kind==='normal') : subSes.length > getRequiredSessionCount(sub);
    if (excessive) conflicts.push({id:`excess-${sub.id}`,type:'excess_sessions',severity:'warning',semesterId:sub.semesterId,sessionIds:subSes.map(s=>s.id),subjectId:sub.id,courseId:sub.courseId,title:'Exceso de sesiones',detail:`${sub.name}: programación superior a la prevista.`});
    if (sub.hasDesdoble) {
      const reqGran = sub.granGrupoSessions ?? 1;
      const reqDesd = sub.desdobladoSessions ?? 2;
      const actGran = subSes.filter((s) => s.kind === 'gran_grupo').length;
      const actDesd = subSes.filter((s) => s.kind === 'desdoblado').length;
      if (actGran < reqGran || actDesd < reqDesd) {
        const missingParts: string[] = [];
        if (actGran < reqGran) missingParts.push(`${reqGran - actGran} de Gran grupo`);
        if (actDesd < reqDesd) missingParts.push(`${reqDesd - actDesd} de Grupo desdoblado`);
        conflicts.push({
          id: `unassigned-${sub.id}`,
          type: 'unassigned_sessions',
          severity: 'warning',
          semesterId: sub.semesterId,
          sessionIds: [],
          courseId: sub.courseId,
          subjectId: sub.id,
          title: `Desdobles incompletos (${subSes.length}/${reqGran + reqDesd})`,
          detail: `${sub.name} (${course.fullTitle}) tiene pendiente: ${missingParts.join(' y ')}.`,
        });
      }
    } else {
      const required = getRequiredSessionCount(sub);
      if (subSes.length < required) {
        conflicts.push({
          id: `unassigned-${sub.id}`,
          type: 'unassigned_sessions',
          severity: 'warning',
          semesterId: sub.semesterId,
          sessionIds: [],
          courseId: sub.courseId,
          subjectId: sub.id,
          title: `Sesiones sin programar (${subSes.length}/${required})`,
          detail: `${sub.name} (${course.fullTitle}) tiene ${required - subSes.length} bloque(s) de 2 h pendiente(s) de ubicar.`,
        });
      }
    }
  }

  return conflicts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'error' ? -1 : 1;
    return a.title.localeCompare(b.title);
  });
}

export interface SlotSuggestion {
  day: DayId;
  slotId: string;
  roomId: string;
  parallelRoomId?: string;
  isPreferred: boolean;
}

export function getSuggestedFreeSlots(
  state: AppState,
  subject: Subject,
  excludeSessionId?: string
): SlotSuggestion[] {
  const course = state.courses.find((c) => c.id === subject.courseId);
  if (!course) return [];
  const semSettings = course.semesters[subject.semesterId];
  if (!semSettings?.enabled) return [];

  const prof = state.professors.find((p) => p.id === subject.professorId);
  const otherSessions = state.sessions.filter(
    (s) => s.semesterId === subject.semesterId && s.id !== excludeSessionId
  );

  const hasParallel = Boolean(semSettings.parallelRoomIds && semSettings.parallelRoomIds.length > 1);
  const minCap = getRequiredCapacity(course, subject.hasDesdoble ? 'desdoblado' : 'normal', subject);
  const rawCandidateRooms =
    subject.preferredRoomId
      ? state.rooms.filter((r) => r.id === subject.preferredRoomId)
      : subject.requiredRoomType === 'ordinaria'
      ? hasParallel
        ? state.rooms.filter((r) =>
            subject.preferredParallelRoomId
              ? r.id === subject.preferredParallelRoomId
              : semSettings.parallelRoomIds!.includes(r.id)
          )
        : state.rooms.filter((r) => r.id === semSettings.defaultRoomId || r.type === 'ordinaria')
      : state.rooms.filter((r) => r.type === subject.requiredRoomType);

  const capRooms = rawCandidateRooms.filter((r) => r.capacity >= minCap);
  const candidateRooms = capRooms;
  const activeCourseSlots = getCourseActiveTimeSlots(state, course, subject.semesterId);

  const suggestions: SlotSuggestion[] = [];

  for (const day of semSettings.days) {
    for (const slot of activeCourseSlots) {
      const avail = prof?.availability[`${day}__${slot.id}`] ?? 'disponible';
      if (avail === 'no_disponible') continue;

      if (
        subject.professorId &&
        otherSessions.some(
          (s) => s.day === day && state.config.timeSlots.some(t=>t.id===s.slotId && t.startHour<slot.endHour && slot.startHour<t.endHour) && s.professorId === subject.professorId
        )
      ) {
        continue;
      }

      for (const room of candidateRooms) {
        if (otherSessions.some((s) => s.day === day && state.config.timeSlots.some(t=>t.id===s.slotId && t.startHour<slot.endHour && slot.startHour<t.endHour) && s.roomId === room.id)) {
          continue;
        }

        if (hasParallel) {
          if (
            otherSessions.some(
              (s) =>
                s.courseId === course.id &&
                s.day === day &&
                s.slotId === slot.id &&
                (s.parallelRoomId === room.id || s.roomId === room.id)
            )
          ) {
            continue;
          }
        } else if (!subject.isElective && !subject.isMention) {
          if (otherSessions.some((s) => s.courseId === course.id && s.day === day && state.config.timeSlots.some(t=>t.id===s.slotId && t.startHour<slot.endHour && slot.startHour<t.endHour))) {
            continue;
          }
        }

        suggestions.push({
          day,
          slotId: slot.id,
          roomId: room.id,
          parallelRoomId: hasParallel ? room.id : undefined,
          isPreferred: avail === 'preferente' || room.id === semSettings.defaultRoomId,
        });
        break;
      }
    }
  }

  return suggestions.sort((a, b) => Number(b.isPreferred) - Number(a.isPreferred)).slice(0, 8);
}
