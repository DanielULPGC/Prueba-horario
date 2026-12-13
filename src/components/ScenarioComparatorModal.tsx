import {scenarioCandidate, scenarioDiff} from '../engine/scenarios';
import {exportJsonBackup} from '../utils/excelCsv';
import {validateScheduleIndependently} from '../engine/independentValidator';
import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Info,
  GitCompareArrows,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppState,
  ScenarioSnapshot,
  SemesterId,
} from '../types/schedule';
import { computeScheduleMetrics, detectConflicts } from '../engine/conflictDetector';
import { compareWeeklyQuality } from '../engine/weeklyQuality';
import { Dialog } from './Dialog';

interface ScenarioComparatorModalProps {
  state: AppState;
  semesterId: SemesterId;
  scenarios: ScenarioSnapshot[];
  onSaveScenario: (name: string, semesterId: SemesterId, notes?: string) => ScenarioSnapshot|null;
  onDeleteScenario: (scenarioId: string) => boolean;
  onRestoreScenario: (scenarioId: string) => boolean;
  onClose: () => void;
}

interface ScenarioEval {
  label: string;
  errors: number;
  warnings: number;
  morningGaps: number;
  afternoonGaps: number;
  studentSwitches: number;
  profSwitches: number;
  roomInstability: number;
  preferredHits: number;
  overloadedProfs: number;
  penalty: number;
  totalSessions: number;
  independentErrors:number;
  missingEvidence:number;
}

function evaluateSessions(
  baseState: AppState,
  sessions: AppState['sessions'],
  semesterId: SemesterId,
  label: string
): ScenarioEval {
  const simState: AppState = { ...baseState, sessions };
  const conflicts = detectConflicts(simState, semesterId);
  const metrics = computeScheduleMetrics(simState, semesterId);
  const independent=validateScheduleIndependently(simState,semesterId);
  return {
    label,
    independentErrors:independent.violations.length,
    missingEvidence:independent.unknownAttendanceSessions+independent.estimatedAttendanceSessions,
    errors: conflicts.filter((c) => c.severity === 'error').length,
    warnings: conflicts.filter((c) => c.severity === 'warning').length,
    morningGaps: metrics.morningStudentGaps ?? metrics.studentGaps,
    afternoonGaps: metrics.afternoonStudentGaps ?? 0,
    studentSwitches: metrics.studentBuildingSwitches,
    profSwitches: metrics.profBuildingSwitches,
    roomInstability: metrics.roomInstabilityCount,
    preferredHits: metrics.preferredSlotsHit,
    overloadedProfs: metrics.overloadedProfessors ?? 0,
    penalty: metrics.objectivePenalty,
    totalSessions: metrics.totalSessions,
  };
}

