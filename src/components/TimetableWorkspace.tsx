import { sessionChangeNotes } from '../engine/subjectDateChanges';
import { sessionInvolves, teacherLabel } from '../engine/teachingTeam';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  GitCompareArrows,
  GripVertical,
  Link2,
  Lock,
  Plus,
  Redo2,
  Search,
  Undo2,
  User,
} from 'lucide-react';
import {
  AppState,
  ConflictItem,
  DAY_LABELS,
  DayId,
  ROOM_TYPE_LABELS,
  ScheduledSession,
  SemesterId,
  SUBJECT_COLORS,
  WeekPeriod,
} from '../types/schedule';
import {
  computeScheduleMetrics,
  deduplicateSharedSessions,
  getCourseActiveTimeSlots,
  getProfessorSemesterHoursMap,
  getRequiredSessionCount,
  getRoomSemesterHoursMap,
  getSessionWeekRange,
  weekRangesOverlap,
} from '../engine/conflictDetector';
import { SessionEditorDrawer } from './SessionEditorDrawer';
import { useNarrow } from './useNarrow';
import { todayUtc } from '../engine/teachingDates';

export type TimetableViewMode = 'course' | 'room' | 'professor';

export interface ExternalNavTarget {
  mode: TimetableViewMode;
  roomId?: string;
  professorId?: string;
  highlightSubjectId?: string;
  nonce: number;
}

interface TimetableWorkspaceProps {
  state: AppState;
  semesterId: SemesterId;
  degreeId: string;
  courseId: string;
  conflicts: ConflictItem[];
  canUndo: boolean;
  canRedo: boolean;
  scenariosCount: number;
  externalNavTarget?: ExternalNavTarget | null;
  onChangeSemester: (id: SemesterId) => void;
  onChangeDegree: (id: string) => void;
  onChangeCourse: (id: string) => void;
  onSaveSession: (
    session: ScheduledSession,
    propagateShared?: boolean,
    syncSubjectProf?: boolean
  ) => void;
  onDeleteSession: (sessionId: string, deleteShared?: boolean) => void;
  onToggleLock: (sessionId: string) => void;
  onMoveOrSwapSession: (
    sourceSessionId: string,
    targetDay: DayId,
    targetSlotId: string,
    targetParallelRoomId?: string,
    targetPeriodId?: string,
    mode?: 'swap' | 'stack',
    propagateShared?: boolean
  ) => void;
  onUndo: () => void;
  onRedo: () => void;
  onUpdateCourseFootnote: (courseId: string, semesterId: SemesterId, footnote: string) => void;
  onOpenConflicts: () => void;
  onOpenAutoGenerate: () => void;
  onOpenQuickSearch: () => void;
  onOpenScenarios: () => void;
}

interface EditorTarget {
  courseId: string;
  day: DayId;
  slotId: string;
  parallelRoomId?: string;
  periodId?: string;
  existingSession?: ScheduledSession;
}

interface PendingDropChoice {
  sourceSessionId: string;
  sourceName: string;
  targetDay: DayId;
  targetSlotId: string;
  targetParallelRoomId?: string;
  targetPeriodId?: string;
}

