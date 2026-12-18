import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Link2,
  Lock,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  AppState,
  DAY_LABELS,
  DayId,
  ROOM_TYPE_LABELS,
  ScheduledSession,
  SemesterId,
  SessionKind,
  SUBJECT_COLORS,
} from '../types/schedule';
import {
  detectConflicts,
  getCourseActiveTimeSlots,
  getProfessorSemesterHoursMap,
  getSessionWeekRange,
  getSuggestedFreeSlots,
  weekRangesOverlap,
} from '../engine/conflictDetector';
import { Dialog } from './Dialog';

interface SessionEditorDrawerProps {
  state: AppState;
  semesterId: SemesterId;
  courseId: string;
  day: DayId;
  slotId: string;
  parallelRoomId?: string;
  periodId?: string;
  existingSession?: ScheduledSession;
  onSave: (
    session: ScheduledSession,
    propagateShared?: boolean,
    syncSubjectProf?: boolean
  ) => void;
  onDelete: (sessionId: string, deleteShared?: boolean) => void;
  onClose: () => void;
}

export const SessionEditorDrawer: React.FC<SessionEditorDrawerProps> = ({
  state,
  semesterId,
  courseId,
  day,
  slotId,
  parallelRoomId,
  periodId,
  existingSession,
  onSave,
  onDelete,
  onClose,
}) => {
  const course = state.courses.find((c) => c.id === courseId);
  const courseSubjects = useMemo(
    () =>
      state.subjects.filter(
        (s) => s.courseId === courseId && s.semesterId === semesterId
      ),
    [state.subjects, courseId, semesterId]
  );

  const initialSubjectId = existingSession?.subjectId || courseSubjects[0]?.id || '';
  const initialSubject = courseSubjects.find((s) => s.id === initialSubjectId);
  const defaultRoomId =
    existingSession?.roomId ||
    parallelRoomId ||
    (existingSession?.kind === 'desdoblado' && initialSubject?.desdobladoRoomId
      ? initialSubject.desdobladoRoomId
      : undefined) ||
    initialSubject?.preferredRoomId ||
    (initialSubject?.requiredRoomType === 'informatica'
      ? state.rooms.find((r) => r.type === 'informatica')?.id
      : undefined) ||
    course?.semesters[semesterId]?.defaultRoomId ||
    state.rooms[0]?.id ||
    '';

  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [selectedDay, setSelectedDay] = useState<DayId>(existingSession?.day ?? day);
  const [selectedSlotId, setSelectedSlotId] = useState(existingSession?.slotId ?? slotId);
  const [roomId, setRoomId] = useState(defaultRoomId);
  const [professorId, setProfessorId] = useState(
    existingSession?.professorId || initialSubject?.professorId || ''
  );
  const [kind, setKind] = useState<SessionKind>(existingSession?.kind ?? 'normal');
  const [locked, setLocked] = useState(Boolean(existingSession?.locked));
  const [propagateShared, setPropagateShared] = useState(true);
  const [unlinkShared, setUnlinkShared] = useState(false);
  const [syncSubjectProf, setSyncSubjectProf] = useState(true);

  const selectedSubject = courseSubjects.find((s) => s.id === subjectId);
  const hasTeam = (selectedSubject?.teamIds?.length ?? 0) > 1;
  const effectivePeriodId = existingSession?.periodId ?? periodId;
  const activeSharedKey = unlinkShared
    ? undefined
    : existingSession?.sharedOfferKey ?? selectedSubject?.sharedOfferKey;

  // Linked sibling sessions sharing the exact same physical offer across other courses/degrees
  const linkedSiblings = useMemo(() => {
    if (!existingSession?.sharedOfferKey) return [];
    const courseMap = new Map(state.courses.map((c) => [c.id, c]));
    return state.sessions
      .filter(
        (s) =>
          s.id !== existingSession.id &&
          s.semesterId === existingSession.semesterId &&
          s.sharedOfferKey === existingSession.sharedOfferKey &&
          s.day === existingSession.day &&
          s.slotId === existingSession.slotId
      )
      .map((s) => ({
        session: s,
        courseTitle: courseMap.get(s.courseId)?.fullTitle ?? s.courseId,
      }));
  }, [state.sessions, state.courses, existingSession]);

  const courseActiveSlots = useMemo(
    () => getCourseActiveTimeSlots(state, course, semesterId),
    [state, course, semesterId]
  );
  const courseActiveSlotIds = useMemo(
    () => new Set(courseActiveSlots.map((t) => t.id)),
    [courseActiveSlots]
  );
  const otherShiftSlots = useMemo(
    () => state.config.timeSlots.filter((t) => !courseActiveSlotIds.has(t.id)),
    [state.config.timeSlots, courseActiveSlotIds]
  );
  const isOutOfCourseShift =
    otherShiftSlots.length > 0 && !courseActiveSlotIds.has(selectedSlotId);

  const profHoursMap = useMemo(
    () => getProfessorSemesterHoursMap(state, semesterId),
    [state, semesterId]
  );

  // Per-professor availability & department grouping for the selected (day, slotId)
  const professorOptions = useMemo(() => {
    const courseMap = new Map(state.courses.map((c) => [c.id, c]));
    const draftWeekRange = getSessionWeekRange(course, {
      id: existingSession?.id ?? 'draft-slot-check',
      degreeId: course?.degreeId ?? '',
      courseId,
      semesterId,
      subjectId,
      day: selectedDay,
      slotId: selectedSlotId,
      roomId,
      professorId,
      kind,
      periodId: effectivePeriodId,
    },state.config.semesters[semesterId].weeksLabel);
    const ignoredIds = new Set<string>();
    if (existingSession) ignoredIds.add(existingSession.id);
    if (!unlinkShared && propagateShared) {
      linkedSiblings.forEach((x) => ignoredIds.add(x.session.id));
    }

    const busyProfsAtSlot = new Set<string>();
    for (const s of state.sessions) {
      if (s.semesterId !== semesterId || !s.professorId) continue;
      if (ignoredIds.has(s.id)) continue;
      if (s.day !== selectedDay || s.slotId !== selectedSlotId) continue;
      if (activeSharedKey && s.sharedOfferKey === activeSharedKey) continue;
      const otherRange = getSessionWeekRange(courseMap.get(s.courseId), s,state.config.semesters[s.semesterId].weeksLabel);
      if (weekRangesOverlap(draftWeekRange, otherRange)) {
        busyProfsAtSlot.add(s.professorId);
      }
    }

    const titularProf = selectedSubject?.professorId
      ? state.professors.find((p) => p.id === selectedSubject.professorId)
      : undefined;
    const preferredDept = titularProf?.department ?? '';
    const availKey = `${selectedDay}__${selectedSlotId}`;

    const enriched = state.professors.map((p) => {
      const hrs = profHoursMap.get(p.id) ?? 0;
      const isUnavailable = p.availability[availKey] === 'no_disponible';
      const isPreferred = p.availability[availKey] === 'preferente';
      const isBusy = busyProfsAtSlot.has(p.id);
      const isOverLimit = hrs >= p.maxWeeklyHours && p.id !== existingSession?.professorId;
      const statusLabel = isUnavailable
        ? 'No disp.'
        : isBusy
        ? 'Ocupado'
        : isPreferred
        ? 'Preferente'
        : isOverLimit
        ? 'Al límite'
        : 'Libre';
      const available = !isUnavailable && !isBusy;
      const sameDept = Boolean(preferredDept && p.department === preferredDept);
      return { prof: p, hrs, available, sameDept, statusLabel, isPreferred };
    });

    const sortFn = (a: (typeof enriched)[0], b: (typeof enriched)[0]) => {
      if (a.isPreferred !== b.isPreferred) return a.isPreferred ? -1 : 1;
      if (a.hrs !== b.hrs) return a.hrs - b.hrs;
      return a.prof.name.localeCompare(b.prof.name);
    };

    return {
      preferredDept,
      sameDeptAvailable: enriched.filter((e) => e.available && e.sameDept).sort(sortFn),
      otherDeptAvailable: enriched.filter((e) => e.available && !e.sameDept).sort(sortFn),
      unavailableOrBusy: enriched.filter((e) => !e.available).sort(sortFn),
    };
  }, [
    state.courses,
    state.sessions,
    state.professors,
    course,
    semesterId,
    effectivePeriodId,
    existingSession,
    unlinkShared,
    propagateShared,
    linkedSiblings,
    selectedDay,
    selectedSlotId,
    activeSharedKey,
    selectedSubject,
    profHoursMap,
  ]);

  const pickBestRoom = (sub: typeof selectedSubject, nextKind: SessionKind) => {
    if (!sub) return;
    if (nextKind === 'desdoblado' && sub.desdobladoRoomId) {
      setRoomId(sub.desdobladoRoomId);
    } else if (sub.preferredRoomId) {
      setRoomId(sub.preferredRoomId);
    } else if (sub.requiredRoomType !== 'ordinaria') {
      const matchRoom = state.rooms.find((r) => r.type === sub.requiredRoomType);
      if (matchRoom) setRoomId(matchRoom.id);
    } else if (parallelRoomId) {
      setRoomId(parallelRoomId);
    } else if (course?.semesters[semesterId]?.defaultRoomId) {
      setRoomId(course.semesters[semesterId].defaultRoomId);
    }
  };

  const handleSubjectChange = (nextSubId: string) => {
    setSubjectId(nextSubId);
    const sub = courseSubjects.find((s) => s.id === nextSubId);
    if (!sub) return;
    if (sub.professorId) setProfessorId(sub.professorId);
    const nextKind: SessionKind = sub.hasDesdoble ? 'desdoblado' : 'normal';
    setKind(nextKind);
    pickBestRoom(sub, nextKind);
  };

  const handleKindChange = (nextKind: SessionKind) => {
    setKind(nextKind);
    if (selectedSubject) {
      if (nextKind === 'desdoblado' && selectedSubject.desdobladoRoomId) {
        setRoomId(selectedSubject.desdobladoRoomId);
      } else if (
        nextKind !== 'desdoblado' &&
        selectedSubject.desdobladoRoomId &&
        roomId === selectedSubject.desdobladoRoomId
      ) {
        pickBestRoom(selectedSubject, nextKind);
      }
    }
  };

  // Preview conflicts if this session (and synchronized siblings) were saved
  const previewConflicts = useMemo(() => {
    if (!subjectId || !course) return [];
    const draftSession: ScheduledSession = {
      id: existingSession?.id ?? 'draft-preview',
      degreeId: course.degreeId,
      courseId,
      semesterId,
      subjectId,
      day: selectedDay,
      slotId: selectedSlotId,
      roomId,
      professorId,
      kind,
      parallelRoomId: parallelRoomId ?? existingSession?.parallelRoomId,
      sharedOfferKey: activeSharedKey,
      periodId: effectivePeriodId,
      locked,
    };

    const siblingIds = new Set(linkedSiblings.map((x) => x.session.id));
    const simulatedSessions = existingSession
      ? state.sessions.map((s) => {
          if (s.id === existingSession.id) return draftSession;
          if (!unlinkShared && propagateShared && siblingIds.has(s.id)) {
            return {
              ...s,
              day: selectedDay,
              slotId: selectedSlotId,
              roomId,
              professorId,
            };
          }
          return s;
        })
      : [...state.sessions, draftSession];

    const watchedIds = new Set<string>([draftSession.id]);
    if (!unlinkShared && propagateShared) {
      siblingIds.forEach((id) => watchedIds.add(id));
    }

    const willSyncSubProf =
      syncSubjectProf && !hasTeam && Boolean(selectedSubject && professorId !== selectedSubject.professorId);
    const simulatedSubjects = willSyncSubProf
      ? state.subjects.map((sub) =>
          sub.id === subjectId ? { ...sub, professorId } : sub
        )
      : state.subjects;

    return detectConflicts(
      { ...state, subjects: simulatedSubjects, sessions: simulatedSessions },
      semesterId
    ).filter((c) => c.sessionIds.some((id) => watchedIds.has(id)));
  }, [
    state,
    course,
    courseId,
    semesterId,
    subjectId,
    selectedDay,
    selectedSlotId,
    roomId,
    professorId,
    kind,
    parallelRoomId,
    activeSharedKey,
    effectivePeriodId,
    locked,
    existingSession,
    linkedSiblings,
    propagateShared,
    unlinkShared,
    syncSubjectProf,
    selectedSubject,
  ]);

  const suggestions = useMemo(() => {
    if (!selectedSubject) return [];
    return getSuggestedFreeSlots(state, selectedSubject, existingSession?.id);
  }, [state, selectedSubject, existingSession?.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId || !course) return;
    const session: ScheduledSession = {
      id: existingSession?.id ?? `ses-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      degreeId: course.degreeId,
      courseId,
      semesterId,
      subjectId,
      day: selectedDay,
      slotId: selectedSlotId,
      roomId,
      professorId,
      kind,
      parallelRoomId: parallelRoomId ?? existingSession?.parallelRoomId,
      sharedOfferKey: activeSharedKey,
      periodId: effectivePeriodId,
      locked,
    };
    const shouldPropagate = !unlinkShared && propagateShared && linkedSiblings.length > 0;
    const shouldSyncSubjectProf =
      syncSubjectProf && !hasTeam && Boolean(selectedSubject && professorId !== selectedSubject.professorId);
    onSave(session, shouldPropagate, shouldSyncSubjectProf);
  };

  const activeDays = useMemo(() => {
    const sem = course?.semesters[semesterId];
    if (effectivePeriodId && sem?.weekPeriods) {
      const wp = sem.weekPeriods.find((p) => p.id === effectivePeriodId);
      if (wp && wp.days.length > 0) return wp.days;
    }
    return sem?.days ?? state.config.activeDays;
  }, [course, semesterId, effectivePeriodId, state.config.activeDays]);

  return (
    <Dialog onClose={onClose} className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]">
      <div
        className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-label="Editar sesión del horario"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {existingSession ? 'Editar bloque horario' : 'Asignar bloque horario'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {course?.fullTitle} · {DAY_LABELS[selectedDay]} ·{' '}
              <span className="font-mono tabular-nums">{selectedSlotId}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Cerrar panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {courseSubjects.length === 0 ? (
            <div className="p-4 border border-slate-200 rounded-lg bg-slate-50 text-sm text-slate-600">
              Este curso no tiene asignaturas registradas en este semestre. Añádelas primero en el
              catálogo de Asignaturas.
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Asignatura
                </label>
                <select aria-label="Asignatura"
                  value={subjectId}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#005A8C]/25 focus:border-[#005A8C]"
                  required
                >
                  {courseSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code ? `${sub.code} · ${sub.name}` : sub.name}
                    </option>
                  ))}
                </select>
                {selectedSubject && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span
                      className="inline-block w-3 h-3 rounded-sm border shrink-0"
                      style={{
                        backgroundColor: SUBJECT_COLORS[selectedSubject.color].bg,
                        borderColor: SUBJECT_COLORS[selectedSubject.color].border,
                      }}
                    />
                    {selectedSubject.code && (
                      <>
                        <span className="font-mono tabular-nums font-semibold text-slate-700">
                          Cód. {selectedSubject.code}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>Aula requerida: {ROOM_TYPE_LABELS[selectedSubject.requiredRoomType]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {selectedSubject.hasDesdoble
                        ? `${selectedSubject.granGrupoSessions ?? 1} gran grupo + ${selectedSubject.desdobladoSessions ?? 2} desdoble`
                        : `${selectedSubject.sessionsPerWeek} bloques/sem`}
                    </span>
                  </div>
                )}
              </div>

              {suggestions.length > 0 && (() => {
                const best = suggestions[0];
                const bestRoom = state.rooms.find((r) => r.id === best.roomId)?.shortName ?? '';
                const alreadyAtBest =
                  best.day === selectedDay &&
                  best.slotId === selectedSlotId &&
                  best.roomId === roomId;
                return (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50/70">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-emerald-900">
                        Mejor hueco libre disponible
                      </p>
                      <p className="text-[11px] text-emerald-800 truncate">
                        {DAY_LABELS[best.day]} ·{' '}
                        <span className="font-mono tabular-nums">{best.slotId}</span>
                        {bestRoom ? ` · ${bestRoom}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyAtBest}
                      onClick={() => {
                        setSelectedDay(best.day);
                        setSelectedSlotId(best.slotId);
                        setRoomId(best.roomId);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-100/70 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                      {alreadyAtBest ? 'Aplicado' : 'Aplicar mejor hueco libre'}
                    </button>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Día</label>
                  <select aria-label="Día"
                    value={selectedDay}
                    onChange={(e) => setSelectedDay(e.target.value as DayId)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#005A8C]/25 focus:border-[#005A8C]"
                  >
                    {activeDays.map((d) => (
                      <option key={d} value={d}>
                        {DAY_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Franja</label>
                  <select aria-label="Franja"
                    value={selectedSlotId}
                    onChange={(e) => setSelectedSlotId(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#005A8C]/25 focus:border-[#005A8C]"
                  >
                    <optgroup label="Turno del curso">
                      {courseActiveSlots.map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {slot.label} ({slot.shift === 'tarde' ? 'Tarde' : 'Mañana'})
                        </option>
                      ))}
                    </optgroup>
                    {otherShiftSlots.length > 0 && (
                      <optgroup label="Otras franjas (otro turno)">
                        {otherShiftSlots.map((slot) => (
                          <option key={slot.id} value={slot.id}>
                            {slot.label} ({slot.shift === 'tarde' ? 'Tarde' : 'Mañana'})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              </div>

              {isOutOfCourseShift && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Aviso: la franja <span className="font-mono">{selectedSlotId}</span> pertenece a
                  un turno distinto al configurado habitualmente para este grupo.
                </p>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Aula asignada
                </label>
                <select aria-label="Aula asignada"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#005A8C]/25 focus:border-[#005A8C]"
                  required
                >
                  {state.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.building} ({ROOM_TYPE_LABELS[r.type]}{r.capacity ? ` · ${r.capacity} plazas` : ''})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Docente ({DAY_LABELS[selectedDay]} ·{' '}
                  <span className="font-mono tabular-nums">{selectedSlotId}</span>)
                </label>
                <select aria-label="Docente"
                  value={professorId}
                  onChange={(e) => setProfessorId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#005A8C]/25 focus:border-[#005A8C]"
                >
                  <option value="">Sin docente asignado</option>
                  {professorOptions.sameDeptAvailable.length > 0 && (
                    <optgroup
                      label={`Disponibles · ${professorOptions.preferredDept || 'Mismo departamento'}`}
                    >
                      {professorOptions.sameDeptAvailable.map((item) => (
                        <option key={item.prof.id} value={item.prof.id}>
                          {item.prof.name} ({item.hrs}/{item.prof.maxWeeklyHours}h ·{' '}
                          {item.statusLabel})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {professorOptions.otherDeptAvailable.length > 0 && (
                    <optgroup label="Otros departamentos disponibles">
                      {professorOptions.otherDeptAvailable.map((item) => (
                        <option key={item.prof.id} value={item.prof.id}>
                          {item.prof.name} — {item.prof.department} ({item.hrs}/
                          {item.prof.maxWeeklyHours}h · {item.statusLabel})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {professorOptions.unavailableOrBusy.length > 0 && (
                    <optgroup label="Ocupados o no disponibles en esta franja">
                      {professorOptions.unavailableOrBusy.map((item) => (
                        <option key={item.prof.id} value={item.prof.id}>
                          [{item.statusLabel}] {item.prof.name} — {item.prof.department} (
                          {item.hrs}/{item.prof.maxWeeklyHours}h)
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                {hasTeam && selectedSubject && (
                  <p className="mt-2 text-xs text-slate-700">
                    Equipo docente: {(selectedSubject.teamIds ?? []).map((id) => state.professors.find((p) => p.id === id)?.name ?? id).join(' / ')}. El docente que elija se aplica solo a esta sesión; para corregir el equipo o quién imparte cada modalidad, use «Asignaturas» y edite la asignatura.
                  </p>
                )}
                {!hasTeam && selectedSubject && professorId !== selectedSubject.professorId && (
                  <label className="mt-2 flex items-start gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncSubjectProf}
                      onChange={(e) => setSyncSubjectProf(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-[#005A8C] focus:ring-[#005A8C]"
                    />
                    <span>
                      Actualizar también como docente titular en todas las sesiones de esta
                      asignatura
                    </span>
                  </label>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Modalidad del grupo
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'normal', label: 'Normal' },
                      { id: 'gran_grupo', label: 'Gran grupo' },
                      { id: 'desdoblado', label: 'Desdoblado' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleKindChange(opt.id)}
                      className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        kind === opt.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Shared offer synchronization control */}
              {linkedSiblings.length > 0 && (
                <div className="p-3.5 rounded-lg border border-[#005A8C]/30 bg-[#005A8C]/5 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs font-semibold text-[#005A8C]">
                    <Link2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p>
                        Clase compartida con {linkedSiblings.length}{' '}
                        {linkedSiblings.length === 1 ? 'grupo adicional' : 'grupos adicionales'}
                      </p>
                      <p className="text-[11px] font-normal text-slate-600 mt-0.5">
                        {linkedSiblings.map((x) => x.courseTitle).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={propagateShared && !unlinkShared}
                      disabled={unlinkShared}
                      onChange={(e) => setPropagateShared(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-[#005A8C] focus:ring-[#005A8C]"
                    />
                    <span>
                      Sincronizar día, franja, aula y docente en todos los grupos compartidos
                    </span>
                  </label>
                  <label className="flex items-start gap-2 text-[11px] text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unlinkShared}
                      onChange={(e) => setUnlinkShared(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-slate-600 focus:ring-slate-400"
                    />
                    <span>Desvincular este bloque (editarlo de forma independiente)</span>
                  </label>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <div>
                  <p className="text-sm font-medium text-slate-900">Bloquear en generación</p>
                  <p className="text-xs text-slate-500">
                    Mantiene este bloque fijo al regenerar horarios automáticamente
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLocked((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    locked
                      ? 'bg-[#005A8C] text-white border-[#005A8C]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  {locked ? 'Fijado' : 'Libre'}
                </button>
              </div>

              {/* Live Conflict Preview */}
              {previewConflicts.length > 0 && (
                <div className="p-3.5 rounded-lg border border-red-200 bg-red-50/70 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-red-800">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {previewConflicts.length}{' '}
                      {previewConflicts.length === 1
                        ? 'incidencia detectada con esta ubicación'
                        : 'incidencias detectadas con esta ubicación'}
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-red-700">
                    {previewConflicts.map((c) => (
                      <li key={c.id}>• {c.title}: {c.detail}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Free slot suggestions */}
              {suggestions.length > 0 && (
                <div className="pt-2 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-700 mb-2">
                    Huecos libres sugeridos sin conflictos
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {suggestions.slice(0, 6).map((sug, idx) => {
                      const rName = state.rooms.find((r) => r.id === sug.roomId)?.shortName ?? '';
                      const isCurrent =
                        sug.day === selectedDay &&
                        sug.slotId === selectedSlotId &&
                        sug.roomId === roomId;
                      return (
                        <button
                          key={`${sug.day}-${sug.slotId}-${sug.roomId}-${idx}`}
                          type="button"
                          onClick={() => {
                            setSelectedDay(sug.day);
                            setSelectedSlotId(sug.slotId);
                            setRoomId(sug.roomId);
                          }}
                          className={`flex items-center justify-between px-2.5 py-2 text-left text-xs rounded-lg border transition-colors ${
                            isCurrent
                              ? 'border-[#005A8C] bg-[#005A8C]/5 text-[#005A8C] font-medium'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="truncate">
                            {DAY_LABELS[sug.day].slice(0, 3)}{' '}
                            <span className="font-mono tabular-nums">{sug.slotId}</span> · {rName}
                          </span>
                          <ArrowRight className="w-3 h-3 shrink-0 ml-1 opacity-60" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          {existingSession ? (
            <button
              type="button"
              onClick={() =>
                onDelete(
                  existingSession.id,
                  !unlinkShared && propagateShared && linkedSiblings.length > 0
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {!unlinkShared && propagateShared && linkedSiblings.length > 0
                ? `Eliminar en todos (${linkedSiblings.length + 1})`
                : 'Eliminar'}
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={courseSubjects.length === 0}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              Guardar bloque
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
};
