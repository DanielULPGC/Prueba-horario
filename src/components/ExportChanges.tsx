import { useMemo } from 'react';
import type { AppState } from '../types/schedule';
import { isEmptySummary, summarize, type ExportTarget, type Summary } from '../engine/exportSummary';
import { loadBaseline } from '../utils/exportBaseline';

const MAX = 12;
const SECTIONS: { key: keyof Summary; title: string }[] = [
  { key: 'added', title: 'Clases nuevas' },
  { key: 'removed', title: 'Clases quitadas' },
  { key: 'modified', title: 'Clases modificadas' },
  { key: 'changesAdded', title: 'Cambios puntuales añadidos' },
  { key: 'changesRemoved', title: 'Cambios puntuales quitados' },
];

/** «¿Qué ha cambiado desde la última vez que se exportó esto?», para saber si hay que volver a repartirlo. */
export function ExportChanges({ state, target, tick }: { state: AppState; target: ExportTarget | null; tick: number }) {
  const result = useMemo(() => {
    if (!target) return null;
    void tick;
    const base = loadBaseline(target);
    return base ? { at: base.at, summary: summarize(base, state, target) } : { at: '', summary: null };
  }, [state, target, tick]);
  if (!result) return null;

  if (!result.summary) {
    return <p className="text-xs text-slate-600">Aún no se ha exportado este destino desde este navegador. Al descargarlo, se anotará para avisar de lo que cambie después.</p>;
  }
  const when = new Date(result.at).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Atlantic/Canary' });
  if (isEmptySummary(result.summary)) {
    return <p role="status" className="text-xs text-emerald-800 font-semibold">Sin cambios desde la última exportación ({when}).</p>;
  }
  const total = SECTIONS.reduce((n, s) => n + result.summary![s.key].length, 0);
  return (
    <details className="text-xs rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">
      <summary className="cursor-pointer min-h-6 font-semibold">
        {total === 1 ? '1 cambio' : `${total} cambios`} desde la última exportación ({when}): conviene volver a exportar
      </summary>
      <div className="mt-2 space-y-2">
        {SECTIONS.map(({ key, title }) => {
          const list = result.summary![key];
          if (!list.length) return null;
          return (
            <div key={key}>
              <p className="font-semibold">{title}: {list.length}</p>
              <ul className="list-disc pl-5 break-words">
                {list.slice(0, MAX).map((x) => <li key={x}>{x}</li>)}
                {list.length > MAX && <li>… y {list.length - MAX} más</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </details>
  );
}
