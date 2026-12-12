import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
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

interface ScenarioComparatorModalProps {
  state: AppState;
  semesterId: SemesterId;
  scenarios: ScenarioSnapshot[];
  onSaveScenario: (name: string, semesterId: SemesterId, notes?: string) => ScenarioSnapshot;
  onDeleteScenario: (scenarioId: string) => void;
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
  return {
    label,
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
  const [scenarioBId, setScenarioBId] = useState<string>(scenarios[0]?.id ?? '');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCreateSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultName = `Propuesta ${scenarios.length + 1} (${compareSemester})`;
    const created = onSaveScenario(newName.trim() || defaultName, compareSemester, newNotes);
    setNewName('');
    setNewNotes('');
    if (!scenarioBId) setScenarioBId(created.id);
    setFeedback(`Escenario "${created.name}" guardado localmente.`);
  };

  const evaluateScenarioSnapshot = (found: ScenarioSnapshot): ScenarioEval => {
    const hasCompareSem = found.sessions.some((s) => s.semesterId === compareSemester);
    const mergedSessions = hasCompareSem
      ? [
          ...state.sessions.filter((s) => s.semesterId !== compareSemester),
          ...found.sessions.filter((s) => s.semesterId === compareSemester),
        ]
      : state.sessions;
    return evaluateSessions(
      state,
      mergedSessions,
      compareSemester,
      hasCompareSem ? found.name : `${found.name} (solo ${found.semesterId})`
    );
  };

  const evalA = useMemo(() => {
    if (scenarioAId === 'current') {
      return evaluateSessions(state, state.sessions, compareSemester, 'Horario actual');
    }
    const found = scenarios.find((s) => s.id === scenarioAId);
    if (!found) return evaluateSessions(state, state.sessions, compareSemester, 'Horario actual');
    return evaluateScenarioSnapshot(found);
  }, [state, scenarios, scenarioAId, compareSemester]);

  const evalB = useMemo(() => {
    if (!scenarioBId) return null;
    if (scenarioBId === 'current') {
      return evaluateSessions(state, state.sessions, compareSemester, 'Horario actual');
    }
    const found = scenarios.find((s) => s.id === scenarioBId);
    if (!found) return null;
    return evaluateScenarioSnapshot(found);
  }, [state, scenarios, scenarioBId, compareSemester]);

  const metricRows: Array<{
    label: string;
    a: number;
    b: number | null;
    higherIsBetter?: boolean;
  }> = [
    { label: 'Conflictos críticos (solapamientos / errores)', a: evalA.errors, b: evalB?.errors ?? null },
    { label: 'Avisos activos (aforo, carga, pendientes)', a: evalA.warnings, b: evalB?.warnings ?? null },
    { label: 'Huecos muertos alumnado (Mañana)', a: evalA.morningGaps, b: evalB?.morningGaps ?? null },
    { label: 'Huecos muertos alumnado (Tarde)', a: evalA.afternoonGaps, b: evalB?.afternoonGaps ?? null },
    { label: 'Cambios edificio alumnado (Obelisco ↔ FCEDU)', a: evalA.studentSwitches, b: evalB?.studentSwitches ?? null },
    { label: 'Cambios edificio profesorado', a: evalA.profSwitches, b: evalB?.profSwitches ?? null },
    { label: 'Asignaturas con aulas inestables', a: evalA.roomInstability, b: evalB?.roomInstability ?? null },
    { label: 'Docentes con sobrecarga semanal', a: evalA.overloadedProfs, b: evalB?.overloadedProfs ?? null },
    { label: 'Franjas preferentes docentes cumplidas', a: evalA.preferredHits, b: evalB?.preferredHits ?? null, higherIsBetter: true },
    { label: 'Penalización compuesta CB-CTT (menor = mejor)', a: evalA.penalty, b: evalB?.penalty ?? null },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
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
                Guardar horario actual como escenario ({scenarios.length}/6)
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
                    Evaluar {sid === 'S1' ? '1er Sem.' : '2º Sem.'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nombre del escenario (ej. Base PDF 26-27, Semilla #2 compacta...)"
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
            <div className="px-4 py-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Scenario selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                Escenario A (Referencia)
              </label>
              <select
                value={scenarioAId}
                onChange={(e) => setScenarioAId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
              >
                <option value="current">Horario actual en edición</option>
                {scenarios.map((s) => (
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
              <select
                value={scenarioBId}
                onChange={(e) => setScenarioBId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Selecciona un escenario guardado...</option>
                <option value="current">Horario actual en edición</option>
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({new Date(s.createdAt).toLocaleDateString('es-ES')})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Comparison table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left">
                  <th className="px-4 py-2.5 font-semibold text-slate-700">
                    Indicador ({compareSemester === 'S1' ? '1er Semestre' : '2º Semestre'})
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
                    delta !== null &&
                    delta !== 0 &&
                    (row.higherIsBetter ? delta > 0 : delta < 0);
                  const isWorse =
                    delta !== null &&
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
                          <span className="text-slate-400">—</span>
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
                        ) : null}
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
                        · <span className="font-mono tabular-nums">{scen.sessions.length}</span>{' '}
                        bloques
                        {scen.notes ? ` · ${scen.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (onRestoreScenario(scen.id)) {
                            setFeedback(
                              `Escenario "${scen.name}" restaurado (puedes deshacer con el botón Deshacer).`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#005A8C] bg-white border border-[#005A8C]/40 rounded-lg hover:bg-[#005A8C]/5 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Aplicar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteScenario(scen.id);
                          if (scenarioAId === scen.id) setScenarioAId('current');
                          if (scenarioBId === scen.id) setScenarioBId('');
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors"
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
    </div>
  );
};
