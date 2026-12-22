import { useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { searchHelp, type HelpBlock, type HelpTarget } from '../data/helpContent';

const rich = (text: string): ReactNode[] =>
  text.split('**').map((part, i) => (i % 2 ? <strong key={i} className="font-semibold text-slate-900">{part}</strong> : part));

function Block({ block }: { block: HelpBlock }) {
  if ('h' in block) return <h4 className="pt-1 font-bold text-slate-900">{block.h}</h4>;
  if ('p' in block) return <p>{rich(block.p)}</p>;
  if ('ul' in block) return <ul className="list-disc pl-5 space-y-1.5">{block.ul.map((x) => <li key={x}>{rich(x)}</li>)}</ul>;
  if ('ol' in block) return <ol className="list-decimal pl-5 space-y-1.5">{block.ol.map((x) => <li key={x}>{rich(x)}</li>)}</ol>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`Tabla: ${block.head.join(', ')}`}>
      <table className="w-full border-collapse text-left">
        <thead><tr>{block.head.map((h) => <th key={h} scope="col" className="border-b border-slate-300 py-1.5 pr-3 font-semibold text-slate-900">{h}</th>)}</tr></thead>
        <tbody>{block.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className="border-b border-slate-200 py-1.5 pr-3 align-top">{rich(c)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** Manual de uso, con buscador y un acceso directo a cada sección de la aplicación. */
export function HelpView({ onNavigate }: { onNavigate: (target: HelpTarget) => void }) {
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  const found = searchHelp(query);
  return (
    <div className="no-print max-w-4xl mx-auto space-y-4">
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-xl font-bold text-slate-900">Ayuda</h2>
        <p className="text-sm text-slate-600">Manual de uso. Abra un apartado o escriba lo que busca.</p>
        <label className="block text-sm font-medium text-slate-700">Buscar en la ayuda
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} className="block mt-1 w-full sm:max-w-md min-h-10 border border-slate-300 rounded-lg px-3 text-sm bg-white" />
        </label>
        <p role="status" className="text-sm text-slate-700">{searching ? (found.length === 0 ? 'No hay ningún apartado con esas palabras. Pruebe con una sola.' : `${found.length} ${found.length === 1 ? 'apartado' : 'apartados'}.`) : ''}</p>
      </section>
      {found.map((s, i) => (
        <details key={`${s.id}-${searching}`} open={searching || i === 0} className="bg-white border border-slate-200 rounded-xl">
          <summary className="cursor-pointer min-h-12 px-5 py-3"><h3 className="inline font-bold text-slate-900">{s.title}</h3></summary>
          <div className="px-5 pb-5 space-y-3 text-sm leading-relaxed text-slate-700">
            {s.blocks.map((b, k) => <Block key={k} block={b} />)}
            {s.go && (
              <button type="button" onClick={() => onNavigate(s.go!.target)} className="min-h-10 inline-flex items-center gap-1.5 px-3 text-sm font-semibold text-[#005A8C] border border-slate-300 rounded-lg hover:bg-slate-50">
                {s.go.label} <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
