import type { AppState } from '../types/schedule';
import type { ExamDoc } from '../engine/examDocument';
import { BrandLogo } from './BrandLogo';

const cell = 'border border-slate-400 px-1.5 py-1 text-left align-top';

/** Versión en papel del calendario de exámenes: solo existe al imprimir o guardar como PDF. */
export function ExamDocument({ state, doc }: { state: AppState; doc: ExamDoc }) {
  return (
    <div className="hidden print:block text-[10pt] text-slate-900" id="exam-document">
      <header className="flex items-start justify-between gap-4 border-b-2 border-[#005A8C] pb-2 mb-3">
        <div>
          <p className="text-[9pt]">{state.config.universityName} · {state.config.facultyName}</p>
          <h1 className="text-[15pt] font-bold">Calendario de exámenes {state.config.academicYear}</h1>
          <p className="font-semibold">{doc.degree}{doc.scope ? ` · ${doc.scope}` : ''}</p>
        </div>
        <BrandLogo className="h-14 w-auto" />
      </header>
      <p className="font-bold text-[9pt] mb-2">BORRADOR DE TRABAJO, SIN APROBACIÓN INSTITUCIONAL{doc.conflicts > 0 ? ` · ${doc.conflicts} ${doc.conflicts === 1 ? 'conflicto' : 'conflictos'} sin resolver` : ''}</p>
      {doc.calls.map((c, i) => (
        <section key={c.call} className={i ? 'break-before-page' : ''}>
          <h2 className="text-[12pt] font-bold text-[#005A8C]">{c.title}</h2>
          <p className="text-[9pt]">{c.window}{i ? `${c.window ? ' · ' : ''}${doc.degree}${doc.scope ? ` · ${doc.scope}` : ''} · Curso ${state.config.academicYear} · BORRADOR` : ''}</p>
          {c.years.map((y) => (
            <div key={y.year} className="mt-3">
              <h3 className="font-bold break-after-avoid">{y.title}</h3>
              <table className="w-full border-collapse text-[9pt] mt-1 table-fixed">
                <colgroup>{['20mm', '24mm', '15mm', 'auto', '24mm', '26mm'].map((width, k) => <col key={k} style={{ width }} />)}</colgroup>
                <thead>
                  <tr className="bg-slate-100">
                    {['Fecha', 'Hora', 'Código', 'Asignatura', 'Grupos', 'Aula'].map((h) => <th key={h} scope="col" className={cell}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {y.rows.map((r) => (
                    <tr key={r.id} className="break-inside-avoid">
                      <td className={`${cell} whitespace-nowrap`}>{r.date}<br />{r.day}</td>
                      <td className={cell}>{r.hour}</td>
                      <td className={cell}>{r.code}</td>
                      <td className={cell}>{r.subject}{r.oral ? ' (oral)' : ''}</td>
                      <td className={cell}>{r.parts.map((x, k) => <div key={k}>{x.groups}</div>)}</td>
                      <td className={cell}>{r.parts.map((x, k) => <div key={k}>{x.room || 'Por confirmar'}</div>)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
