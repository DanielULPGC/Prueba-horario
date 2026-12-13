import React, { useState } from 'react';
import { GenerationDraftPanel } from './GenerationDraftPanel';
import type { GenerationDraft } from '../engine/generationDraft';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppState,
  GenerationOptions,
  GenerationReport,
  SemesterId,
  SolverProgress, PriorityProfile } from '../types/schedule';
import { Dialog } from './Dialog';

interface AutoGenerateModalProps {
  state: AppState;
  semesterId: SemesterId;
  degreeId: string;
  courseId: string;
  lastReport: GenerationReport | null;
  draft: GenerationDraft | null;
  onApplyDraft: () => void;
  onNavigate: (section: 'subjects'|'rooms'|'data'|'degrees')=>void;
  isRunning?: boolean;
  progress?: SolverProgress | null;
  canUndo: boolean;
  onRun: (options: GenerationOptions, excludedRoomIds: string[]) => void;
  reservationCounts: Record<SemesterId, number>;
  onCancel?: () => void;
  onClearScope: (
    scope: 'course' | 'degree' | 'faculty',
    semesterId: SemesterId,
    degreeId: string,
    courseId: string,
    keepLocked: boolean
  ) => void;
  onUndo: () => void;
  onClose: () => void;
}

export const AutoGenerateModal: React.FC<AutoGenerateModalProps> = ({
  state,
  semesterId,
  degreeId,
  courseId,
  lastReport,
  draft, onApplyDraft, onNavigate,
  reservationCounts,
  isRunning = false,
  progress = null,
  canUndo,
  onRun,
  onCancel,
  onClearScope,
  onUndo,
  onClose,
}) => {
  const [scope, setScope] = useState<'course' | 'degree' | 'faculty'>('course');
  const [targetSemester, setTargetSemester] = useState<SemesterId>(semesterId);
  const [respectLocked, setRespectLocked] = useState(true);
  const [avoidSameDayRepeat, setAvoidSameDayRepeat] = useState(true);
  const [preferDefaultRoom, setPreferDefaultRoom] = useState(true);
  const [respectProfessorPreferences, setRespectProfessorPreferences] = useState(true);
  const [minimizeBuildingSwitches, setMinimizeBuildingSwitches] = useState(true);
  const [enforceRoomCapacity, setEnforceRoomCapacity] = useState(true);
  const [enforceProfessorMaxHours, setEnforceProfessorMaxHours] = useState(true);
  const [optimizeLocalSearch, setOptimizeLocalSearch] = useState(true);
  const [syncLinkedGroups, setSyncLinkedGroups] = useState(true);
  const [useMultiStart, setUseMultiStart] = useState(false);
  const [seed, setSeed] = useState(1);
  const [priority, setPriority] = useState<'' | PriorityProfile>('');
  const [excludedRooms, setExcludedRooms] = useState<string[]>([]);

  const activeDegree = state.degrees.find((d) => d.id === degreeId);
  const activeCourse = state.courses.find((c) => c.id === courseId);

  const runWithSeed = (nextSeed: number) => {
    if (isRunning) return;
    setSeed(nextSeed);
    onRun({
      scope,
      semesterId: targetSemester,
      degreeId,
      courseId,
      respectLocked,
      avoidSameDayRepeat,
      preferDefaultRoom,
      respectProfessorPreferences,
      minimizeBuildingSwitches,
      enforceRoomCapacity,
      enforceProfessorMaxHours,
      optimizeLocalSearch,
      syncLinkedGroups,
      multiStartRuns: useMultiStart ? 3 : 1,
      ...(priority ? { priorityProfile: priority } : {}),
      seed: nextSeed,
    }, excludedRooms.filter((id) => state.rooms.some((r) => r.id === id)));
  };

  return (
    <Dialog onClose={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
      <div
        className="w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
        aria-label="Generador automático de horarios"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Optimizador automático de horarios
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Genera, compara y revisa una propuesta antes de modificar el horario.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRunning}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Ámbito de generación
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'course',
                    title: 'Solo este curso',
                    desc: activeCourse?.label ?? 'Curso actual',
                  },
                  {
                    id: 'degree',
                    title: 'Toda la titulación',
                    desc: activeDegree?.shortName ?? 'Grado actual',
                  },
                  {
                    id: 'faculty',
                    title: 'Toda la facultad',
                    desc: `${state.degrees.length} titulaciones`,
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setScope(item.id)}
                  className={`p-3 rounded-lg border text-left transition-colors disabled:opacity-60 ${
                    scope === item.id
                      ? 'border-[#005A8C] bg-[#005A8C]/5'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5 truncate">{item.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-slate-700">Semestre objetivo</span>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              {(['S1', 'S2'] as const).map((sid) => (
                <button
                  key={sid}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setTargetSemester(sid)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-60 ${
                    targetSemester === sid
                      ? 'bg-white text-[#005A8C] shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sid === 'S1' ? '1.er semestre' : '2.º semestre'}
                </button>
              ))}
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl p-3 space-y-2">
            <h3 className="text-xs font-bold text-slate-900">Modo de planificación</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button type="button" disabled={isRunning} aria-pressed={enforceRoomCapacity} onClick={()=>{setEnforceRoomCapacity(true);setEnforceProfessorMaxHours(true);}} className={`p-3 text-left rounded-lg border text-xs ${enforceRoomCapacity?'border-[#005A8C] bg-[#005A8C]/5':'border-slate-200'}`}><strong>Horario con restricciones</strong><span className="block mt-1 text-slate-600">Exige aforo durante la búsqueda. Solo se puede aplicar si supera todos los controles.</span></button>
              <button type="button" disabled={isRunning} aria-pressed={!enforceRoomCapacity} onClick={()=>{setEnforceRoomCapacity(false);setEnforceProfessorMaxHours(true);}} className={`p-3 text-left rounded-lg border text-xs ${!enforceRoomCapacity?'border-amber-500 bg-amber-50':'border-slate-200'}`}><strong>Explorar distribución</strong><span className="block mt-1 text-slate-600">Busca sin limitar el aforo; muestra después los incumplimientos. Solo borrador.</span></button>
            </div>
          </div>
          {reservationCounts[targetSemester] > 0 && (
            <p className="text-xs text-slate-700">
              Reservas anotadas en este semestre: {reservationCounts[targetSemester]}. El generador no coloca clases encima de ellas.
            </p>
          )}

          <details className="pt-2 border-t border-slate-200">
            <summary className="cursor-pointer text-xs font-semibold text-slate-700">
              Aulas que no se pueden usar{excludedRooms.length ? ` (${excludedRooms.length})` : ''}
            </summary>
            <p className="mt-2 text-[11px] text-slate-600">
              Marca las que estén en obras o no disponibles. Afecta a las clases que se vuelvan a colocar, no a las fijadas ni a las que quedan fuera del ámbito.
            </p>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-48 overflow-y-auto">
              {state.rooms.map((room) => (
                <label key={room.id} className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    disabled={isRunning}
                    checked={excludedRooms.includes(room.id)}
                    onChange={(e) => setExcludedRooms((list) => e.target.checked ? [...list, room.id] : list.filter((id) => id !== room.id))}
                  />
                  <span>{room.name}</span>
                </label>
              ))}
            </div>
          </details>

          <label className="block text-xs font-semibold text-slate-700 pt-2 border-t border-slate-200">
            Qué priorizar
            <select value={priority} onChange={(e) => setPriority(e.target.value as '' | PriorityProfile)} className="block w-full mt-1 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal">
              <option value="">Sin preferencia</option>
              <option value="students">Alumnado: menos huecos y cambios de edificio</option>
              <option value="teachers">Profesorado: franjas preferentes</option>
              <option value="rooms">Aulas: respetar el aula habitual</option>
            </select>
          </label>

          <details className="space-y-2.5 pt-2 border-t border-slate-200">
            <summary className="cursor-pointer text-xs font-semibold text-slate-700">Opciones avanzadas</summary>
            <p className="text-xs font-semibold text-slate-700">
              Criterios de planificación
            </p>
            <p className="text-[11px] text-slate-500">
              Se comprueban solapamientos, disponibilidad, clases compartidas y cobertura. Si desactivas el aforo o la carga máxima, la propuesta será solo exploratoria y no se podrá aplicar.
            </p>

            {[
              {
                checked: respectLocked,
                onChange: setRespectLocked,
                label: 'Mantener bloques fijados manualmente (candado)',
              },
              {
                checked: optimizeLocalSearch,
                onChange: setOptimizeLocalSearch,
                label: 'Optimización global en fase 2 (reubicación e intercambio evitando huecos mañana/tarde)',
              },
              {
                checked: enforceProfessorMaxHours,
                onChange: setEnforceProfessorMaxHours,
                label: 'Respetar límite máximo de horas semanales del profesorado',
              },
              {
                checked: minimizeBuildingSwitches,
                onChange: setMinimizeBuildingSwitches,
                label: 'Minimizar cambios de edificio consecutivos (Aulario Obelisco ↔ Edificio FCEDU)',
              },
              {
                checked: avoidSameDayRepeat,
                onChange: setAvoidSameDayRepeat,
                label: 'Evitar dos bloques de la misma asignatura el mismo día (salvo desdobles)',
              },
              {
                checked: preferDefaultRoom,
                onChange: setPreferDefaultRoom,
                label: 'Priorizar aula base y estabilidad de aula por asignatura',
              },
              {
                checked: respectProfessorPreferences,
                onChange: setRespectProfessorPreferences,
                label: 'Priorizar franjas preferentes del profesorado',
              },
              {
                checked: syncLinkedGroups,
                onChange: setSyncLinkedGroups,
                label: 'Arrastrar y sincronizar grupos vinculados al regenerar un curso o grado (Doble Grado / optativas compartidas)',
              },
              {
                checked: useMultiStart,
                onChange: setUseMultiStart,
                label: 'Multi-arranque automático (ejecuta 3 semillas y prioriza restricciones, cobertura y calidad)',
              },
            ].map((rule, idx) => (
              <label
                key={idx}
                className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700"
              >
                <input
                  type="checkbox"
                  disabled={isRunning}
                  checked={rule.checked}
                  onChange={(e) => rule.onChange(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#005A8C] focus:ring-[#005A8C]"
                />
                <span>{rule.label}</span>
              </label>
            ))}
          </details>

          {isRunning && (
            <div className="p-4 rounded-lg border border-[#005A8C]/30 bg-[#005A8C]/5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#005A8C]">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>{progress?.message ?? 'Calculando horario óptimo en segundo plano...'}</span>
                </div>
                <span className="text-xs font-mono tabular-nums font-semibold text-[#005A8C]">
                  {progress?.percent ?? 10}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#005A8C] transition-all duration-200"
                  style={{ width: `${Math.max(6, Math.min(100, progress?.percent ?? 10))}%` }}
                />
              </div>
              {progress && (progress.nodesVisited !== undefined || progress.improvements !== undefined) && (
                <div className="text-[11px] text-slate-600 flex items-center gap-3 font-mono tabular-nums">
                  {progress.nodesVisited !== undefined && (
                    <span>Nodos CSP: {progress.nodesVisited}</span>
                  )}
                  {progress.improvements !== undefined && (
                    <span>Mejoras locales: {progress.improvements}</span>
                  )}
                  {progress.bestPenalty !== undefined && (
                    <span>Penalización: {progress.bestPenalty}</span>
                  )}
                </div>
              )}
            </div>
          )}

          {!isRunning && draft && <GenerationDraftPanel draft={draft} current={state} onApply={onApplyDraft} onNavigate={onNavigate}/> }

          {!isRunning && lastReport && (
            <details
              className={`p-4 rounded-lg border space-y-2.5 ${
                draft?.base === state && draft.reasons.length === 0
                  ? 'border-emerald-200 bg-emerald-50/60'
                  : 'border-amber-200 bg-amber-50/60'
              }`}
            >
              <summary className="cursor-pointer text-xs font-semibold text-slate-900">Detalle del cálculo y comprobaciones</summary>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  {draft?.base === state && draft.reasons.length === 0 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  )}
                  <span>Resultado: {lastReport.scopeLabel}</span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {lastReport.durationMs} ms · Semilla #{lastReport.seedUsed ?? 1}
                </span>
              </div>

              <div className="text-xs text-slate-700 flex flex-wrap gap-x-3 gap-y-1">
                <span>
                  Colocados:{' '}
                  <strong className="font-mono tabular-nums">
                    {lastReport.totalPlaced}/{lastReport.totalRequested}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Mejoras fase 2:{' '}
                  <strong className="font-mono tabular-nums">
                    {lastReport.localSearchImprovements ?? 0}
                  </strong>
                </span>
                {(lastReport.repairMoves ?? 0) > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Reparaciones cadena:{' '}
                      <strong className="font-mono tabular-nums">{lastReport.repairMoves}</strong>
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>
                  Errores según configuración de búsqueda:{' '}
                  <strong className="font-mono tabular-nums">{lastReport.remainingErrors}</strong>
                </span>
              </div>

              {lastReport.metricsAfter && (
                <div className="pt-2 border-t border-slate-200/80 text-[11px] text-slate-700 flex flex-wrap gap-x-3 gap-y-1">
                  <span>
                    Huecos mañana/tarde:{' '}
                    <strong className="font-mono tabular-nums">
                      {lastReport.metricsAfter.morningStudentGaps ?? lastReport.metricsAfter.studentGaps}/
                      {lastReport.metricsAfter.afternoonStudentGaps ?? 0}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Cambios de edificio alumnado:{' '}
                    <strong className="font-mono tabular-nums">
                      {lastReport.metricsAfter.studentBuildingSwitches}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Cambios de edificio docentes:{' '}
                    <strong className="font-mono tabular-nums">
                      {lastReport.metricsAfter.profBuildingSwitches}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Preferentes:{' '}
                    <strong className="font-mono tabular-nums">
                      {lastReport.metricsAfter.preferredSlotsHit}
                    </strong>
                  </span>
                  {(lastReport.metricsAfter.overloadedProfessors ?? 0) > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-800">
                        Sobrecarga docente:{' '}
                        <strong className="font-mono tabular-nums">
                          {lastReport.metricsAfter.overloadedProfessors}
                        </strong>
                      </span>
                    </>
                  )}
                </div>
              )}

              {lastReport.independentValidation && (
                <div className="text-[11px] text-slate-700 border-t pt-2">
                  Control independiente: {lastReport.independentValidation.violations.length} hallazgos; {lastReport.independentValidation.unassignedProfessorSessions} sesiones sin docente; {lastReport.independentValidation.unknownAttendanceSessions} sin datos de matrícula; {lastReport.independentValidation.estimatedAttendanceSessions} con estimaciones; {lastReport.independentValidation.verifiedAttendanceSessions} con matrícula declarada verificada.
                  Periodos con requisitos declarados: {lastReport.independentValidation.documentedPeriodGroupsChecked ?? 0}; combinaciones oferta/periodo observadas sin requisito: {lastReport.independentValidation.observedPeriodGroupsWithoutRequirement ?? 0}. La referencia documental debe cotejarse; los datos desconocidos bloquean la aplicación.
                  {lastReport.independentValidation.violations.slice(0,10).map((v,i)=><div key={i}>{v.code}: {v.detail}</div>)}
                </div>
              )}
              {lastReport.transitionValidation && (
                <div className="text-[11px] text-slate-700 border-t pt-2">
                  Control de transición: {lastReport.transitionValidation.checkedSubjects} asignaturas, {lastReport.transitionValidation.preservedSessions} sesiones de conservación; {lastReport.transitionValidation.missingBlocks} bloques ausentes y {lastReport.transitionValidation.excessBlocks} excedentes por tipo de sesión/periodo primario. Cobertura secundaria de referencia: {lastReport.transitionValidation.secondaryGroupsChecked ?? 0} combinaciones; coincidencias oferta/oferta/tipo/semana: {lastReport.transitionValidation.baselineLinksChecked ?? 0}.
                  {lastReport.transitionValidation.violations.slice(0,10).map((v,i)=><div key={i}>{v.code}: {v.detail}</div>)}
                </div>
              )}
              {lastReport.issues.length > 0 && (
                <div className="pt-2 border-t border-amber-200/80 space-y-1.5">
                  <p className="text-[11px] font-semibold text-amber-900">
                    Asignaturas sin solución completa:
                  </p>
                  <ul className="space-y-1 text-[11px] text-amber-900">
                    {lastReport.issues.map((iss) => (
                      <li key={`${iss.subjectId}-${iss.reason}`}>
                        • <strong>{iss.subjectName}</strong> ({iss.courseTitle}): faltan{' '}
                        {iss.missingSessions} bloque(s) — {iss.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </details>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onClearScope(scope, targetSemester, degreeId, courseId, respectLocked)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Vaciar ámbito
            </button>
            {canUndo && !isRunning && (
              <button
                type="button"
                onClick={onUndo}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Deshacer
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isRunning && onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" />
                Cancelar cálculo
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => runWithSeed(seed + 1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#005A8C] bg-white border border-[#005A8C]/40 rounded-lg hover:bg-[#005A8C]/5 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Generar alternativa
                </button>
                <button
                  type="button"
                  onClick={() => runWithSeed(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  Calcular propuesta
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
};
