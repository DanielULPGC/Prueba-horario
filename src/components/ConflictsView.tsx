import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  Wand2,
} from 'lucide-react';
import {
  AppState,
  ConflictItem,
  DAY_LABELS,
  ScheduledSession,
  SemesterId,
} from '../types/schedule';
import {
  computeScheduleMetrics,
  deduplicateSharedSessions,
  getProfessorSemesterHoursMap,
  getRoomSemesterHoursMap,
  getSuggestedFreeSlots,
} from '../engine/conflictDetector';
import { exportAuditReportExcel, exportAuditReportHtml } from '../utils/excelCsv';

interface ConflictsViewProps {
  state: AppState;
  conflicts: ConflictItem[];
  onJumpToCourse: (semesterId: SemesterId, degreeId: string, courseId: string) => void;
  onUpdateSession: (session: ScheduledSession) => void;
  onOpenScenarios: () => void;
  onNotify: (msg: string) => void;
}

export const ConflictsView: React.FC<ConflictsViewProps> = ({
  state,
  conflicts,
  onJumpToCourse,
  onUpdateSession,
  onOpenScenarios,
  onNotify,
}) => {
  const [semFilter, setSemFilter] = useState<'all' | SemesterId>('all');
  const [sevFilter, setSevFilter] = useState<'all' | 'error' | 'warning'>('all');

  const filtered = useMemo(() => {
    return conflicts.filter((c) => {
      if (semFilter !== 'all' && c.semesterId !== semFilter) return false;
      if (sevFilter !== 'all' && c.severity !== sevFilter) return false;
      return true;
    });
  }, [conflicts, semFilter, sevFilter]);

  const describe = (c: (typeof conflicts)[number]) => {
    const rows = c.sessionIds.flatMap((id) => state.sessions.filter((s) => s.id === id));
    const uniq = (list: (string | undefined)[]) => [...new Set(list.filter(Boolean))] as string[];
    return {
      // Algunos nombres repiten el grupo como prefijo («1ºC …»), que ya figura en la línea siguiente.
      subjects: uniq(rows.map((s) => state.subjects.find((x) => x.id === s.subjectId)?.name.replace(/^\d\s?[.ºª]+\s?[A-Z]\s+/, ''))).join(' / '),
      groups: uniq(rows.map((s) => state.courses.find((x) => x.id === s.courseId)?.fullTitle)).join(' + '),
      when: uniq(rows.map((s) => `${DAY_LABELS[s.day]} ${s.slotId}`)).join(', '),
      room: state.rooms.find((r) => r.id === (c.roomId ?? rows[0]?.roomId))?.name ?? '',
    };
  };
  // Los avisos que comparten causa (misma aula y mismo recuento) se presentan juntos.
  const grouped = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const c of filtered) {
      const key = [c.severity, c.type, c.semesterId, c.roomId ?? c.id, c.detail].join('|');
      map.set(key, [...(map.get(key) ?? []), c]);
    }
    return [...map.entries()];
  }, [filtered]);

  const renderConflict = (c: (typeof conflicts)[number]) => {
            const firstSes = c.sessionIds[0]
              ? state.sessions.find((s) => s.id === c.sessionIds[0])
              : undefined;
            const lastSes = c.sessionIds[c.sessionIds.length - 1]
              ? state.sessions.find((s) => s.id === c.sessionIds[c.sessionIds.length - 1])
              : undefined;
            const targetCourse = state.courses.find(
              (crs) => crs.id === (c.courseId || firstSes?.courseId)
            );
            const canAutoFix = Boolean(
              lastSes &&
                c.severity === 'error' &&
                state.subjects.find((s) => s.id === lastSes.subjectId) &&
                getSuggestedFreeSlots(
                  state,
                  state.subjects.find((s) => s.id === lastSes.subjectId)!,
                  lastSes.id
                ).length > 0
            );

            return (
              <div
                key={c.id}
                className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/60"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs">
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 ${
                        c.severity === 'error' ? 'text-red-600' : 'text-amber-600'
                      }`}
                    />
                    <span
                      className={`font-bold ${
                        c.severity === 'error' ? 'text-red-800' : 'text-amber-800'
                      }`}
                    >
                      {c.severity === 'error' ? 'Error' : 'Aviso'}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-semibold text-slate-900">{c.title}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-mono text-slate-500">
                      {c.semesterId}
                      {c.day ? ` · ${DAY_LABELS[c.day]}` : ''}
                      {c.slotId ? ` ${c.slotId}` : ''}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 pl-6">{describe(c).subjects}</p>
                  <p className="text-xs text-slate-700 pl-6">{[describe(c).groups, describe(c).when, describe(c).room].filter(Boolean).join(' · ')}</p>
                  <p className="text-xs text-slate-600 pl-6">{c.detail}</p>
                </div>

                <div className="flex items-center gap-2 pl-6 sm:pl-0">
                  {canAutoFix && (
                    <button
                      type="button"
                      onClick={() => handleQuickMove(c)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] transition-colors whitespace-nowrap"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      Reubicar en hueco libre
                    </button>
                  )}
                  {targetCourse && (
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToCourse(c.semesterId, targetCourse.degreeId, targetCourse.id)
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                    >
                      Ver en cuadrante
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
  };

  const errorCount = conflicts.filter((c) => c.severity === 'error').length;
  const warningCount = conflicts.filter((c) => c.severity === 'warning').length;

  const analyticsSemester: SemesterId = semFilter === 'S2' ? 'S2' : 'S1';

  const facultyAnalytics = useMemo(() => {
    const semSessions = state.sessions.filter((s) => s.semesterId === analyticsSemester);
    const maxRoomHours = state.config.activeDays.length * state.config.timeSlots.reduce((n,t)=>n+t.endHour-t.startHour,0);

    const byRoom = new Map<string, ScheduledSession[]>();
    const byProf = new Map<string, ScheduledSession[]>();
    for (const s of semSessions) {
      const rl = byRoom.get(s.roomId) ?? [];
      rl.push(s);
      byRoom.set(s.roomId, rl);
      if (s.professorId) {
        const pl = byProf.get(s.professorId) ?? [];
        pl.push(s);
        byProf.set(s.professorId, pl);
      }
    }

    const roomHoursMap = getRoomSemesterHoursMap(state, analyticsSemester);
    const roomStats = state.rooms
      .map((r) => {
        const hrs = roomHoursMap.get(r.id) ?? 0;
        const pct = maxRoomHours > 0 ? Math.round((hrs / maxRoomHours) * 100) : 0;
        return { room: r, hours: hrs, pct };
      })
      .sort((a, b) => b.hours - a.hours);

    const profHoursMap = getProfessorSemesterHoursMap(state, analyticsSemester);
    const profStats = state.professors
      .map((p) => {
        const hrs = profHoursMap.get(p.id) ?? 0;
        const ratio = p.maxWeeklyHours > 0 ? Math.round((hrs / p.maxWeeklyHours) * 100) : 0;
        return { prof: p, hours: hrs, ratio };
      })
      .sort((a, b) => b.ratio - a.ratio || b.hours - a.hours);

    const activeProfs = profStats.filter((p) => p.hours > 0);
    const avgProfHours =
      activeProfs.length > 0
        ? (activeProfs.reduce((acc, p) => acc + p.hours, 0) / activeProfs.length).toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1})
        : '0.0';

    const metrics = computeScheduleMetrics(state, analyticsSemester);

    return {
      totalPhysicalBlocks: deduplicateSharedSessions(semSessions).length,
      topRooms: roomStats.slice(0, 6),
      topProfs: profStats.slice(0, 6),
      activeRoomsCount: roomStats.filter((r) => r.hours > 0).length,
      avgProfHours,
      metrics,
    };
  }, [state, analyticsSemester]);

  const handleQuickMove = (conflict: ConflictItem) => {
    const targetId = conflict.sessionIds[conflict.sessionIds.length - 1];
    if (!targetId) return;
    const ses = state.sessions.find((s) => s.id === targetId);
    if (!ses) return;
    const sub = state.subjects.find((s) => s.id === ses.subjectId);
    if (!sub) return;

    const suggestions = getSuggestedFreeSlots(state, sub, ses.id);
    if (suggestions.length === 0) return;
    const best = suggestions[0];
    onUpdateSession({
      ...ses,
      day: best.day,
      slotId: best.slotId,
      roomId: best.roomId,
      parallelRoomId: best.parallelRoomId ?? ses.parallelRoomId,
    });
  };

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-bold text-slate-900 text-sm">Auditoría de facultad</span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-mono tabular-nums text-red-700">{errorCount}</strong> errores
            críticos
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-mono tabular-nums text-amber-700">{warningCount}</strong> avisos
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenScenarios}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <GitCompareArrows className="w-3.5 h-3.5 text-[#005A8C]" />
            Comparar A/B
          </button>
          <button
            type="button"
            onClick={async () => {
              try { await exportAuditReportExcel(state, analyticsSemester); onNotify(`Informe de auditoría Excel (${analyticsSemester}) descargado.`); } catch(e) { onNotify(`No se pudo exportar: ${e instanceof Error?e.message:String(e)}`); }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Informe Excel ({analyticsSemester})
          </button>
          <button
            type="button"
            onClick={() => {
              try { exportAuditReportHtml(state, analyticsSemester); onNotify(`Informe técnico imprimible (${analyticsSemester}) descargado.`); } catch(e) { onNotify(`No se pudo exportar: ${e instanceof Error?e.message:String(e)}`); }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Informe imprimible
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { id: 'all', label: 'Ambos semestres' },
              { id: 'S1', label: '1.er semestre' },
              { id: 'S2', label: '2.º semestre' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSemFilter(opt.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                semFilter === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { id: 'all', label: 'Todo' },
              { id: 'error', label: 'Errores' },
              { id: 'warning', label: 'Avisos' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSevFilter(opt.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                sevFilter === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2.5">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
          <h3 className="text-base font-bold text-slate-900">
            Sin incidencias detectadas
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Todas las sesiones cumplen con cero solapamientos de aulas, cursos y docentes en toda la
            facultad y respetan la disponibilidad configurada.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {grouped.map(([key, items]) => {
            if (items.length === 1) return renderConflict(items[0]);
            const c = items[0];
            return (
              <details key={key}>
                <summary className="cursor-pointer px-5 py-4 text-xs hover:bg-slate-50">
                  <span className={`font-bold ${c.severity === 'error' ? 'text-red-800' : 'text-amber-800'}`}>{c.severity === 'error' ? 'Error' : 'Aviso'}</span>{' '}
                  <span className="font-semibold text-slate-900">{c.title} en {describe(c).room}: {items.length} casos</span>{' '}
                  <span className="text-slate-600">({c.semesterId === 'S1' ? '1.er' : '2.º'} semestre). {c.detail}</span>
                </summary>
                <div className="divide-y divide-slate-100 border-t border-slate-100 pl-4">{items.map(renderConflict)}</div>
              </details>
            );
          })}
        </div>
      )}

      {/* Faculty Utilization & Workload Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Aulas con mayor ocupación ({analyticsSemester})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                <span className="font-mono tabular-nums font-semibold text-slate-700">
                  {facultyAnalytics.activeRoomsCount}/{state.rooms.length}
                </span>{' '}
                aulas en uso ·{' '}
                <span className="font-mono tabular-nums font-semibold text-slate-700">
                  {facultyAnalytics.totalPhysicalBlocks}
                </span>{' '}
                clases semanales en aula
              </p>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              Huecos (mañana/tarde):{' '}
              <strong className="font-mono tabular-nums text-slate-800">
                {facultyAnalytics.metrics.morningStudentGaps ?? facultyAnalytics.metrics.studentGaps}/
                {facultyAnalytics.metrics.afternoonStudentGaps ?? 0}
              </strong>{' '}
              · Cambios de edificio:{' '}
              <strong className="font-mono tabular-nums text-slate-800">
                {facultyAnalytics.metrics.studentBuildingSwitches}
              </strong>
            </div>
          </div>

          <div className="space-y-2.5">
            {facultyAnalytics.topRooms.map(({ room, hours, pct }) => (
              <div key={room.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800 truncate">
                    {room.name}{' '}
                    <span className="text-slate-500 font-normal">· {room.building}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-700 shrink-0 ml-2">
                    {hours} h ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#005A8C] rounded-full transition-all"
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Equilibrio de carga docente ({analyticsSemester})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Media de docencia asignada:{' '}
                <span className="font-mono tabular-nums font-semibold text-slate-700">
                  {facultyAnalytics.avgProfHours} h/semana
                </span>{' '}
                por docente activo · Sobrecargados:{' '}
                <span className="font-mono tabular-nums font-semibold text-slate-700">
                  {facultyAnalytics.metrics.overloadedProfessors ?? 0}
                </span>
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {state.professors.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No hay profesorado registrado en el catálogo. Cuando se añadan docentes reales y se
                asignen a las asignaturas, aquí aparecerá el reparto de carga semanal.
              </p>
            ) : (
              facultyAnalytics.topProfs.map(({ prof, hours, ratio }) => (
                <div key={prof.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 truncate">
                      {prof.name}{' '}
                      <span className="text-slate-500 font-normal">· {prof.department}</span>
                    </span>
                    <span
                      className={`font-mono tabular-nums shrink-0 ml-2 ${
                        ratio > 100 ? 'text-red-700 font-bold' : 'text-slate-700'
                      }`}
                    >
                      {hours} / {prof.maxWeeklyHours} h
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        ratio > 100 ? 'bg-red-600' : ratio >= 85 ? 'bg-amber-500' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(100, ratio)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