export const TimetableWorkspace: React.FC<TimetableWorkspaceProps> = ({
  state,
  semesterId,
  degreeId,
  courseId,
  conflicts,
  canUndo,
  canRedo,
  scenariosCount,
  externalNavTarget,
  onChangeSemester,
  onChangeDegree,
  onChangeCourse,
  onSaveSession,
  onDeleteSession,
  onToggleLock,
  onMoveOrSwapSession,
  onUndo,
  onRedo,
  onUpdateCourseFootnote,
  onOpenConflicts,
  onOpenAutoGenerate,
  onOpenQuickSearch,
  onOpenScenarios,
}) => {
  const [viewMode, setViewMode] = useState<TimetableViewMode>('course');
  const narrow = useNarrow();
  const [chosenDay, setChosenDay] = useState<DayId>(() => (['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'] as const)[todayUtc().getUTCDay() - 1] ?? 'LUNES');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    state.rooms.find((r) => r.type === 'informatica')?.id ?? state.rooms[0]?.id ?? ''
  );
  const [selectedProfessorId, setSelectedProfessorId] = useState<string>(
    state.professors[0]?.id ?? ''
  );
  const [highlightSubjectId, setHighlightSubjectId] = useState<string | null>(null);
  const [editorTarget, setEditorTarget] = useState<EditorTarget | null>(null);
  const [editingFootnote, setEditingFootnote] = useState(false);
  const [footnoteDraft, setFootnoteDraft] = useState('');
  const [draggingSessionId, setDraggingSessionId] = useState<string | null>(null);
  const [dragOverCellKey, setDragOverCellKey] = useState<string | null>(null);
  const [pendingDropChoice, setPendingDropChoice] = useState<PendingDropChoice | null>(null);

  useEffect(() => {
    if (!externalNavTarget) return;
    setViewMode(externalNavTarget.mode);
    if (externalNavTarget.roomId) setSelectedRoomId(externalNavTarget.roomId);
    if (externalNavTarget.professorId) setSelectedProfessorId(externalNavTarget.professorId);
    if (externalNavTarget.highlightSubjectId) {
      setHighlightSubjectId(externalNavTarget.highlightSubjectId);
      const timer = window.setTimeout(() => setHighlightSubjectId(null), 4500);
      return () => window.clearTimeout(timer);
    }
  }, [externalNavTarget]);

  const semester = state.config.semesters[semesterId];
  const degreeCourses = useMemo(
    () =>
      state.courses
        .filter((c) => c.degreeId === degreeId)
        .sort(
          (a, b) =>
            a.yearNumber - b.yearNumber || (a.groupCode ?? '').localeCompare(b.groupCode ?? '')
        ),
    [state.courses, degreeId]
  );

  const hasMultipleGroups = useMemo(
    () => degreeCourses.some((c) => Boolean(c.groupCode)),
    [degreeCourses]
  );

  const availableYears = useMemo(
    () => Array.from(new Set(degreeCourses.map((c) => c.yearNumber))).sort((a, b) => a - b),
    [degreeCourses]
  );

  const activeCourse =
    degreeCourses.find((c) => c.id === courseId) ?? degreeCourses[0] ?? state.courses[0];
  const courseSem = activeCourse?.semesters[semesterId];

  const activeYearCourses = useMemo(
    () =>
      activeCourse
        ? degreeCourses.filter((c) => c.yearNumber === activeCourse.yearNumber)
        : [],
    [degreeCourses, activeCourse]
  );

  const activeCourseSlots = useMemo(
    () => getCourseActiveTimeSlots(state, activeCourse, semesterId),
    [state, activeCourse, semesterId]
  );

  // Live weekly hours per room & per professor for quick scanning in dropdowns
  const roomHoursMap = useMemo(
    () => getRoomSemesterHoursMap(state, semesterId),
    [state, semesterId]
  );

  const profHoursMap = useMemo(
    () => getProfessorSemesterHoursMap(state, semesterId),
    [state, semesterId]
  );

  const subjectMap = useMemo(
    () => new Map(state.subjects.map((s) => [s.id, s])),
    [state.subjects]
  );
  const roomMap = useMemo(() => new Map(state.rooms.map((r) => [r.id, r])), [state.rooms]);
  const profMap = useMemo(
    () => new Map(state.professors.map((p) => [p.id, p])),
    [state.professors]
  );
  const courseMap = useMemo(
    () => new Map(state.courses.map((c) => [c.id, c])),
    [state.courses]
  );

  const sessionConflictMap = useMemo(() => {
    const map = new Map<string, ConflictItem[]>();
    for (const c of conflicts) {
      if (c.semesterId !== semesterId) continue;
      for (const sid of c.sessionIds) {
        const list = map.get(sid) ?? [];
        list.push(c);
        map.set(sid, list);
      }
    }
    return map;
  }, [conflicts, semesterId]);

  const semesterErrors = useMemo(
    () => conflicts.filter((c) => c.semesterId === semesterId && c.severity === 'error'),
    [conflicts, semesterId]
  );

  const courseMetrics = useMemo(
    () =>
      computeScheduleMetrics(
        state,
        semesterId,
        viewMode === 'course' && activeCourse ? activeCourse.id : undefined
      ),
    [state, semesterId, viewMode, activeCourse]
  );

  const courseSessions = useMemo(
    () =>
      activeCourse
        ? state.sessions.filter(
            (s) => s.courseId === activeCourse.id && s.semesterId === semesterId
          )
        : [],
    [state.sessions, activeCourse, semesterId]
  );

  const pendingSubjects = useMemo(() => {
    if (!activeCourse || !courseSem?.enabled) return [];
    const periods = courseSem.weekPeriods;
    return state.subjects
      .filter((s) => s.courseId === activeCourse.id && s.semesterId === semesterId)
      .map((sub) => {
        const required = getRequiredSessionCount(sub);
        const allPlaced = courseSessions.filter((ses) => ses.subjectId === sub.id);
        let placed = allPlaced.length;
        if (periods && periods.length > 1 && allPlaced.length > 0) {
          const pIds = Array.from(new Set(allPlaced.map((s) => s.periodId).filter(Boolean)));
          if (pIds.length > 1) {
            const firstP = periods
              .filter((p) => pIds.includes(p.id))
              .sort((a, b) => a.startWeek - b.startWeek)[0];
            if (firstP) {
              placed = allPlaced.filter((s) => s.periodId === firstP.id).length;
            }
          }
        }
        return { subject: sub, required, placed, missing: Math.max(0, required - placed) };
      })
      .filter((item) => item.missing > 0);
  }, [state.subjects, activeCourse, courseSem, semesterId, courseSessions]);

  const courseRoomHeading = useMemo(() => {
    if (!courseSem) return '';
    if (courseSem.headerRoomLabel) return courseSem.headerRoomLabel;
    const defRoom = roomMap.get(courseSem.defaultRoomId);
    if (!defRoom) return 'Aula por asignar';
    return `${defRoom.name} (${defRoom.building})`;
  }, [courseSem, roomMap]);

  const mobileDay = state.config.activeDays.includes(chosenDay) ? chosenDay : state.config.activeDays[0];
  const shownDays = narrow ? state.config.activeDays.filter((d) => d === mobileDay) : state.config.activeDays;
  const tableWidth = (parallel = 1) => (narrow ? { minWidth: parallel > 1 ? 120 + parallel * 140 : 0 } : undefined);

  const hasParallelRooms = Boolean(
    courseSem?.parallelRoomIds && courseSem.parallelRoomIds.length > 1
  );
  const parallelRoomIds = hasParallelRooms ? courseSem!.parallelRoomIds! : [];
  const activeCourseDays = courseSem?.days?.length ? courseSem.days : state.config.activeDays;
  const weekPeriods = courseSem?.weekPeriods && courseSem.weekPeriods.length > 0
    ? courseSem.weekPeriods
    : null;

  const renderSessionText = (ses: ScheduledSession) => {
    const sub = subjectMap.get(ses.subjectId);
    const room = roomMap.get(ses.roomId);
    if (!sub) return 'Asignatura eliminada';
    const parts: string[] = [sub.name];
    if (sub.roomNote) {
      parts.push(sub.roomNote);
    } else if (
      sub.requiredRoomType === 'informatica' ||
      (room && room.type === 'informatica')
    ) {
      parts.push('(aula informática)');
    }
    if (ses.kind === 'gran_grupo') parts.push('(Gran grupo)');
    if (ses.kind === 'desdoblado') parts.push('(Grupo desdoblado)');
    return parts.join(' ');
  };

  const draggedSession = useMemo(
    () => (draggingSessionId ? state.sessions.find((s) => s.id === draggingSessionId) ?? null : null),
    [draggingSessionId, state.sessions]
  );

  const courseMapById = useMemo(
    () => new Map(state.courses.map((c) => [c.id, c])),
    [state.courses]
  );

  const semesterSessions = useMemo(
    () => state.sessions.filter((s) => s.semesterId === semesterId),
    [state.sessions, semesterId]
  );

  const evaluateDropCell = (
    day: DayId,
    slotId: string,
    pRoomId: string | undefined,
    periodId: string | undefined,
    cellSessions: ScheduledSession[]
  ): { status: 'self' | 'free' | 'swap_ok' | 'conflict'; reason?: string } | null => {
    if (!draggedSession || !activeCourse) return null;
    if (
      draggedSession.day === day &&
      draggedSession.slotId === slotId &&
      (draggedSession.periodId ?? undefined) === (periodId ?? draggedSession.periodId ?? undefined) &&
      (!hasParallelRooms || (draggedSession.parallelRoomId || draggedSession.roomId) === pRoomId)
    ) {
      return { status: 'self' };
    }

    const draggedSiblings = draggedSession.sharedOfferKey
      ? semesterSessions.filter(
          (s) =>
            s.id !== draggedSession.id &&
            s.sharedOfferKey === draggedSession.sharedOfferKey &&
            s.day === draggedSession.day &&
            s.slotId === draggedSession.slotId
        )
      : [];

    const movingIds = new Set<string>([
      draggedSession.id,
      ...draggedSiblings.map((s) => s.id),
    ]);

    // Determine if dropping onto occupied cell will swap a single occupant
    const occupants = cellSessions.filter((s) => !movingIds.has(s.id));
    const swapTarget = occupants.length === 1 ? occupants[0] : undefined;
    const swapTargetSiblings =
      swapTarget?.sharedOfferKey
        ? semesterSessions.filter(
            (s) =>
              s.id !== swapTarget.id &&
              s.sharedOfferKey === swapTarget.sharedOfferKey &&
              s.day === swapTarget.day &&
              s.slotId === swapTarget.slotId
          )
        : [];
    if (swapTarget) {
      movingIds.add(swapTarget.id);
      swapTargetSiblings.forEach((s) => movingIds.add(s.id));
    }

    const targetRoomId = pRoomId ?? draggedSession.roomId;
    const draggedRange = getSessionWeekRange(activeCourse, {
      ...draggedSession,
      periodId: periodId ?? draggedSession.periodId,
    },state.config.semesters[semesterId].weeksLabel);

    // Check professor unavailability at target slot
    if (draggedSession.professorId) {
      const prof = profMap.get(draggedSession.professorId);
      if (prof?.availability[`${day}__${slotId}`] === 'no_disponible') {
        return { status: 'conflict', reason: `Docente ${prof.name} no disponible` };
      }
    }

    // Check against all non-moving sessions at target (day, slotId)
    for (const other of semesterSessions) {
      if (movingIds.has(other.id)) continue;
      if (other.day !== day || other.slotId !== slotId) continue;
      const otherRange = getSessionWeekRange(courseMapById.get(other.courseId), other,state.config.semesters[other.semesterId].weeksLabel);
      if (!weekRangesOverlap(draggedRange, otherRange)) continue;

      if (other.roomId === targetRoomId) {
        const isSameShared =
          draggedSession.sharedOfferKey && other.sharedOfferKey === draggedSession.sharedOfferKey;
        if (!isSameShared) {
          const rm = roomMap.get(targetRoomId);
          return { status: 'conflict', reason: `Aula ${rm?.shortName ?? ''} ocupada` };
        }
      }
      if (draggedSession.professorId && other.professorId === draggedSession.professorId) {
        const isSameShared =
          draggedSession.sharedOfferKey && other.sharedOfferKey === draggedSession.sharedOfferKey;
        if (!isSameShared) {
          return { status: 'conflict', reason: 'Docente ocupado en esta franja' };
        }
      }
      // Check sibling courses don't already have another non-elective class here
      for (const sib of draggedSiblings) {
        if (other.courseId === sib.courseId) {
          const sibSub = subjectMap.get(sib.subjectId);
          const otherSub = subjectMap.get(other.subjectId);
          if (!(sibSub?.isElective || sibSub?.isMention) || !(otherSub?.isElective || otherSub?.isMention)) {
            const sibCourse = courseMapById.get(sib.courseId);
            return {
              status: 'conflict',
              reason: `Grupo compartido ${sibCourse?.label ?? ''} ocupado`,
            };
          }
        }
      }
    }

    // If cell is empty -> clean free slot!
    if (occupants.length === 0) {
      return { status: 'free' };
    }

    // If multiple occupants, check if stackable (electives/mentions)
    if (occupants.length > 1) {
      const draggedSub = subjectMap.get(draggedSession.subjectId);
      const canStack =
        !hasParallelRooms &&
        Boolean(draggedSub?.isElective || draggedSub?.isMention) &&
        occupants.every((o) => {
          const os = subjectMap.get(o.subjectId);
          return Boolean(os?.isElective || os?.isMention);
        });
      return canStack
        ? { status: 'swap_ok', reason: 'Apilable en paralelo' }
        : { status: 'conflict', reason: 'Celda con múltiples bloques' };
    }

    // Single occupant: check if swapping swapTarget back to draggedSession's original slot is conflict-free
    if (swapTarget) {
      const origDay = draggedSession.day;
      const origSlot = draggedSession.slotId;
      const swapRange = getSessionWeekRange(activeCourse, {
        ...swapTarget,
        periodId: draggedSession.periodId,
      },state.config.semesters[semesterId].weeksLabel);
      if (swapTarget.professorId) {
        const sProf = profMap.get(swapTarget.professorId);
        if (sProf?.availability[`${origDay}__${origSlot}`] === 'no_disponible') {
          return { status: 'conflict', reason: `Intercambio: ${sProf.name} no disponible` };
        }
      }
      for (const other of semesterSessions) {
        if (movingIds.has(other.id)) continue;
        if (other.day !== origDay || other.slotId !== origSlot) continue;
        const otherRange = getSessionWeekRange(courseMapById.get(other.courseId), other,state.config.semesters[other.semesterId].weeksLabel);
        if (!weekRangesOverlap(swapRange, otherRange)) continue;
        if (other.roomId === swapTarget.roomId) {
          return { status: 'conflict', reason: 'Intercambio: aula ocupada en origen' };
        }
        if (swapTarget.professorId && other.professorId === swapTarget.professorId) {
          return { status: 'conflict', reason: 'Intercambio: docente ocupado en origen' };
        }
      }
      return { status: 'swap_ok' };
    }

    return { status: 'free' };
  };

  const handleDropOnCell = (
    day: DayId,
    slotId: string,
    pRoomId?: string,
    periodId?: string
  ) => {
    if (!draggingSessionId) return;
    const dragged = state.sessions.find((s) => s.id === draggingSessionId);
    setDraggingSessionId(null);
    setDragOverCellKey(null);
    if (!dragged) return;

    const draggedSub = subjectMap.get(dragged.subjectId);
    const occupants = courseSessions.filter((s) => {
      if (s.id === dragged.id) return false;
      if (s.day !== day || s.slotId !== slotId) return false;
      if ((s.periodId ?? undefined) !== (periodId ?? dragged.periodId ?? undefined)) return false;
      if (!hasParallelRooms) return true;
      return (s.parallelRoomId || s.roomId) === pRoomId;
    });

    const canStack =
      !hasParallelRooms &&
      occupants.length > 0 &&
      Boolean(draggedSub?.isElective || draggedSub?.isMention) &&
      occupants.every((o) => {
        const os = subjectMap.get(o.subjectId);
        return Boolean(os?.isElective || os?.isMention);
      });

    if (canStack) {
      setPendingDropChoice({
        sourceSessionId: dragged.id,
        sourceName: draggedSub?.name ?? 'Asignatura',
        targetDay: day,
        targetSlotId: slotId,
        targetParallelRoomId: pRoomId,
        targetPeriodId: periodId,
      });
      return;
    }

    onMoveOrSwapSession(dragged.id, day, slotId, pRoomId, periodId, 'swap', true);
  };

  const renderGridTable = (opts: {
    tableKey: string;
    days: DayId[];
    slotIds: string[];
    weeksLabel: string;
    weeksSubLabel?: string;
    periodId?: string;
    isPrimaryPeriod?: boolean;
    subHeaderTitle?: string;
    subHeaderRoom?: string;
    subFootnote?: string;
  }) => {
    const slots = state.config.timeSlots.filter((t) => opts.slotIds.includes(t.id));
    const resolvedSlots = slots.length > 0 ? slots : activeCourseSlots;
    const weeksText = opts.weeksLabel.replace(/^SEMANA\s+/i, '');
    const showParallel = hasParallelRooms && !opts.periodId;
    const colsPerDay = showParallel ? parallelRoomIds : [undefined];
    const days = narrow ? opts.days.filter((d) => d === mobileDay) : opts.days;

    return (
      <div
        key={opts.tableKey}
        className={opts.periodId ? 'border-t first:border-t-0 border-slate-200' : ''}
      >
        {opts.subHeaderTitle && (
          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#005A8C] uppercase tracking-tight">
              {opts.subHeaderTitle}
            </div>
            {opts.subHeaderRoom && (
              <div className="text-xs font-semibold text-slate-700">{opts.subHeaderRoom}</div>
            )}
          </div>
        )}

        {days.length === 0 && <p className="px-5 py-4 text-sm text-slate-700">No hay clase el {DAY_LABELS[mobileDay].toLowerCase()} en este periodo.</p>}
        <div className={days.length === 0 ? 'hidden' : 'overflow-x-auto'}>
          <table className={`w-full border-collapse table-fixed ${narrow ? '' : 'min-w-[780px]'}`} style={tableWidth(showParallel ? parallelRoomIds.length : 1)}>
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200">
                <th
                  rowSpan={showParallel ? 2 : 1}
                  className={`${narrow ? 'w-16 px-1' : 'w-24 px-2'} py-2.5 text-[11px] font-mono font-semibold text-slate-600 text-center border-r border-slate-200`}
                >
                  {opts.weeksLabel}
                </th>
                <th
                  rowSpan={showParallel ? 2 : 1}
                  className={`${narrow ? 'w-14 px-1' : 'w-20 px-2'} py-2.5 text-[11px] font-mono font-semibold text-slate-600 text-center border-r border-slate-200`}
                >
                  HORA
                </th>
                {days.map((day) => (
                  <th
                    key={day}
                    colSpan={showParallel ? parallelRoomIds.length : 1}
                    className="px-3 py-2.5 text-xs font-bold tracking-wide text-slate-800 text-center border-r last:border-r-0 border-slate-200"
                  >
                    {DAY_LABELS[day]}
                  </th>
                ))}
              </tr>
              {showParallel && (
                <tr className="bg-slate-50/60 border-b border-slate-200">
                  {days.map((day) =>
                    parallelRoomIds.map((rid) => {
                      const rm = roomMap.get(rid);
                      return (
                        <th
                          key={`${day}-${rid}`}
                          className="px-2 py-1.5 text-[11px] font-semibold text-slate-600 text-center border-r last:border-r-0 border-slate-200"
                        >
                          {rm?.shortName ?? rid}
                        </th>
                      );
                    })
                  )}
                </tr>
              )}
            </thead>
            <tbody>
              {resolvedSlots.map((slot, rowIdx) => {
                const prevSlot = rowIdx > 0 ? resolvedSlots[rowIdx - 1] : undefined;
                const isShiftBoundary = prevSlot && prevSlot.shift !== slot.shift;

                return (
                  <tr
                    key={`${opts.tableKey}-${slot.id}`}
                    className={`border-b last:border-b-0 border-slate-200 ${
                      isShiftBoundary ? 'border-t-2 border-t-slate-300' : ''
                    }`}
                  >
                    {rowIdx === 0 && (
                      <td
                        rowSpan={resolvedSlots.length}
                        className="px-2 py-4 text-center align-middle border-r border-slate-200 bg-slate-50/40"
                      >
                        <div className="text-xs font-semibold text-slate-700 leading-tight">
                          SEMANA
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
                          {weeksText}
                        </div>
                        {opts.weeksSubLabel && (
                          <div className="text-[10px] leading-snug text-slate-500 mt-1.5">
                            {opts.weeksSubLabel}
                          </div>
                        )}
                      </td>
                    )}
                    <td className="px-2 py-4 text-center align-middle font-mono tabular-nums text-xs font-bold text-slate-800 border-r border-slate-200 bg-slate-50/30">
                      <div>{slot.label}</div>
                      {resolvedSlots.some((s) => s.shift === 'manana') &&
                        resolvedSlots.some((s) => s.shift === 'tarde') && (
                          <div className="text-[9.5px] font-sans font-normal text-slate-500 mt-0.5">
                            {slot.shift === 'tarde' ? 'Tarde' : 'Mañana'}
                          </div>
                        )}
                    </td>

                    {days.map((day) =>
                      colsPerDay.map((pRoomId) => {
                        const cellKey = `${opts.tableKey}__${day}__${pRoomId ?? 'single'}__${slot.id}`;
                        const isDragOver = dragOverCellKey === cellKey;
                        const cellSessions = courseSessions.filter((ses) => {
                          if (ses.day !== day || ses.slotId !== slot.id) return false;
                          if (opts.periodId) {
                            if (ses.periodId) {
                              if (ses.periodId !== opts.periodId) return false;
                            } else if (!opts.isPrimaryPeriod) {
                              return false;
                            }
                          }
                          if (!showParallel) return true;
                          return (ses.parallelRoomId || ses.roomId) === pRoomId;
                        });

                        const dropEval = evaluateDropCell(
                          day,
                          slot.id,
                          pRoomId,
                          opts.periodId,
                          cellSessions
                        );

                        if (cellSessions.length === 0) {
                          const emptyTone = isDragOver
                            ? 'bg-[#005A8C]/12 ring-2 ring-inset ring-[#005A8C]'
                            : dropEval?.status === 'free'
                            ? 'bg-emerald-50/75 ring-1 ring-inset ring-emerald-400/75'
                            : dropEval?.status === 'conflict'
                            ? 'bg-red-50/65 ring-1 ring-inset ring-red-300/80'
                            : '';
                          return (
                            <td
                              key={cellKey}
                              title={dropEval?.reason}
                              onDragOver={(e) => {
                                e.preventDefault();
                                if (dragOverCellKey !== cellKey) setDragOverCellKey(cellKey);
                              }}
                              onDragLeave={() => {
                                if (dragOverCellKey === cellKey) setDragOverCellKey(null);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                handleDropOnCell(day, slot.id, pRoomId, opts.periodId);
                              }}
                              className={`p-1.5 align-middle border-r last:border-r-0 border-slate-200 h-28 transition-colors ${emptyTone}`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setEditorTarget({
                                    courseId: activeCourse.id,
                                    day,
                                    slotId: slot.id,
                                    parallelRoomId: pRoomId,
                                    periodId: opts.periodId,
                                  })
                                }
                                className="w-full h-full min-h-[96px] rounded-md border border-dashed border-transparent hover:border-slate-300 hover:bg-slate-50/80 flex flex-col items-center justify-center gap-0.5 text-slate-500 hover:text-slate-600 transition-colors group"
                                aria-label={`Asignar sesión el ${DAY_LABELS[day]} de ${slot.label}`}
                              >
                                {isDragOver ? (
                                  <span
                                    className={`text-[11px] font-semibold ${
                                      dropEval?.status === 'conflict'
                                        ? 'text-red-700'
                                        : 'text-[#005A8C]'
                                    }`}
                                  >
                                    {dropEval?.status === 'conflict'
                                      ? 'Soltar (conflicto)'
                                      : 'Soltar aquí'}
                                  </span>
                                ) : dropEval?.status === 'free' ? (
                                  <span className="text-[11px] font-semibold text-emerald-800">
                                    Libre
                                  </span>
                                ) : dropEval?.status === 'conflict' ? (
                                  <span className="text-[10.5px] font-semibold text-red-700 px-1 text-center leading-tight">
                                    Conflicto
                                  </span>
                                ) : (
                                  <Plus className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                                )}
                              </button>
                            </td>
                          );
                        }

                        const occupiedDropTone = isDragOver
                          ? 'ring-2 ring-inset ring-[#005A8C]'
                          : dropEval?.status === 'swap_ok'
                          ? 'ring-2 ring-inset ring-sky-500/80'
                          : dropEval?.status === 'conflict'
                          ? 'ring-2 ring-inset ring-red-400/85'
                          : '';

                        return (
                          <td
                            key={cellKey}
                            title={dropEval?.reason}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (dragOverCellKey !== cellKey) setDragOverCellKey(cellKey);
                            }}
                            onDragLeave={() => {
                              if (dragOverCellKey === cellKey) setDragOverCellKey(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              handleDropOnCell(day, slot.id, pRoomId, opts.periodId);
                            }}
                            className={`relative p-0 align-stretch border-r last:border-r-0 border-slate-200 h-28 ${occupiedDropTone}`}
                          >
                            {dropEval && dropEval.status !== 'self' && (
                              <div
                                className={`pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-10 px-1.5 py-0.5 rounded text-[9.5px] font-bold tracking-tight whitespace-nowrap shadow-xs ${
                                  dropEval.status === 'swap_ok'
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-red-600 text-white'
                                }`}
                              >
                                {dropEval.status === 'swap_ok'
                                  ? dropEval.reason === 'Apilable en paralelo'
                                    ? 'Apilar / Intercambiar'
                                    : 'Intercambio libre'
                                  : 'Conflicto'}
                              </div>
                            )}
                            <div className="h-full flex flex-col divide-y divide-slate-800/20">
                              {cellSessions.map((ses) => {
                                const sub = subjectMap.get(ses.subjectId);
                                const palette = sub
                                  ? SUBJECT_COLORS[sub.color]
                                  : SUBJECT_COLORS.pearl;
                                const prof = teacherLabel(ses, sub, profMap);
                                const room = roomMap.get(ses.roomId);
                                const cellConflicts = sessionConflictMap.get(ses.id) ?? [];
                                const hasError = cellConflicts.some((c) => c.severity === 'error');
                                const isNonDefaultRoom =
                                  !showParallel &&
                                  courseSem &&
                                  ses.roomId !== courseSem.defaultRoomId;
                                const isStacked = cellSessions.length > 1;
                                const isHighlighted = highlightSubjectId === ses.subjectId;
                                const roomAlreadyInNote = Boolean(
                                  room &&
                                    sub?.roomNote &&
                                    sub.roomNote
                                      .toLowerCase()
                                      .includes(room.shortName.toLowerCase())
                                );

                                return (
                                  <div
                                    key={ses.id}
                                    draggable
                                    onDragStart={() => setDraggingSessionId(ses.id)}
                                    onDragEnd={() => {
                                      setDraggingSessionId(null);
                                      setDragOverCellKey(null);
                                    }}
                                    role="group"
                                    aria-label={`${state.subjects.find((s) => s.id === ses.subjectId)?.name ?? 'Clase'}, ${day.toLowerCase()} ${slot.label}. Pulse Intro para editar.`}
                                    tabIndex={0}
                                    onClick={() =>
                                      setEditorTarget({
                                        courseId: activeCourse.id,
                                        day,
                                        slotId: slot.id,
                                        parallelRoomId: pRoomId,
                                        periodId: ses.periodId ?? opts.periodId,
                                        existingSession: ses,
                                      })
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        setEditorTarget({
                                          courseId: activeCourse.id,
                                          day,
                                          slotId: slot.id,
                                          parallelRoomId: pRoomId,
                                          periodId: ses.periodId ?? opts.periodId,
                                          existingSession: ses,
                                        });
                                      }
                                    }}
                                    style={{
                                      backgroundColor: palette.bg,
                                      color: palette.text,
                                    }}
                                    className={`relative flex-1 ${
                                      isStacked
                                        ? 'min-h-[60px] px-2 py-1.5'
                                        : 'min-h-[108px] px-2.5 py-2'
                                    } flex flex-col justify-between text-center cursor-grab active:cursor-grabbing transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#005A8C] ${
                                      hasError
                                        ? 'ring-2 ring-inset ring-red-600'
                                        : isHighlighted
                                        ? 'ring-2 ring-inset ring-[#005A8C]'
                                        : ''
                                    } ${draggingSessionId === ses.id ? 'opacity-50' : ''}`}
                                  >
                                    <div className="flex items-center justify-between gap-1 min-h-[14px]">
                                      <div className="flex items-center gap-1 min-w-0">
                                        <GripVertical className="w-3 h-3 opacity-35 shrink-0" />
                                        {sub?.code && (
                                          <span className="text-[9.5px] font-mono tabular-nums opacity-65 shrink-0">
                                            {sub.code}
                                          </span>
                                        )}
                                        {ses.sharedOfferKey && (
                                          <span
                                            title="Clase compartida sincronizada entre grupos"
                                            className="opacity-55 shrink-0"
                                          >
                                            <Link2 className="w-3 h-3" />
                                          </span>
                                        )}
                                        {hasError && (
                                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-800 bg-white/85 px-1.5 py-0.5 rounded">
                                            <AlertTriangle className="w-3 h-3" />
                                            Conflicto
                                          </span>
                                        )}
                                      </div>

                                      <button
                                        type="button"
                                        title={
                                          ses.locked
                                            ? 'Bloque fijado (clic para desbloquear)'
                                            : 'Fijar este bloque'
                                        }
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onToggleLock(ses.id);
                                        }}
                                        className={`inline-flex items-center justify-center min-w-6 min-h-6 shrink-0 rounded transition-colors ${
                                          ses.locked
                                            ? 'text-slate-900 bg-white/75'
                                            : 'text-slate-700/40 hover:text-slate-900 hover:bg-white/60'
                                        }`}
                                      >
                                        <Lock className="w-3 h-3" />
                                      </button>
                                    </div>

                                    <p
                                      className={`${
                                        isStacked ? 'text-[10.5px] my-0.5' : 'text-[11.5px] my-1'
                                      } leading-snug font-semibold uppercase tracking-[0.01em] px-0.5`}
                                    >
                                      {renderSessionText(ses)}
                                    </p>

                                    {(() => { const notes = sessionChangeNotes(state, ses); return notes.length > 0 && (
                                      <div className="text-[10px] font-bold px-0.5 line-clamp-2" title={`Cambios de fecha: ${notes.join('; ')}`}>
                                        {notes.length === 1 ? 'Cambio de fecha' : 'Cambios de fecha'}: {notes.join('; ')}
                                      </div>
                                    ); })()}

                                    {(prof || (isNonDefaultRoom && room && !roomAlreadyInNote)) && (
                                      <div className="text-[10px] opacity-80 truncate pt-0.5">
                                        {[
                                          prof,
                                          isNonDefaultRoom && room && !roomAlreadyInNote
                                            ? room.shortName
                                            : null,
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        );
                      })
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {opts.subFootnote && (
          <div className="px-5 py-2 border-t border-slate-200 bg-slate-50/70 text-center">
            <p className="text-[11px] text-slate-700">{opts.subFootnote}</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Control Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg" role="tablist">
            {(
              [
                { id: 'course', label: 'Por curso' },
                { id: 'room', label: 'Por aula' },
                { id: 'professor', label: 'Por docente' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={viewMode === tab.id}
                onClick={() => setViewMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="h-5 w-px bg-slate-200 hidden sm:block" />

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {(['S1', 'S2'] as const).map((sid) => (
              <button
                key={sid}
                type="button"
                onClick={() => onChangeSemester(sid)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  semesterId === sid
                    ? 'bg-white text-[#005A8C] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sid === 'S1' ? '1.er semestre' : '2.º semestre'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'course' && (
            <>
              <select
                aria-label="Seleccionar titulación"
                value={degreeId}
                onChange={(e) => {
                  const nextDeg = e.target.value;
                  onChangeDegree(nextDeg);
                  const firstCourse = state.courses
                    .filter((c) => c.degreeId === nextDeg)
                    .sort(
                      (a, b) =>
                        a.yearNumber - b.yearNumber ||
                        (a.groupCode ?? '').localeCompare(b.groupCode ?? '')
                    )[0];
                  if (firstCourse) onChangeCourse(firstCourse.id);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#005A8C]/20 focus:border-[#005A8C]"
              >
                {state.degrees.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.shortName}
                  </option>
                ))}
              </select>

              {hasMultipleGroups ? (
                <>
                  <div
                    className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
                    aria-label="Seleccionar curso"
                  >
                    {availableYears.map((yr) => {
                      const isActiveYear = activeCourse?.yearNumber === yr;
                      return (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => {
                            const sameGroup = degreeCourses.find(
                              (c) => c.yearNumber === yr && c.groupCode === activeCourse?.groupCode
                            );
                            const fallback = degreeCourses.find((c) => c.yearNumber === yr);
                            const target = sameGroup ?? fallback;
                            if (target) onChangeCourse(target.id);
                          }}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            isActiveYear
                              ? 'bg-white text-slate-900 shadow-xs font-semibold'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {yr}.º
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
                    aria-label="Seleccionar grupo"
                  >
                    {activeYearCourses.map((c) => {
                      const cSem = c.semesters[semesterId];
                      const slots = cSem?.slotIds ?? [];
                      const isAfternoon =
                        slots.length > 0 &&
                        slots.every(
                          (s) => s.startsWith('15') || s.startsWith('17') || s.startsWith('19')
                        );
                      const isMixed =
                        slots.some(
                          (s) => s.startsWith('8') || s.startsWith('10') || s.startsWith('12')
                        ) &&
                        slots.some(
                          (s) => s.startsWith('15') || s.startsWith('17') || s.startsWith('19')
                        );
                      const shiftHint = isMixed ? 'M/T' : isAfternoon ? 'T' : 'M';
                      return (
                        <button
                          key={c.id}
                          type="button"
                          title={`${c.fullTitle}${c.subtitle ? ` — ${c.subtitle}` : ''}`}
                          onClick={() => onChangeCourse(c.id)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            activeCourse?.id === c.id
                              ? 'bg-white text-[#005A8C] shadow-xs font-semibold'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {c.groupCode ?? c.yearNumber}
                          <span className="ml-1 text-[10px] opacity-60 font-mono">{shiftHint}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                  {degreeCourses.map((c) => {
                    const enabled = c.semesters[semesterId]?.enabled;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onChangeCourse(c.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          activeCourse?.id === c.id
                            ? 'bg-white text-slate-900 shadow-xs font-semibold'
                            : enabled
                            ? 'text-slate-600 hover:text-slate-900'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {c.yearNumber}.º
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {viewMode === 'room' && (
            <select
              aria-label="Seleccionar aula"
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#005A8C]/20 focus:border-[#005A8C] max-w-[340px]"
            >
              {state.rooms.map((r) => {
                const hrs = roomHoursMap.get(r.id) ?? 0;
                return (
                  <option key={r.id} value={r.id}>
                    {r.name} · {r.building} ({ROOM_TYPE_LABELS[r.type]} · {hrs}h)
                  </option>
                );
              })}
            </select>
          )}

          {viewMode === 'professor' && (
            <select
              aria-label="Seleccionar docente"
              value={selectedProfessorId}
              onChange={(e) => setSelectedProfessorId(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#005A8C]/20 focus:border-[#005A8C] max-w-[340px]"
            >
              {state.professors.map((p) => {
                const hrs = profHoursMap.get(p.id) ?? 0;
                return (
                  <option key={p.id} value={p.id}>
                    {p.name} ({hrs}h / {p.maxWeeklyHours}h)
                  </option>
                );
              })}
            </select>
          )}

          <div className="inline-flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={onOpenQuickSearch}
              title="Buscador rápido (Ctrl+K)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden lg:inline">Buscar</span>
              <span className="hidden xl:inline text-[10px] font-mono text-slate-500">Ctrl+K</span>
            </button>
            <button
              type="button"
              onClick={onOpenScenarios}
              title="Guardar y comparar escenarios A vs B"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <GitCompareArrows className="w-3.5 h-3.5 text-[#005A8C]" />
              <span className="hidden md:inline">Escenarios</span>
              {scenariosCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-semibold text-[#005A8C]">
                  ({scenariosCount})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Deshacer último cambio"
              className="p-1.5 text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors"
              aria-label="Deshacer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Rehacer cambio"
              className="p-1.5 text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors"
              aria-label="Rehacer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Stack vs Swap Prompt when dropping a parallel elective/mention onto another */}
      {pendingDropChoice && (
        <div className="bg-white border border-[#005A8C]/40 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-800">
            Soltaste <strong>{pendingDropChoice.sourceName}</strong> sobre una celda con otra
            optativa/mención ({DAY_LABELS[pendingDropChoice.targetDay]}{' '}
            <span className="font-mono">{pendingDropChoice.targetSlotId}</span>). ¿Cómo deseas
            ubicarla?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onMoveOrSwapSession(
                  pendingDropChoice.sourceSessionId,
                  pendingDropChoice.targetDay,
                  pendingDropChoice.targetSlotId,
                  pendingDropChoice.targetParallelRoomId,
                  pendingDropChoice.targetPeriodId,
                  'stack',
                  true
                );
                setPendingDropChoice(null);
              }}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] whitespace-nowrap"
            >
              Apilar en paralelo
            </button>
            <button
              type="button"
              onClick={() => {
                onMoveOrSwapSession(
                  pendingDropChoice.sourceSessionId,
                  pendingDropChoice.targetDay,
                  pendingDropChoice.targetSlotId,
                  pendingDropChoice.targetParallelRoomId,
                  pendingDropChoice.targetPeriodId,
                  'swap',
                  true
                );
                setPendingDropChoice(null);
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              Intercambiar
            </button>
            <button
              type="button"
              onClick={() => setPendingDropChoice(null)}
              className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-800"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Smart Drop Legend Strip while dragging a block */}
      {draggedSession && viewMode === 'course' && (
        <div className="bg-white border border-slate-300 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
          <span className="font-medium text-slate-900">
            Arrastrando:{' '}
            <strong className="text-[#005A8C]">
              {subjectMap.get(draggedSession.subjectId)?.name ?? 'Bloque'}
            </strong>
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-emerald-800 font-medium">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-200 border border-emerald-500" />
              Libre (sin conflictos)
            </span>
            <span className="inline-flex items-center gap-1.5 text-sky-800 font-medium">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-200 border border-sky-500" />
              Intercambio libre
            </span>
            <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-200 border border-red-400" />
              Conflicto (aula/docente)
            </span>
          </div>
        </div>
      )}

      {/* Quiet Metadata & Objective Quality Metrics Bar (Zero-pill typography) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-900">{semester.name}</span>
          <span aria-hidden="true">·</span>
          <span>{semester.dateRange}</span>
          <span aria-hidden="true">·</span>
          <span>
            Huecos (mañana/tarde):{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {courseMetrics.morningStudentGaps ?? courseMetrics.studentGaps}/
              {courseMetrics.afternoonStudentGaps ?? 0}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Cambios de edificio:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {courseMetrics.studentBuildingSwitches}
            </strong>
          </span>
          {weekPeriods && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#005A8C] font-medium">
                {weekPeriods.length} tramos semanales
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          {semesterErrors.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Sin solapamientos en {semesterId === 'S1' ? '1.er semestre' : '2.º semestre'}
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenConflicts}
              className="inline-flex items-center gap-1.5 text-red-700 hover:text-red-800 font-semibold underline underline-offset-2"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{semesterErrors.length}</span>{' '}
              {semesterErrors.length === 1 ? 'conflicto activo' : 'conflictos activos'} — Revisar
            </button>
          )}
        </div>
      </div>

      {narrow && (
        <div role="group" aria-label="Día que se muestra" className="no-print grid grid-flow-col auto-cols-fr gap-1 p-1 bg-slate-100 rounded-lg">
          {state.config.activeDays.map((d) => (
            <button key={d} type="button" aria-pressed={mobileDay === d} aria-label={DAY_LABELS[d]} onClick={() => setChosenDay(d)}
              className={`min-h-11 rounded-md text-sm font-semibold ${mobileDay === d ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
              {d === 'MIERCOLES' ? 'Mié' : DAY_LABELS[d].slice(0, 1) + DAY_LABELS[d].slice(1, 3).toLowerCase()}
            </button>
          ))}
        </div>
      )}

      {/* VIEW 1: BY COURSE */}
      {viewMode === 'course' && activeCourse && (
        <>
          {!courseSem?.enabled ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-slate-900">
                {activeCourse.fullTitle} no tiene docencia presencial configurada en {semester.name}
              </p>
              <p className="text-sm text-slate-500 max-w-lg mx-auto">
                En el curso de ejemplo (4.º curso en 2.º semestre), este periodo se reserva a
                Prácticas Externas y TFG. Puedes habilitar este semestre desde Titulaciones y
                Cursos si deseas programar clases.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 text-center bg-slate-50/70">
                <h2 className="text-base font-bold tracking-tight text-[#005A8C] underline underline-offset-4 decoration-[#005A8C]/40">
                  {activeCourse.fullTitle}
                </h2>
                {activeCourse.subtitle && (
                  <p className="text-xs font-semibold text-slate-700 mt-1">
                    {activeCourse.subtitle}
                  </p>
                )}
                <p className="text-xs sm:text-sm font-semibold text-slate-800 mt-1">
                  {courseRoomHeading}
                </p>
                {courseSem.headerNote && (
                  <p className="text-xs font-semibold text-[#005A8C] mt-2 pt-2 border-t border-slate-200/80">
                    {courseSem.headerNote}
                  </p>
                )}
              </div>

              {weekPeriods ? (
                <div className="divide-y-4 divide-slate-100">
                  {weekPeriods.map((wp: WeekPeriod, idx: number) =>
                    renderGridTable({
                      tableKey: wp.id,
                      days: wp.days,
                      slotIds: wp.slotIds,
                      weeksLabel: wp.weeksLabel,
                      weeksSubLabel: wp.weeksSubLabel,
                      periodId: wp.id,
                      isPrimaryPeriod: idx === 0,
                      subHeaderTitle: wp.title,
                      subHeaderRoom: wp.roomLabel,
                      subFootnote: wp.footnote,
                    })
                  )}
                </div>
              ) : (
                renderGridTable({
                  tableKey: 'main',
                  days: activeCourseDays,
                  slotIds: activeCourseSlots.map((s) => s.id),
                  weeksLabel: courseSem.weeksLabel || semester.weeksLabel,
                  weeksSubLabel: courseSem.weeksSubLabel,
                })
              )}

              {courseSem.postTableNote && (
                <div className="px-5 py-2.5 border-t border-slate-200 bg-slate-50 text-center">
                  <p className="text-xs font-semibold text-slate-800">{courseSem.postTableNote}</p>
                </div>
              )}

              {/* Course Footnote */}
              <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/50">
                {editingFootnote ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      value={footnoteDraft}
                      onChange={(e) => setFootnoteDraft(e.target.value)}
                      placeholder="Nota al pie del cuadrante (ej. calendario de desdobles)..."
                      className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#005A8C]/20 focus:border-[#005A8C]"
                      autoFocus
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateCourseFootnote(activeCourse.id, semesterId, footnoteDraft.trim());
                          setEditingFootnote(false);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] whitespace-nowrap"
                      >
                        Guardar nota
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFootnote(false)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-xs text-slate-700 text-center flex-1">
                      {courseSem.footnote || (
                        <span className="text-slate-500">
                          Sin nota al pie para este curso y semestre.
                        </span>
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFootnoteDraft(courseSem.footnote ?? '');
                        setEditingFootnote(true);
                      }}
                      className="text-xs font-medium text-[#005A8C] hover:underline whitespace-nowrap shrink-0"
                    >
                      {courseSem.footnote ? 'Editar nota' : 'Añadir nota'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {pendingSubjects.length > 0 && (
            <div className="bg-white border border-amber-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Asignaturas con bloques pendientes en {activeCourse.fullTitle}</span>
                </div>
                <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                  {pendingSubjects.map((item) => (
                    <span key={item.subject.id}>
                      {item.subject.name}{' '}
                      <strong className="font-mono tabular-nums text-amber-800">
                        ({item.placed}/{item.required})
                      </strong>
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenAutoGenerate}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] transition-colors whitespace-nowrap shrink-0"
              >
                Completar automáticamente
              </button>
            </div>
          )}
        </>
      )}

      {/* VIEW 2: BY ROOM */}
      {viewMode === 'room' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {(() => {
            const room = roomMap.get(selectedRoomId);
            const rawRoomSessions = state.sessions.filter(
              (s) => s.semesterId === semesterId && s.roomId === selectedRoomId
            );
            const totalHours = roomHoursMap.get(selectedRoomId) ?? 0;
            const maxWeeklyRoomHours = state.config.activeDays.length *
              state.config.timeSlots.reduce((acc, t) => acc + Math.max(1, t.endHour - t.startHour), 0);
            const occupancyPct =
              maxWeeklyRoomHours > 0 ? Math.round((totalHours / maxWeeklyRoomHours) * 100) : 0;

            return (
              <>
                <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-[#005A8C]" />
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        {room?.name ?? 'Aula'} · {room?.building ?? ''}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {room ? ROOM_TYPE_LABELS[room.type] : ''}{room?.capacity ? ` · ${room.capacity} plazas` : ''}
                        {' '}· Ocupación semanal:{' '}
                        <span className="font-mono tabular-nums font-semibold text-slate-800">
                          {totalHours} h ({occupancyPct}%)
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className={`w-full border-collapse table-fixed ${narrow ? '' : 'min-w-[780px]'}`}>
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <th style={narrow ? { width: 72 } : undefined} className="w-24 px-3 py-2.5 text-[11px] font-mono font-semibold text-slate-600 text-center border-r border-slate-200">
                          HORA
                        </th>
                        {shownDays.map((day) => (
                          <th
                            key={day}
                            className="px-3 py-2.5 text-xs font-bold text-slate-800 text-center border-r last:border-r-0 border-slate-200"
                          >
                            {DAY_LABELS[day]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {state.config.timeSlots.map((slot, sIdx) => {
                        const prevSlot = sIdx > 0 ? state.config.timeSlots[sIdx - 1] : undefined;
                        const isShiftBreak = prevSlot && prevSlot.shift !== slot.shift;
                        return (
                          <tr
                            key={slot.id}
                            className={`border-b last:border-b-0 border-slate-200 ${
                              isShiftBreak ? 'border-t-2 border-t-slate-300' : ''
                            }`}
                          >
                            <td className="px-3 py-3 text-center font-mono tabular-nums text-xs font-bold text-slate-800 border-r border-slate-200 bg-slate-50/40">
                              <div>{slot.label}</div>
                              <div className="text-[10px] font-sans font-normal text-slate-500 mt-0.5">
                                {slot.shift === 'tarde' ? 'Tarde' : 'Mañana'}
                              </div>
                            </td>
                            {shownDays.map((day) => {
                              const rawItems = rawRoomSessions.filter(
                                (s) => s.day === day && s.slotId === slot.id
                              );
                              const items = deduplicateSharedSessions(rawItems);
                              const isOverlap = items.some((it) =>
                                (sessionConflictMap.get(it.id) ?? []).some(
                                  (c) => c.type === 'room_overlap'
                                )
                              );
                              return (
                                <td
                                  key={`${day}-${slot.id}`}
                                  className="p-1.5 align-top border-r last:border-r-0 border-slate-200 h-24"
                                >
                                  {items.length === 0 ? (
                                    <div className="h-full min-h-[82px] flex items-center justify-center text-[11px] text-slate-500">
                                      Libre
                                    </div>
                                  ) : (
                                    <div className="space-y-1.5 h-full">
                                      {items.map((ses) => {
                                        const sub = subjectMap.get(ses.subjectId);
                                        const prof = teacherLabel(ses, sub, profMap);
                                        const palette = sub
                                          ? SUBJECT_COLORS[sub.color]
                                          : SUBJECT_COLORS.pearl;
                                        const sharedGroupTitles = ses.sharedOfferKey
                                          ? rawItems
                                              .filter(
                                                (r) => r.sharedOfferKey === ses.sharedOfferKey
                                              )
                                              .map((r) => {
                                                const c = courseMap.get(r.courseId);
                                                return c?.groupCode
                                                  ? `${c.yearNumber}º${c.groupCode}`
                                                  : c?.fullTitle ?? '';
                                              })
                                              .filter(Boolean)
                                              .join(', ')
                                          : courseMap.get(ses.courseId)?.fullTitle ?? '';

                                        return (
                                          <button
                                            key={ses.id}
                                            type="button"
                                            onClick={() =>
                                              setEditorTarget({
                                                courseId: ses.courseId,
                                                day: ses.day,
                                                slotId: ses.slotId,
                                                parallelRoomId: ses.parallelRoomId,
                                                periodId: ses.periodId,
                                                existingSession: ses,
                                              })
                                            }
                                            style={{
                                              backgroundColor: palette.bg,
                                              color: palette.text,
                                            }}
                                            className={`w-full text-left px-2.5 py-2 rounded-md transition-opacity hover:opacity-90 ${
                                              isOverlap ? 'ring-2 ring-red-600' : ''
                                            }`}
                                          >
                                            <div className="text-[10px] font-bold uppercase tracking-wide opacity-80 truncate">
                                              {ses.sharedOfferKey
                                                ? `Compartida (${sharedGroupTitles})`
                                                : sharedGroupTitles}
                                            </div>
                                            <div className="text-[11px] font-semibold leading-snug mt-0.5 line-clamp-2">
                                              {sub?.code && (
                                                <span className="font-mono text-[10px] opacity-75 mr-1">
                                                  {sub.code}
                                                </span>
                                              )}
                                              {sub?.name}
                                            </div>
                                            {(() => { const notes = sessionChangeNotes(state, ses); return notes.length > 0 && (
                                              <div className="text-[10px] font-bold mt-1 line-clamp-2" title={`Cambios de fecha: ${notes.join('; ')}`}>
                                                {notes.length === 1 ? 'Cambio de fecha' : 'Cambios de fecha'}: {notes.join('; ')}
                                              </div>
                                            ); })()}
                                            {prof && (
                                              <div className="text-[10px] opacity-75 mt-1 truncate">
                                                {prof}
                                              </div>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* VIEW 3: BY PROFESSOR */}
      {viewMode === 'professor' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {(() => {
            const prof = profMap.get(selectedProfessorId);
            if (state.professors.length === 0 || !prof) {
              return (
                <div className="p-12 text-center space-y-2.5">
                  <User className="w-8 h-8 text-slate-300 mx-auto" />
                  <h2 className="text-sm font-bold text-slate-900">
                    No hay profesorado registrado todavía
                  </h2>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Se han eliminado los nombres ficticios de prueba. Registra el profesorado real
                    en la pestaña Profesorado o impórtalo desde Excel/CSV para visualizar horarios
                    individuales por docente.
                  </p>
                </div>
              );
            }
            const rawProfSessions = state.sessions.filter(
              (s) => s.semesterId === semesterId && sessionInvolves(s, subjectMap.get(s.subjectId), selectedProfessorId)
            );
            const totalHours = profHoursMap.get(selectedProfessorId) ?? 0;
            const isOverloaded = Boolean(prof && totalHours > prof.maxWeeklyHours);
            return (
              <>
                <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <User className="w-4 h-4 text-[#005A8C]" />
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        {prof?.name ?? 'Docente'}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {prof?.department ?? ''} · Carga asignada en semestre:{' '}
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            isOverloaded ? 'text-red-700' : 'text-slate-800'
                          }`}
                        >
                          {totalHours} h / {prof?.maxWeeklyHours ?? 12} h máx.
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className={`w-full border-collapse table-fixed ${narrow ? '' : 'min-w-[780px]'}`}>
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <th style={narrow ? { width: 72 } : undefined} className="w-24 px-3 py-2.5 text-[11px] font-mono font-semibold text-slate-600 text-center border-r border-slate-200">
                          HORA
                        </th>
                        {shownDays.map((day) => (
                          <th
                            key={day}
                            className="px-3 py-2.5 text-xs font-bold text-slate-800 text-center border-r last:border-r-0 border-slate-200"
                          >
                            {DAY_LABELS[day]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {state.config.timeSlots.map((slot, sIdx) => {
                        const prevSlot = sIdx > 0 ? state.config.timeSlots[sIdx - 1] : undefined;
                        const isShiftBreak = prevSlot && prevSlot.shift !== slot.shift;
                        return (
                          <tr
                            key={slot.id}
                            className={`border-b last:border-b-0 border-slate-200 ${
                              isShiftBreak ? 'border-t-2 border-t-slate-300' : ''
                            }`}
                          >
                            <td className="px-3 py-3 text-center font-mono tabular-nums text-xs font-bold text-slate-800 border-r border-slate-200 bg-slate-50/40">
                              <div>{slot.label}</div>
                              <div className="text-[10px] font-sans font-normal text-slate-500 mt-0.5">
                                {slot.shift === 'tarde' ? 'Tarde' : 'Mañana'}
                              </div>
                            </td>
                            {shownDays.map((day) => {
                              const rawItems = rawProfSessions.filter(
                                (s) => s.day === day && s.slotId === slot.id
                              );
                              const items = deduplicateSharedSessions(rawItems);
                              const avail =
                                prof?.availability[`${day}__${slot.id}`] ?? 'disponible';
                              const isUnavail = avail === 'no_disponible';
                              const isPref = avail === 'preferente';
                              const isConflict =
                                items.some((it) =>
                                  (sessionConflictMap.get(it.id) ?? []).some(
                                    (c) => c.severity === 'error'
                                  )
                                ) ||
                                (items.length > 0 && isUnavail);

                              return (
                                <td
                                  key={`${day}-${slot.id}`}
                                  className={`p-1.5 align-top border-r last:border-r-0 border-slate-200 h-24 ${
                                    isUnavail
                                      ? 'bg-red-50/50'
                                      : isPref
                                      ? 'bg-emerald-50/40'
                                      : ''
                                  }`}
                                >
                                  {items.length === 0 ? (
                                    <div className="h-full min-h-[82px] flex items-center justify-center text-[11px]">
                                      {isUnavail ? (
                                        <span className="text-red-700 font-medium">
                                          No disponible
                                        </span>
                                      ) : isPref ? (
                                        <span className="text-emerald-700 font-medium">
                                          Preferente · Libre
                                        </span>
                                      ) : (
                                        <span className="text-slate-500">Disponible</span>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="space-y-1.5 h-full">
                                      {items.map((ses) => {
                                        const sub = subjectMap.get(ses.subjectId);
                                        const rm = roomMap.get(ses.roomId);
                                        const palette = sub
                                          ? SUBJECT_COLORS[sub.color]
                                          : SUBJECT_COLORS.pearl;
                                        const groupLabel = ses.sharedOfferKey
                                          ? `Compartida (${rawItems
                                              .filter(
                                                (r) => r.sharedOfferKey === ses.sharedOfferKey
                                              )
                                              .map((r) => {
                                                const c = courseMap.get(r.courseId);
                                                return c?.groupCode
                                                  ? `${c.yearNumber}º${c.groupCode}`
                                                  : c?.fullTitle ?? '';
                                              })
                                              .filter(Boolean)
                                              .join(', ')})`
                                          : courseMap.get(ses.courseId)?.fullTitle ?? '';

                                        return (
                                          <button
                                            key={ses.id}
                                            type="button"
                                            onClick={() =>
                                              setEditorTarget({
                                                courseId: ses.courseId,
                                                day: ses.day,
                                                slotId: ses.slotId,
                                                parallelRoomId: ses.parallelRoomId,
                                                periodId: ses.periodId,
                                                existingSession: ses,
                                              })
                                            }
                                            style={{
                                              backgroundColor: palette.bg,
                                              color: palette.text,
                                            }}
                                            className={`w-full text-left px-2.5 py-2 rounded-md transition-opacity hover:opacity-90 ${
                                              isConflict ? 'ring-2 ring-red-600' : ''
                                            }`}
                                          >
                                            <div className="text-[10px] font-bold uppercase tracking-wide opacity-80 truncate">
                                              {groupLabel}
                                            </div>
                                            <div className="text-[11px] font-semibold leading-snug mt-0.5 line-clamp-2">
                                              {sub?.name}
                                            </div>
                                            {(() => { const notes = sessionChangeNotes(state, ses); return notes.length > 0 && (
                                              <div className="text-[10px] font-bold mt-1 line-clamp-2" title={`Cambios de fecha: ${notes.join('; ')}`}>
                                                {notes.length === 1 ? 'Cambio de fecha' : 'Cambios de fecha'}: {notes.join('; ')}
                                              </div>
                                            ); })()}
                                            <div className="text-[10px] opacity-80 mt-1 truncate">
                                              {rm?.name ?? 'Aula'}
                                              {isUnavail ? ' · Docente no disponible' : ''}
                                            </div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {editorTarget && (
        <SessionEditorDrawer
          state={state}
          semesterId={semesterId}
          courseId={editorTarget.courseId}
          day={editorTarget.day}
          slotId={editorTarget.slotId}
          parallelRoomId={editorTarget.parallelRoomId}
          periodId={editorTarget.periodId}
          existingSession={editorTarget.existingSession}
          onSave={(ses, propagateShared, syncSubjectProf) => {
            onSaveSession(ses, propagateShared, syncSubjectProf);
            setEditorTarget(null);
          }}
          onDelete={(id, deleteShared) => {
            onDeleteSession(id, deleteShared);
            setEditorTarget(null);
          }}
          onClose={() => setEditorTarget(null)}
        />
      )}
    </div>
  );
};
