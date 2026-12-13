import {assessPublication} from '../engine/publicationPolicy';
import {validateScheduleIndependently} from '../engine/independentValidator';
import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, Printer } from 'lucide-react';
import {
  AppState,
  CourseGroup,
  DAY_LABELS,
  DayId,
  ROOM_TYPE_LABELS,
  ScheduledSession,
  SemesterId,
  SUBJECT_COLORS,
  WeekPeriod,
} from '../types/schedule';
import {
  deduplicateSharedSessions,
  detectConflicts,
  getCourseActiveTimeSlots,
  getProfessorSemesterHoursMap,
  getRoomSemesterHoursMap,
} from '../engine/conflictDetector';

interface InstitutionalPdfViewProps {
  state: AppState;
  initialDegreeId: string;
  onBack: () => void;
}

const InstitutionalHeader: React.FC<{
  universityShort: string;
  universityName: string;
  facultyAcronym: string;
  facultyName: string;
}> = ({ universityShort, universityName, facultyAcronym, facultyName }) => (
  <div className="flex items-center justify-center gap-4 pb-6 select-none">
    <div className="flex items-center gap-2.5">
      <svg
        width="38"
        height="34"
        viewBox="0 0 44 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M4 32C4 16 14 5 26 5C34 5 39 10 39 18C39 24 35 28 31 30C31 20 27 14 21 14C14 14 10 21 10 32H4Z"
          fill="#005A8C"
        />
        <path d="M23 23L34 32H25L18 25L23 23Z" fill="#005A8C" />
        <circle cx="24" cy="10" r="2.2" fill="#E59800" />
      </svg>
      <div className="text-left leading-[1.15]">
        <div className="text-[11px] font-bold tracking-wide text-[#8A5A00]">
          {universityShort}
        </div>
        <div className="text-[11px] font-bold text-[#005A8C] max-w-[140px]">
          {universityName}
        </div>
      </div>
    </div>

    <div className="h-10 w-[1.5px] bg-[#005A8C]" />

    <div className="text-left leading-[1.15]">
      <div className="text-[17px] font-extrabold tracking-tight text-[#005A8C] lowercase">
        {facultyAcronym}
      </div>
      <div className="text-[9.5px] font-bold tracking-wide text-[#005A8C] uppercase max-w-[175px]">
        {facultyName}
      </div>
    </div>
  </div>
);

