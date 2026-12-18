import { CheckCircle2, Circle, CircleDashed } from 'lucide-react';
import type { AppState } from '../types/schedule';
import { pendingCount, type Check, type PendingTarget } from '../engine/pendingItems';

interface Props {
  state: AppState;
  checks: Check[];
  onNavigate: (target: PendingTarget) => void;
  onNewCourse: () => void;
}

const STATUS = {
  done: { icon: CheckCircle2, label: 'Hecho', cls: 'text-emerald-800' },
  todo: { icon: Circle, label: 'Pendiente', cls: 'text-amber-900' },
  optional: { icon: CircleDashed, label: 'Opcional', cls: 'text-slate-700' },
} as const;

/** Guía del curso: los pasos para dejar el horario listo, con su estado y un acceso directo a cada uno. */
export function PendingView({ state, checks, onNavigate, onNewCourse }: Props) {
  const todo = pendingCount(checks);
  const required = checks.filter((c) => c.done !== null).length;
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <section className="bg-white border border-slate-200 border-t-4 border-t-[#005A8C] rounded-xl p-5 space-y-2">
        <h2 className="text-xl font-bold text-slate-900">Pendientes del curso {state.config.academicYear}</h2>
        <p role="status" className={`text-sm font-semibold ${todo === 0 ? 'text-emerald-800' : 'text-amber-900'}`}>
          {todo === 0 ? 'Todo en orden: no queda nada por completar.' : `${required - todo} de ${required} pasos hechos. ${todo === 1 ? 'Queda 1 por completar.' : `Quedan ${todo} por completar.`}`}
        </p>
        <p className="text-sm text-slate-600">
          Se calcula a partir de los datos actuales: no hace falta marcar nada. Ningún paso impide exportar; sirven para no olvidar nada.
        </p>
        <button type="button" onClick={onNewCourse} className="min-h-10 px-3 text-sm font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
          Preparar un curso nuevo
        </button>
      </section>

      <ol className="space-y-3">
        {checks.map((c, i) => {
          const st = STATUS[c.done === null ? 'optional' : c.done ? 'done' : 'todo'];
          const Icon = st.icon;
          return (
            <li key={c.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="flex items-start gap-3">
                <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${st.cls}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    {i + 1}. {c.title} <span className={`ml-1 text-xs font-semibold ${st.cls}`}>({st.label})</span>
                  </h3>
                  <p className="text-sm text-slate-700">{c.detail}</p>
                </div>
              </div>
              {c.items.length > 0 && (
                <details className="text-sm ml-8">
                  <summary className="cursor-pointer min-h-6 font-semibold text-slate-800">Ver el detalle</summary>
                  <ul className="mt-2 space-y-1 list-disc pl-5 text-slate-700 break-words">
                    {c.items.map((x) => <li key={x}>{x}</li>)}
                  </ul>
                </details>
              )}
              {c.done !== true && (
                <div className="ml-8">
                  <button type="button" onClick={() => onNavigate(c.target)} className="min-h-10 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]">
                    {c.action}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