export const ScenarioComparatorModal: React.FC<ScenarioComparatorModalProps> = ({
  state,
  semesterId,
  scenarios,
  onSaveScenario,
  onDeleteScenario,
  onRestoreScenario,
  onClose,
}) => {
  const [compareSemester, setCompareSemester] = useState<SemesterId>(semesterId);
  const [newName, setNewName] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [scenarioAId, setScenarioAId] = useState<string>('current');
  const [scenarioBId, setScenarioBId] = useState<string>(scenarios.find(s=>s.formatVersion===2)?.id ?? '');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCreateSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultName = `Propuesta ${scenarios.length + 1} (${compareSemester})`;
    const created = onSaveScenario(newName.trim() || defaultName, compareSemester, newNotes);
    if(!created){setFeedback('No se guardó el escenario. Consulta los avisos de almacenamiento.');return;}
    setNewName('');
    setNewNotes('');
    if (!scenarioBId) setScenarioBId(created.id);
    setFeedback(`Escenario "${created.name}" guardado y verificado en almacenamiento local.`);
  };

  const evaluateScenarioSnapshot = (found: ScenarioSnapshot): ScenarioEval => {
    const captured=scenarioCandidate(found);
    return evaluateSessions(captured,captured.sessions,compareSemester,found.name);

  };

  const evalA = useMemo(() => {
    if (scenarioAId === 'current') {
      return evaluateSessions(state, state.sessions, compareSemester, 'Horario actual');
    }
    const found = scenarios.find((s) => s.id === scenarioAId);
    if (!found || found.formatVersion!==2) return evaluateSessions(state, state.sessions, compareSemester, 'Horario actual');
    return evaluateScenarioSnapshot(found);
  }, [state, scenarios, scenarioAId, compareSemester]);

  const evalB = useMemo(() => {
    if (!scenarioBId) return null;
    if (scenarioBId === 'current') {
      return evaluateSessions(state, state.sessions, compareSemester, 'Horario actual');
    }
    const found = scenarios.find((s) => s.id === scenarioBId);
    if (!found || found.formatVersion!==2) return null;
    return evaluateScenarioSnapshot(found);
  }, [state, scenarios, scenarioBId, compareSemester]);

  const contextA=scenarios.find(s=>s.id===scenarioAId)?.fullState??state;
  const contextB=scenarios.find(s=>s.id===scenarioBId)?.fullState??state;
  const quality=useMemo(()=>{if(!evalB)return null;try{return compareWeeklyQuality(contextA,contextB,compareSemester);}catch{return null;}},[evalB,contextA,contextB,compareSemester]);
  const comparable=Boolean(quality?.comparable);
  const metricRows: Array<{
    label: string;
    a: number;
    b: number | null;
    higherIsBetter?: boolean;
    directional?: boolean;
  }> = [
    {label:'Sesiones programadas (recuento)',a:evalA.totalSessions,b:evalB?.totalSessions??null},
    {label:'Incumplimientos del validador independiente',a:evalA.independentErrors,b:evalB?.independentErrors??null},
    {label:'Sesiones con matrícula estimada o desconocida',a:evalA.missingEvidence,b:evalB?.missingEvidence??null},
    { label: 'Conflictos críticos (solapamientos / errores)', a: evalA.errors, b: evalB?.errors ?? null },
    { label: 'Avisos activos (aforo, carga, pendientes)', a: evalA.warnings, b: evalB?.warnings ?? null },
    ...(quality?[
      {label:'Ocupación física de aulas (minutos acumulados en semanas)',a:quality.before.roomOccupiedMinutes,b:quality.after.roomOccupiedMinutes},
      {label:'Huecos de grupos evaluables (minutos acumulados)',a:quality.before.gapMinutes,b:quality.after.gapMinutes,directional:true},
      {label:'Cambios de edificio en grupos evaluables',a:quality.before.buildingSwitches,b:quality.after.buildingSwitches,directional:true},
      {label:'Turnos de grupo-semana excluidos por ambigüedad',a:quality.before.excludedGroupShifts,b:quality.after.excludedGroupShifts},
      {label:'Ofertas sin requisito de periodo vigente',a:quality.before.missingOffers,b:quality.after.missingOffers},
      {label:'Combinaciones observadas sin requisito vigente',a:quality.before.observedWithoutRequirements,b:quality.after.observedWithoutRequirements},
    ]:[]),
    { label: 'Estimación heredada de huecos (Mañana)', a: evalA.morningGaps, b: evalB?.morningGaps ?? null },
    { label: 'Estimación heredada de huecos (Tarde)', a: evalA.afternoonGaps, b: evalB?.afternoonGaps ?? null },
    { label: 'Cambios de edificio alumnado (Obelisco ↔ FCEDU)', a: evalA.studentSwitches, b: evalB?.studentSwitches ?? null },
    { label: 'Cambios de edificio profesorado', a: evalA.profSwitches, b: evalB?.profSwitches ?? null },
    { label: 'Asignaturas con aulas inestables', a: evalA.roomInstability, b: evalB?.roomInstability ?? null },
    { label: 'Docentes con sobrecarga semanal', a: evalA.overloadedProfs, b: evalB?.overloadedProfs ?? null },
    { label: 'Franjas preferentes docentes cumplidas', a: evalA.preferredHits, b: evalB?.preferredHits ?? null, higherIsBetter: true },
    { label: 'Penalización heredada CB-CTT (descriptiva)', a: evalA.penalty, b: evalB?.penalty ?? null },
  ];

  return (
    <Dialog onClose={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
      <div
        className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
        aria-label="Comparador de escenarios A vs B"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <GitCompareArrows className="w-5 h-5 text-[#005A8C] shrink-0" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Comparador de escenarios (A vs. B)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Guarda versiones alternativas del horario en tu navegador y compara métricas objetivas
                antes de decidir
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Save current schedule as a new scenario */}
          <form
            onSubmit={handleCreateSnapshot}
            className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                Guardar estado completo como escenario ({scenarios.length}/6)
              </p>
              <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
                {(['S1', 'S2'] as const).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => setCompareSemester(sid)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md whitespace-nowrap ${
                      compareSemester === sid
                        ? 'bg-white text-[#005A8C] shadow-xs font-semibold'
                        : 'text-slate-600'
                    }`}
                  >
                    Evaluar {sid === 'S1' ? '1.er sem.' : '2.º sem.'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nombre del escenario (ej. Base inicial, propuesta compacta…)"
                className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#005A8C]/20 focus:border-[#005A8C]"
              />
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Nota opcional"
                className="sm:w-48 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#005A8C]/20 focus:border-[#005A8C]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] transition-colors whitespace-nowrap"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Guardar captura
              </button>
            </div>
          </form>

          {feedback && (
            <div role="status" className="px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800 flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Scenario selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                Escenario A (Referencia)
              </label>
              <select aria-label="Escenario A (referencia)"
                value={scenarioAId}
                onChange={(e) => setScenarioAId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
              >
                <option value="current">Horario actual en edición</option>
                {scenarios.filter(s=>s.formatVersion===2).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({new Date(s.createdAt).toLocaleDateString('es-ES')})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                Escenario B (Alternativa a comparar)
              </label>
              <select aria-label="Escenario B (alternativa)"
                value={scenarioBId}
                onChange={(e) => setScenarioBId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Selecciona un escenario guardado...</option>
                <option value="current">Horario actual en edición</option>
                {scenarios.filter(s=>s.formatVersion===2).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({new Date(s.createdAt).toLocaleDateString('es-ES')})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-xs text-slate-600">Cada escenario completo se evalúa con sus propios catálogos. Los minutos se acumulan en semanas teóricas; no se descuentan festivos. Solo se califican diferencias de huecos y desplazamientos con cobertura observada y contexto equivalentes, sin turnos ambiguos ni incumplimientos del validador independiente. No acredita completitud curricular. Las diferencias de métricas no demuestran una mejora si cambiaron datos, restricciones o cobertura de sesiones. Las capturas antiguas sin catálogo se conservan, pero no se comparan ni restauran.</p>
          {scenarioBId && scenarios.find(s=>s.id===scenarioBId)?.fullState && <p className="text-xs text-slate-700">Campos diferentes respecto al estado actual: {scenarioDiff(state,scenarios.find(s=>s.id===scenarioBId)!.fullState!).join(', ') || 'ninguno'}.</p>}
          {evalB&&!comparable&&<p className="text-xs font-medium text-slate-700">Comparación descriptiva: cobertura por oferta, modalidad, semana y minutos, catálogos, ambigüedad o incidencias impiden calificar las diferencias como mejoras.</p>}
          {/* Comparison table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left">
                  <th className="px-4 py-2.5 font-semibold text-slate-700">
                    Indicador ({compareSemester === 'S1' ? '1.er semestre' : '2.º semestre'})
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-slate-800 text-right w-28">
                    {evalA.label}
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-[#005A8C] text-right w-28">
                    {evalB ? evalB.label : 'Escenario B'}
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-slate-700 text-right w-36">
                    Diferencia (B − A)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metricRows.map((row) => {
                  const delta = row.b !== null ? row.b - row.a : null;
                  const isBetter =
                    comparable && row.directional && delta !== null &&
                    delta !== 0 &&
                    (row.higherIsBetter ? delta > 0 : delta < 0);
                  const isWorse =
                    comparable && row.directional && delta !== null &&
                    delta !== 0 &&
                    (row.higherIsBetter ? delta < 0 : delta > 0);
                  return (
                    <tr key={row.label} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 text-slate-700 font-medium">{row.label}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {row.a}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[#005A8C]">
                        {row.b !== null ? row.b : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {delta === null ? (
                          <span className="text-slate-500">—</span>
                        ) : delta === 0 ? (
                          <span className="text-slate-500">0 · Igual</span>
                        ) : isBetter ? (
                          <span className="text-emerald-700 font-semibold">
                            {delta > 0 ? `+${delta}` : delta} · Mejora
                          </span>
                        ) : isWorse ? (
                          <span className="text-red-700 font-semibold">
                            {delta > 0 ? `+${delta}` : delta} · Empeora
                          </span>
                        ) : <span>{delta>0?`+${delta}`:delta}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Saved scenarios list */}
          {scenarios.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">Escenarios guardados</p>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {scenarios.map((scen) => (
                  <div
                    key={scen.id}
                    className="px-4 py-3 bg-white flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{scen.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(scen.createdAt).toLocaleString('es-ES', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · {scen.formatVersion===2?"Estado completo":"Histórico sin catálogo"} · <span className="font-mono tabular-nums">{scen.sessions.length}</span>{' '}
                        bloques
                        {scen.notes ? ` · ${scen.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={scen.formatVersion!==2}
                        onClick={() => {
                          if(!scen.fullState||!window.confirm(`Se sustituirán ambos semestres, catálogos y evidencias por los del escenario. Campos diferentes: ${scenarioDiff(state,scen.fullState).join(', ')||'ninguno'}. Exporta primero el estado actual. ¿Continuar?`))return;
                          if (onRestoreScenario(scen.id)) {
                            setFeedback(
                              `Escenario "${scen.name}" aplicado al estado de trabajo. Consulta los avisos de almacenamiento.`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#005A8C] bg-white border border-[#005A8C]/40 rounded-lg hover:bg-[#005A8C]/5 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Aplicar
                      </button>
                      <button type="button" className="px-2 py-1 text-xs border rounded" onClick={()=>{const blob=new Blob([JSON.stringify(scen,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='escenario-'+scen.id.replace(/[^a-zA-Z0-9_-]/g,'_')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Exportar captura</button>
                      {scen.fullState && <button type="button" className="px-2 py-1 text-xs border rounded" onClick={()=>exportJsonBackup(scenarioCandidate(scen))}>Exportar respaldo</button>}
                      <button
                        type="button"
                        onClick={() => {
                          if(!window.confirm('¿Eliminar este escenario de forma permanente?'))return;
                          if(!onDeleteScenario(scen.id)){setFeedback('No se eliminó el escenario.');return;}
                          if (scenarioAId === scen.id) setScenarioAId('current');
                          if (scenarioBId === scen.id) setScenarioBId('');
                        }}
                        className="p-1.5 text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors"
                        aria-label={`Eliminar ${scen.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
};