export const InstitutionalPdfView: React.FC<InstitutionalPdfViewProps> = ({
  state,
  initialDegreeId,
  onBack,
}) => {
  const [pdfMode, setPdfMode] = useState<'degree' | 'professor' | 'room'>('degree');
  const [degreeId, setDegreeId] = useState(initialDegreeId);
  const [scope, setScope] = useState<'full' | 'S1' | 'S2'>('full');
  const [showProfessors, setShowProfessors] = useState(false);
  const [showSubjectCodes, setShowSubjectCodes] = useState(true);
  const [entitySemester, setEntitySemester] = useState<SemesterId>('S1');
  const [selectedProfFilter, setSelectedProfFilter] = useState<string>('all');
  const [selectedBuildingFilter, setSelectedBuildingFilter] = useState<string>('all');
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>('all');

  const degree = state.degrees.find((d) => d.id === degreeId) ?? state.degrees[0];
  const degreeCourses = useMemo(
    () =>
      state.courses
        .filter((c) => c.degreeId === degree?.id)
        .sort(
          (a, b) =>
            a.yearNumber - b.yearNumber || (a.groupCode ?? '').localeCompare(b.groupCode ?? '')
        ),
    [state.courses, degree]
  );

  const YEAR_ORDINALS: Record<number, string> = {
    1: 'PRIMERO',
    2: 'SEGUNDO',
    3: 'TERCERO',
    4: 'CUARTO',
  };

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
  const degreeMap = useMemo(
    () => new Map(state.degrees.map((d) => [d.id, d])),
    [state.degrees]
  );

  const buildings = useMemo(
    () => Array.from(new Set(state.rooms.map((r) => r.building))).sort(),
    [state.rooms]
  );

  const entitySemesterSessions = useMemo(
    () => state.sessions.filter((s) => s.semesterId === entitySemester),
    [state.sessions, entitySemester]
  );

  const professorsToPrint = useMemo(() => {
    const activeIds = new Set(entitySemesterSessions.map((s) => s.professorId).filter(Boolean));
    const list = state.professors.filter((p) => activeIds.has(p.id));
    if (selectedProfFilter !== 'all') {
      return state.professors.filter((p) => p.id === selectedProfFilter);
    }
    return list;
  }, [state.professors, entitySemesterSessions, selectedProfFilter]);

  const roomsToPrint = useMemo(() => {
    const activeIds = new Set(entitySemesterSessions.map((s) => s.roomId).filter(Boolean));
    return state.rooms.filter((r) => {
      if (selectedBuildingFilter !== 'all' && r.building !== selectedBuildingFilter) return false;
      if (selectedRoomFilter !== 'all') return r.id === selectedRoomFilter;
      return activeIds.has(r.id);
    });
  }, [state.rooms, entitySemesterSessions, selectedBuildingFilter, selectedRoomFilter]);

  const getParticipatingGroupLabel = (ses: ScheduledSession, allSemSessions: ScheduledSession[]) => {
    const siblings = ses.sharedOfferKey
      ? allSemSessions.filter(
          (x) =>
            x.sharedOfferKey === ses.sharedOfferKey &&
            x.day === ses.day &&
            x.slotId === ses.slotId
        )
      : [ses];
    const labels = Array.from(
      new Set(
        siblings.map((x) => {
          const c = courseMap.get(x.courseId);
          const d = c ? degreeMap.get(c.degreeId) : undefined;
          if (!c) return x.courseId;
          return `${c.label}${d ? ` (${d.code})` : ''}`;
        })
      )
    );
    return labels.join(' + ');
  };

  const getSessionPeriodNote = (ses: ScheduledSession): string | null => {
    if (!ses.periodId) return null;
    const c = courseMap.get(ses.courseId);
    const wp = c?.semesters[ses.semesterId]?.weekPeriods?.find((p) => p.id === ses.periodId);
    return wp ? wp.weeksLabel : null;
  };

  const s1Courses = degreeCourses.filter((c) => c.semesters.S1.enabled);
  const s2Courses = degreeCourses.filter((c) => c.semesters.S2.enabled);

  // Audit critical errors affecting this degree before printing official PDF
  const degreeErrors = useMemo(() => {
    const degCourseIds = new Set(degreeCourses.map((c) => c.id));
    const degSessionIds = new Set(
      state.sessions.filter((s) => degCourseIds.has(s.courseId)).map((s) => s.id)
    );
    return detectConflicts(state).filter((c) => {
      if (c.severity !== 'error') return false;
      if (scope !== 'full' && c.semesterId !== scope) return false;
      if (c.courseId && degCourseIds.has(c.courseId)) return true;
      return c.sessionIds.some((id) => degSessionIds.has(id));
    });
  }, [state, degreeCourses, scope]);

  // Conservative faculty-wide check because conflicts may involve other degrees.
  const independentReports=useMemo(()=>(pdfMode!=='degree'?[entitySemester]:scope==='full'?(['S1','S2'] as const):[scope]).map(s=>({semester:s,...validateScheduleIndependently(state,s)})),[state,scope,pdfMode,entitySemester]);
  const independentErrors=independentReports.reduce((n,r)=>n+r.violations.length,0);
  const entityErrors=useMemo(()=>pdfMode==='degree'?0:detectConflicts(state,entitySemester).filter(c=>c.severity==='error').length,[state,pdfMode,entitySemester]);
  const publication=useMemo(()=>assessPublication(state,pdfMode!=='degree'?[entitySemester]:scope==='full'?['S1','S2']:[scope]),[state,scope,pdfMode,entitySemester]);
  const printBlocked=!publication.canDistributeSchedule || independentErrors>0 || (pdfMode==='degree'?degreeErrors.length>0:entityErrors>0);

  const pagesToRender: { course: CourseGroup; semesterId: SemesterId }[] = [];
  if (scope === 'full' || scope === 'S1') {
    s1Courses.forEach((c) => pagesToRender.push({ course: c, semesterId: 'S1' }));
  }
  if (scope === 'full' || scope === 'S2') {
    s2Courses.forEach((c) => pagesToRender.push({ course: c, semesterId: 'S2' }));
  }

  const getRoomHeading = (course: CourseGroup, semId: SemesterId) => {
    const semCfg = course.semesters[semId];
    if (semCfg.headerRoomLabel) return semCfg.headerRoomLabel;
    const defRoom = roomMap.get(semCfg.defaultRoomId);
    return defRoom ? `${defRoom.name} (${defRoom.building})` : '';
  };

  const renderCellText = (ses: ScheduledSession) => {
    const sub = subjectMap.get(ses.subjectId);
    const rm = roomMap.get(ses.roomId);
    if (!sub) return '';
    const parts = [sub.name];
    if (sub.roomNote) {
      parts.push(sub.roomNote);
    } else if (sub.requiredRoomType === 'informatica' || rm?.type === 'informatica') {
      parts.push('(aula informática)');
    }
    if (ses.kind === 'gran_grupo') parts.push('(Gran grupo)');
    if (ses.kind === 'desdoblado') parts.push('(Grupo desdoblado)');
    return parts.join(' ');
  };

  const renderPdfTable = (params: {
    key: string;
    title: string;
    subtitle?: string;
    roomHeading: string;
    days: DayId[];
    slotIds: string[];
    weeksLabel: string;
    weeksSubLabel?: string;
    hasParallel: boolean;
    parallelIds: string[];
    sessions: ScheduledSession[];
    footnote?: string;
    compact?: boolean;
  }) => {
    const activeSlots = state.config.timeSlots.filter((t) => params.slotIds.includes(t.id));
    const weeksValue = params.weeksLabel.replace(/^SEMANA\s+/i, '');
    const colSpanTotal = 2 + params.days.length * (params.hasParallel ? params.parallelIds.length : 1);
    const cellHeightClass = params.compact ? 'h-16' : 'h-24';

    return (
      <table
        key={params.key}
        className="print-table w-full border-collapse border border-slate-900 table-fixed text-center mt-3"
      >
        <thead>
          <tr>
            <th colSpan={colSpanTotal} className="border border-slate-900 py-1.5 px-3 bg-white">
              <div className="text-xs font-bold text-[#005A8C] underline underline-offset-2">
                {params.title}
              </div>
              {params.subtitle && (
                <div className="text-[10.5px] font-bold text-slate-900 mt-0.5">
                  {params.subtitle}
                </div>
              )}
              {params.roomHeading && (
                <div className="text-[11px] font-bold text-slate-950 mt-0.5">
                  {params.roomHeading}
                </div>
              )}
            </th>
          </tr>
          <tr>
            <th
              rowSpan={params.hasParallel ? 2 : 1}
              className="w-20 border border-slate-900 bg-white"
            />
            <th
              rowSpan={params.hasParallel ? 2 : 1}
              className="w-14 border border-slate-900 bg-white"
            />
            {params.days.map((day) => (
              <th
                key={day}
                colSpan={params.hasParallel ? params.parallelIds.length : 1}
                className="border border-slate-900 py-1 px-1 text-[10.5px] font-bold text-slate-950 bg-white"
              >
                {DAY_LABELS[day]}
              </th>
            ))}
          </tr>
          {params.hasParallel && (
            <tr>
              {params.days.map((day) =>
                params.parallelIds.map((rid) => (
                  <th
                    key={`${day}-${rid}`}
                    className="border border-slate-900 py-1 px-1 text-[10px] font-bold text-slate-900 bg-white"
                  >
                    {roomMap.get(rid)?.shortName ?? rid}
                  </th>
                ))
              )}
            </tr>
          )}
        </thead>
        <tbody>
          {activeSlots.map((slot, rowIdx) => (
            <tr key={`${params.key}-${slot.id}`}>
              {rowIdx === 0 && (
                <td
                  rowSpan={activeSlots.length}
                  className="border border-slate-900 px-1 py-3 text-[10px] font-semibold text-slate-900 align-middle bg-white"
                >
                  <div>SEMANA</div>
                  <div className="font-mono tabular-nums mt-0.5">{weeksValue}</div>
                  {params.weeksSubLabel && (
                    <div className="text-[8.5px] font-normal text-slate-700 leading-tight mt-1">
                      {params.weeksSubLabel}
                    </div>
                  )}
                </td>
              )}
              <td className="border border-slate-900 px-1 py-3 text-[10.5px] font-bold font-mono tabular-nums text-slate-950 align-middle bg-white">
                {slot.label}
              </td>
              {params.days.map((day) => {
                const cols = params.hasParallel ? params.parallelIds : [undefined];
                return cols.map((pRoomId) => {
                  const cellSes = params.sessions.filter((s) => {
                    if (s.day !== day || s.slotId !== slot.id) return false;
                    if (!params.hasParallel) return true;
                    return (s.parallelRoomId || s.roomId) === pRoomId;
                  });

                  if (cellSes.length === 0) {
                    return (
                      <td
                        key={`${day}-${pRoomId ?? 's'}-${slot.id}`}
                        className={`border border-slate-900 ${cellHeightClass} bg-white`}
                      />
                    );
                  }

                  if (cellSes.length === 1) {
                    const ses = cellSes[0];
                    const sub = subjectMap.get(ses.subjectId);
                    const pal = sub ? SUBJECT_COLORS[sub.color] : SUBJECT_COLORS.pearl;
                    const curProf = profMap.get(ses.professorId);

                    return (
                      <td
                        key={`${day}-${pRoomId ?? 's'}-${slot.id}`}
                        style={{ backgroundColor: pal.bg, color: pal.text }}
                        className={`border border-slate-900 px-1.5 py-2 align-middle ${cellHeightClass}`}
                      >
                        {showSubjectCodes && sub?.code && (
                          <div className="text-[8px] font-mono tabular-nums opacity-70 leading-none mb-0.5">
                            {sub.code}
                          </div>
                        )}
                        <div className="text-[9.5px] leading-snug font-medium uppercase">
                          {renderCellText(ses)}
                        </div>
                        {showProfessors && curProf && (
                          <div className="text-[8.5px] mt-0.5 opacity-80 font-normal normal-case">
                            {curProf.name}
                          </div>
                        )}
                      </td>
                    );
                  }

                  return (
                    <td
                      key={`${day}-${pRoomId ?? 's'}-${slot.id}`}
                      className={`border border-slate-900 p-0 align-stretch ${cellHeightClass}`}
                    >
                      <div className="h-full flex flex-col divide-y divide-slate-900">
                        {cellSes.map((ses) => {
                          const sub = subjectMap.get(ses.subjectId);
                          const itemPal = sub ? SUBJECT_COLORS[sub.color] : SUBJECT_COLORS.pearl;
                          const curProf = profMap.get(ses.professorId);
                          return (
                            <div
                              key={ses.id}
                              style={{ backgroundColor: itemPal.bg, color: itemPal.text }}
                              className="flex-1 px-1.5 py-1 flex flex-col justify-center"
                            >
                              {showSubjectCodes && sub?.code && (
                                <div className="text-[7.5px] font-mono tabular-nums opacity-70 leading-none mb-0.5">
                                  {sub.code}
                                </div>
                              )}
                              <div className="text-[9px] leading-tight font-medium uppercase">
                                {renderCellText(ses)}
                              </div>
                              {showProfessors && curProf && (
                                <div className="text-[8px] mt-0.5 opacity-80 font-normal normal-case">
                                  {curProf.name}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  );
                });
              })}
            </tr>
          ))}

          {params.footnote && (
            <tr>
              <td
                colSpan={colSpanTotal}
                className="border border-slate-900 px-4 py-1.5 text-[9.5px] text-slate-900 bg-white text-center"
              >
                {params.footnote}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    );
  };

  return (
    <div className="space-y-6">
      {/* Control Bar (Hidden when printing to PDF) */}
      <div className="no-print bg-white border border-slate-200 rounded-xl px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Volver al cuadrante
            </button>

            <div className="inline-flex flex-wrap items-center max-w-full p-1 bg-slate-100 rounded-lg" role="tablist">
              {(
                [
                  { id: 'degree', label: 'Por titulación / curso' },
                  { id: 'professor', label: 'Por docente' },
                  { id: 'room', label: 'Por aula (cartelería)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={pdfMode === m.id}
                  onClick={() => setPdfMode(m.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    pdfMode === m.id
                      ? 'bg-white text-[#005A8C] font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={printBlocked}
            onClick={() => { if(!printBlocked) window.print(); }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            {pdfMode === 'degree'
              ? 'Imprimir / Guardar borrador PDF'
              : pdfMode === 'professor'
              ? `Imprimir fichas docentes (${professorsToPrint.length})`
              : `Imprimir cartelería aulas (${roomsToPrint.length})`}
          </button>
        </div>

        {/* Mode-specific secondary filters */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          {pdfMode === 'degree' && (
            <>
              <select
                aria-label="Titulación para PDF"
                value={degree?.id ?? ''}
                onChange={(e) => setDegreeId(e.target.value)}
                className="max-w-full min-w-0 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg"
              >
                {state.degrees.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <div className="inline-flex flex-wrap items-center max-w-full p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'full', label: 'Documento completo (S1 + S2)' },
                    { id: 'S1', label: 'Solo 1er Semestre' },
                    { id: 'S2', label: 'Solo 2º Semestre' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      scope === opt.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer ml-1">
                <input
                  type="checkbox"
                  checked={showSubjectCodes}
                  onChange={(e) => setShowSubjectCodes(e.target.checked)}
                  className="rounded border-slate-300 text-[#005A8C]"
                />
                Incluir código ULPGC
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer ml-1">
                <input
                  type="checkbox"
                  checked={showProfessors}
                  onChange={(e) => setShowProfessors(e.target.checked)}
                  className="rounded border-slate-300 text-[#005A8C]"
                />
                Incluir nombre de docente
              </label>
            </>
          )}

          {pdfMode === 'professor' && (
            <>
              <div className="inline-flex flex-wrap items-center max-w-full p-1 bg-slate-100 rounded-lg">
                {(['S1', 'S2'] as const).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => setEntitySemester(sid)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      entitySemester === sid
                        ? 'bg-white text-[#005A8C] font-semibold shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {sid === 'S1' ? '1er Semestre' : '2º Semestre'}
                  </button>
                ))}
              </div>

              <select
                aria-label="Seleccionar docente para PDF"
                value={selectedProfFilter}
                onChange={(e) => setSelectedProfFilter(e.target.value)}
                className="max-w-full min-w-0 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg min-w-[260px]"
              >
                <option value="all">
                  Todos los docentes con clase en {entitySemester} (
                  {
                    state.professors.filter((p) =>
                      entitySemesterSessions.some((s) => s.professorId === p.id)
                    ).length
                  }
                  )
                </option>
                {state.professors.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.department}
                  </option>
                ))}
              </select>
            </>
          )}

          {pdfMode === 'room' && (
            <>
              <div className="inline-flex flex-wrap items-center max-w-full p-1 bg-slate-100 rounded-lg">
                {(['S1', 'S2'] as const).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => setEntitySemester(sid)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      entitySemester === sid
                        ? 'bg-white text-[#005A8C] font-semibold shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {sid === 'S1' ? '1er Semestre' : '2º Semestre'}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filtrar edificio para cartelería"
                value={selectedBuildingFilter}
                onChange={(e) => {
                  setSelectedBuildingFilter(e.target.value);
                  setSelectedRoomFilter('all');
                }}
                className="max-w-full min-w-0 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg"
              >
                <option value="all">Todos los edificios</option>
                {buildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              <select
                aria-label="Seleccionar aula para cartelería"
                value={selectedRoomFilter}
                onChange={(e) => setSelectedRoomFilter(e.target.value)}
                className="max-w-full min-w-0 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg min-w-[240px]"
              >
                <option value="all">Todas las aulas con uso ({roomsToPrint.length})</option>
                {state.rooms
                  .filter(
                    (r) =>
                      selectedBuildingFilter === 'all' || r.building === selectedBuildingFilter
                  )
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.building}
                    </option>
                  ))}
              </select>
            </>
          )}
        </div>
      </div>

      {/* Pre-Print Conflict Safety Banner */}
      {pdfMode === 'degree' && degreeErrors.length > 0 && (
        <div className="no-print bg-red-50 border border-red-200 rounded-xl px-5 py-3.5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-red-900">
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Atención: existen {degreeErrors.length}{' '}
                {degreeErrors.length === 1
                  ? 'conflicto crítico activo'
                  : 'conflictos críticos activos'}{' '}
                en esta titulación
              </p>
              <p className="text-red-800 mt-0.5">
                Se recomienda resolver los solapamientos en el cuadrante o en Conflictos antes de
                utilizar institucionalmente el borrador ({degreeErrors[0].title}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 text-xs font-semibold text-red-800 bg-white border border-red-300 rounded-lg hover:bg-red-100/60 whitespace-nowrap"
          >
            Revisar antes de publicar
          </button>
        </div>
      )}

      <div className="border border-slate-400 rounded-lg p-3 text-xs text-slate-800">
        <p className="font-bold">BORRADOR DE TRABAJO — SIN APROBACIÓN INSTITUCIONAL</p>
        <p>{printBlocked?'Impresión desde el gestor bloqueada. ':''}{publication.reason}</p>
        {independentReports.map(r=><p key={r.semester}>{r.semester} (Facultad): {r.violations.length} incumplimientos independientes; {r.unassignedProfessorSessions} sesiones sin docente; {r.estimatedAttendanceSessions} con matrícula estimada; {r.unknownAttendanceSessions} desconocida; {r.observedPeriodGroupsWithoutRequirement??0} grupos de periodo sin requisito.</p>)}
      </div>
      {/* Printable Institutional Pages */}
      {pdfMode === 'degree' && (
      <div className="space-y-8 print:space-y-0 overflow-x-auto print:overflow-visible" tabIndex={0} role="region" aria-label="Vista previa del documento">
        {/* PAGE 1: COVER (Only in full document mode) */}
        {scope === 'full' && degree && (
          <article className="print-page bg-white border border-slate-200 rounded-xl shadow-xs max-w-[210mm] mx-auto px-12 py-14 min-h-[260mm] flex flex-col">
            <InstitutionalHeader
              universityShort={state.config.universityShort}
              universityName={state.config.universityName}
              facultyAcronym={state.config.facultyAcronym}
              facultyName={state.config.facultyName}
            />

            <div className="flex-1 flex flex-col items-center justify-center text-center -mt-20 space-y-6">
              <h1 className="text-2xl font-bold tracking-wide text-slate-600 uppercase">
                {state.config.facultyName}
              </h1>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 uppercase">
                HORARIOS {degree.name}
              </h2>
              <p className="text-xl font-medium text-slate-900 font-mono tabular-nums">
                CURSO {state.config.academicYear}
              </p>
            </div>
          </article>
        )}

        {/* PAGE 2: INDEX (Only in full document mode) */}
        {scope === 'full' && degree && (
          <article className="print-page bg-white border border-slate-200 rounded-xl shadow-xs max-w-[210mm] mx-auto px-14 py-14 min-h-[260mm] flex flex-col">
            <InstitutionalHeader
              universityShort={state.config.universityShort}
              universityName={state.config.universityName}
              facultyAcronym={state.config.facultyAcronym}
              facultyName={state.config.facultyName}
            />

            <div className="mt-6 space-y-8">
              <h2 className="text-xl font-bold text-center text-slate-950 tracking-wide">
                ÍNDICE
              </h2>

              {s1Courses.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-slate-900">
                    <strong className="font-bold">{state.config.semesters.S1.name}</strong>{' '}
                    ({state.config.semesters.S1.dateRange})
                  </p>
                  {s1Courses.length > 8 ? (
                    <div className="space-y-4 pl-1">
                      {Array.from(new Set(s1Courses.map((c) => c.yearNumber))).map((yr) => (
                        <div key={`s1-yr-${yr}`} className="space-y-1">
                          <div className="text-xs font-bold text-slate-800 uppercase">
                            {YEAR_ORDINALS[yr] ?? `${yr}º`} DEL {degree.name}
                          </div>
                          <ul className="space-y-1 pl-3">
                            {s1Courses
                              .filter((c) => c.yearNumber === yr)
                              .map((c) => (
                                <li key={c.id}>
                                  <a
                                    href={`#pdf-${c.id}-S1`}
                                    className="text-xs font-bold text-[#005A8C] underline underline-offset-2"
                                  >
                                    {c.label}
                                  </a>
                                </li>
                              ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <ul className="space-y-1.5 pl-1">
                      {s1Courses.map((c) => (
                        <li key={c.id}>
                          <a
                            href={`#pdf-${c.id}-S1`}
                            className="text-sm font-bold text-[#005A8C] underline underline-offset-2"
                          >
                            {c.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {s2Courses.length > 0 && (
                <div className="space-y-3 pt-2">
                  <p className="text-sm text-slate-900">
                    <strong className="font-bold">{state.config.semesters.S2.name}</strong>{' '}
                    ({state.config.semesters.S2.dateRange})
                  </p>
                  {s2Courses.length > 8 ? (
                    <div className="space-y-4 pl-1">
                      {Array.from(new Set(s2Courses.map((c) => c.yearNumber))).map((yr) => (
                        <div key={`s2-yr-${yr}`} className="space-y-1">
                          <div className="text-xs font-bold text-slate-800 uppercase">
                            {YEAR_ORDINALS[yr] ?? `${yr}º`} DEL {degree.name}
                          </div>
                          <ul className="space-y-1 pl-3">
                            {s2Courses
                              .filter((c) => c.yearNumber === yr)
                              .map((c) => (
                                <li key={c.id}>
                                  <a
                                    href={`#pdf-${c.id}-S2`}
                                    className="text-xs font-bold text-[#005A8C] underline underline-offset-2"
                                  >
                                    {c.label}
                                  </a>
                                </li>
                              ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <ul className="space-y-1.5 pl-1">
                      {s2Courses.map((c) => (
                        <li key={c.id}>
                          <a
                            href={`#pdf-${c.id}-S2`}
                            className="text-sm font-bold text-[#005A8C] underline underline-offset-2"
                          >
                            {c.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </article>
        )}

        {/* COURSE SCHEDULE PAGES (Supports multi-period sub-tables faithfully!) */}
        {pagesToRender.map(({ course, semesterId }) => {
          const sem = state.config.semesters[semesterId];
          const semCfg = course.semesters[semesterId];
          const hasParallel = Boolean(
            semCfg.parallelRoomIds && semCfg.parallelRoomIds.length > 1
          );
          const parallelIds = hasParallel ? semCfg.parallelRoomIds! : [];
          const courseSessions = state.sessions.filter(
            (s) => s.courseId === course.id && s.semesterId === semesterId
          );
          const activeSlots = getCourseActiveTimeSlots(state, course, semesterId);
          const periods = semCfg.weekPeriods && semCfg.weekPeriods.length > 0
            ? semCfg.weekPeriods
            : null;

          return (
            <article
              key={`${course.id}-${semesterId}`}
              id={`pdf-${course.id}-${semesterId}`}
              className={`print-page ${
                hasParallel ? 'print-landscape max-w-[297mm]' : 'max-w-[210mm]'
              } bg-white border border-slate-200 rounded-xl shadow-xs mx-auto px-10 py-8`}
            >
              <InstitutionalHeader
                universityShort={state.config.universityShort}
                universityName={state.config.universityName}
                facultyAcronym={state.config.facultyAcronym}
                facultyName={state.config.facultyName}
              />

              <h3 className="text-center text-sm font-bold text-slate-950 mb-1.5">
                {sem.name} ({sem.dateRange})
              </h3>

              {semCfg.headerNote && (
                <p className="text-center text-xs font-bold text-slate-900 mb-2">
                  {semCfg.headerNote}
                </p>
              )}

              {periods ? (
                <div className="space-y-4">
                  {periods.map((wp: WeekPeriod, pIdx: number) => {
                    const periodSessions = courseSessions.filter((s) =>
                      s.periodId ? s.periodId === wp.id : pIdx === 0
                    );
                    return renderPdfTable({
                      key: wp.id,
                      title: wp.title ?? course.fullTitle,
                      roomHeading: wp.roomLabel ?? '',
                      days: wp.days,
                      slotIds: wp.slotIds,
                      weeksLabel: wp.weeksLabel,
                      weeksSubLabel: wp.weeksSubLabel,
                      hasParallel: false,
                      parallelIds: [],
                      sessions: periodSessions,
                      footnote: wp.footnote,
                      compact: periods.length >= 2,
                    });
                  })}
                  {semCfg.footnote && (
                    <p className="text-center text-[10px] text-slate-800 px-2 pt-1">
                      {semCfg.footnote}
                    </p>
                  )}
                </div>
              ) : (
                renderPdfTable({
                  key: `${course.id}-${semesterId}-main`,
                  title: course.fullTitle,
                  subtitle: course.subtitle,
                  roomHeading: getRoomHeading(course, semesterId),
                  days: semCfg.days,
                  slotIds: activeSlots.map((t) => t.id),
                  weeksLabel: semCfg.weeksLabel || sem.weeksLabel,
                  weeksSubLabel: semCfg.weeksSubLabel,
                  hasParallel,
                  parallelIds,
                  sessions: courseSessions,
                  footnote: semCfg.footnote,
                })
              )}

              {semCfg.postTableNote && (
                <p className="text-center text-xs font-bold text-slate-950 mt-4 px-4">
                  {semCfg.postTableNote}
                </p>
              )}
            </article>
          );
        })}
      </div>
      )}

      {/* Printable Institutional Pages: BY PROFESSOR */}
      {pdfMode === 'professor' && (
        <div className="space-y-8 print:space-y-0 overflow-x-auto print:overflow-visible" tabIndex={0} role="region" aria-label="Vista previa del documento">
          {professorsToPrint.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No hay sesiones asignadas para la selección de docentes en este semestre.
            </div>
          ) : (
            professorsToPrint.map((prof) => {
              const sem = state.config.semesters[entitySemester];
              const profRaw = entitySemesterSessions.filter((s) => s.professorId === prof.id);
              const profDedup = deduplicateSharedSessions(profRaw);
              const profHoursMap = getProfessorSemesterHoursMap(state, entitySemester);
              const usedHours = profHoursMap.get(prof.id) ?? 0;
              const activeDays = state.config.activeDays;
              const activeSlots = state.config.timeSlots;

              return (
                <article
                  key={`pdf-prof-${prof.id}`}
                  className="print-page print-landscape max-w-[297mm] bg-white border border-slate-200 rounded-xl shadow-xs mx-auto px-10 py-8"
                >
                  <InstitutionalHeader
                    universityShort={state.config.universityShort}
                    universityName={state.config.universityName}
                    facultyAcronym={state.config.facultyAcronym}
                    facultyName={state.config.facultyName}
                  />

                  <div className="text-center space-y-1 mb-4">
                    <h2 className="text-base font-extrabold text-slate-950 uppercase tracking-tight">
                      HORARIO DOCENTE — {prof.name}
                    </h2>
                    <p className="text-xs text-slate-700">
                      {prof.department} · <strong>{sem.name}</strong> ({sem.dateRange}) · Curso{' '}
                      <span className="font-mono tabular-nums">{state.config.academicYear}</span>
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-[#005A8C] font-semibold">
                      Carga semanal efectiva: {usedHours} h/sem ({profDedup.length} bloques)
                    </p>
                  </div>

                  <table className="print-table w-full border-collapse border border-slate-900 table-fixed text-center">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="w-16 border border-slate-900 py-1.5 text-[10.5px] font-bold font-mono text-slate-900">
                          HORA
                        </th>
                        {activeDays.map((day) => (
                          <th
                            key={day}
                            className="border border-slate-900 py-1.5 px-1 text-[10.5px] font-bold text-slate-950"
                          >
                            {DAY_LABELS[day]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {activeSlots.map((slot) => (
                        <tr key={`${prof.id}-${slot.id}`}>
                          <td className="border border-slate-900 px-1 py-2 text-[10.5px] font-bold font-mono tabular-nums text-slate-950 align-middle bg-white">
                            {slot.label}
                          </td>
                          {activeDays.map((day) => {
                            const cellSes = profDedup.filter(
                              (s) => s.day === day && s.slotId === slot.id
                            );
                            if (cellSes.length === 0) {
                              return (
                                <td
                                  key={`${day}-${slot.id}`}
                                  className="border border-slate-900 h-16 bg-white"
                                />
                              );
                            }
                            return (
                              <td
                                key={`${day}-${slot.id}`}
                                className="border border-slate-900 p-0 align-stretch h-16"
                              >
                                <div className="h-full flex flex-col divide-y divide-slate-900">
                                  {cellSes.map((ses) => {
                                    const sub = subjectMap.get(ses.subjectId);
                                    const pal = sub
                                      ? SUBJECT_COLORS[sub.color]
                                      : SUBJECT_COLORS.pearl;
                                    const rm = roomMap.get(ses.roomId);
                                    const grpLabel = getParticipatingGroupLabel(
                                      ses,
                                      entitySemesterSessions
                                    );
                                    const periodNote = getSessionPeriodNote(ses);
                                    return (
                                      <div
                                        key={ses.id}
                                        style={{ backgroundColor: pal.bg, color: pal.text }}
                                        className="flex-1 px-1.5 py-1 flex flex-col justify-center"
                                      >
                                        <div className="text-[9px] font-bold uppercase leading-tight">
                                          {sub?.name ?? ses.subjectId}
                                        </div>
                                        <div className="text-[8.5px] font-semibold mt-0.5 leading-tight">
                                          {grpLabel}
                                        </div>
                                        <div className="text-[8px] opacity-85 mt-0.5">
                                          {rm ? `${rm.name} (${rm.building})` : 'Sin aula'}
                                          {periodNote ? ` · ${periodNote}` : ''}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Printable Institutional Pages: BY ROOM (DOOR SIGNAGE / CARTELERÍA) */}
      {pdfMode === 'room' && (
        <div className="space-y-8 print:space-y-0 overflow-x-auto print:overflow-visible" tabIndex={0} role="region" aria-label="Vista previa del documento">
          {roomsToPrint.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No hay aulas con sesiones asignadas para los filtros seleccionados.
            </div>
          ) : (
            roomsToPrint.map((room) => {
              const sem = state.config.semesters[entitySemester];
              const roomRaw = entitySemesterSessions.filter((s) => s.roomId === room.id);
              const roomDedup = deduplicateSharedSessions(roomRaw);
              const activeDays = state.config.activeDays;
              const activeSlots = state.config.timeSlots;
              const roomHoursMap = getRoomSemesterHoursMap(state, entitySemester);
              const totalHours = roomHoursMap.get(room.id) ?? 0;
              const maxRoomHours =
                activeDays.length *
                activeSlots.reduce((acc, t) => acc + Math.max(1, t.endHour - t.startHour), 0);
              const occupancyPct =
                maxRoomHours > 0 ? Math.round((totalHours / maxRoomHours) * 100) : 0;

              return (
                <article
                  key={`pdf-room-${room.id}`}
                  className="print-page print-landscape max-w-[297mm] bg-white border border-slate-200 rounded-xl shadow-xs mx-auto px-10 py-8 flex flex-col justify-between"
                >
                  <div>
                    <InstitutionalHeader
                      universityShort={state.config.universityShort}
                      universityName={state.config.universityName}
                      facultyAcronym={state.config.facultyAcronym}
                      facultyName={state.config.facultyName}
                    />

                    {/* Door Signage Room Banner */}
                    <div className="border-2 border-[#005A8C] rounded-lg px-5 py-3 mb-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                      <div className="text-left">
                        <div className="text-xl font-extrabold text-[#005A8C] uppercase tracking-tight leading-none">
                          {room.name}
                        </div>
                        <div className="text-xs font-semibold text-slate-800 mt-1">
                          {room.building} · {ROOM_TYPE_LABELS[room.type]} · Capacidad{' '}
                          <span className="font-mono tabular-nums">{room.capacity}</span> plazas
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-bold text-slate-950 uppercase">
                          {sem.name} · CURSO {state.config.academicYear}
                        </div>
                        <div className="text-[11px] text-slate-700 mt-0.5">
                          {sem.dateRange} · Ocupación{' '}
                          <span className="font-mono tabular-nums font-bold text-[#005A8C]">
                            {totalHours} h/sem ({occupancyPct}%)
                          </span>
                        </div>
                      </div>
                    </div>

                    <table className="print-table w-full border-collapse border border-slate-900 table-fixed text-center">
                      <thead>
                        <tr className="bg-slate-50">
                          <th className="w-16 border border-slate-900 py-1.5 text-[10.5px] font-bold font-mono text-slate-900">
                            HORA
                          </th>
                          {activeDays.map((day) => (
                            <th
                              key={day}
                              className="border border-slate-900 py-1.5 px-1 text-[10.5px] font-bold text-slate-950"
                            >
                              {DAY_LABELS[day]}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {activeSlots.map((slot) => (
                          <tr key={`${room.id}-${slot.id}`}>
                            <td className="border border-slate-900 px-1 py-2 text-[10.5px] font-bold font-mono tabular-nums text-slate-950 align-middle bg-white">
                              {slot.label}
                            </td>
                            {activeDays.map((day) => {
                              const cellSes = roomDedup.filter(
                                (s) => s.day === day && s.slotId === slot.id
                              );
                              if (cellSes.length === 0) {
                                return (
                                  <td
                                    key={`${day}-${slot.id}`}
                                    className="border border-slate-900 h-16 bg-white"
                                  />
                                );
                              }
                              return (
                                <td
                                  key={`${day}-${slot.id}`}
                                  className="border border-slate-900 p-0 align-stretch h-16"
                                >
                                  <div className="h-full flex flex-col divide-y divide-slate-900">
                                    {cellSes.map((ses) => {
                                      const sub = subjectMap.get(ses.subjectId);
                                      const pal = sub
                                        ? SUBJECT_COLORS[sub.color]
                                        : SUBJECT_COLORS.pearl;
                                      const prof = profMap.get(ses.professorId);
                                      const grpLabel = getParticipatingGroupLabel(
                                        ses,
                                        entitySemesterSessions
                                      );
                                      const periodNote = getSessionPeriodNote(ses);
                                      return (
                                        <div
                                          key={ses.id}
                                          style={{ backgroundColor: pal.bg, color: pal.text }}
                                          className="flex-1 px-1.5 py-1 flex flex-col justify-center"
                                        >
                                          <div className="text-[9px] font-bold uppercase leading-tight">
                                            {sub?.name ?? ses.subjectId}
                                          </div>
                                          <div className="text-[8.5px] font-semibold mt-0.5 leading-tight">
                                            {grpLabel}
                                          </div>
                                          <div className="text-[8px] opacity-85 mt-0.5">
                                            {prof?.name ?? 'Docente por asignar'}
                                            {periodNote ? ` · ${periodNote}` : ''}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <p className="text-center text-[9.5px] text-slate-500 mt-4">
                    Cartelería oficial de ocupación de aulas · {state.config.facultyName} ·{' '}
                    {state.config.universityName}
                  </p>
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
