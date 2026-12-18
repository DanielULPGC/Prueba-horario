import { useMemo, useState } from 'react';
import { BookOpen, Search, X, ChevronDown, ChevronUp } from 'lucide-react';
import { LOMLOE_GLOSSARY, GlossaryTerm } from '../data/curriculumData';

type GlossaryCategory = 'all' | GlossaryTerm['category'];

const CATEGORY_LABELS: Record<GlossaryTerm['category'], string> = {
  elementos: 'Elementos LOMLOE',
  canarias: 'Propios de Canarias',
  evaluacion: 'Evaluación e Inclusión',
};

export function LomloeGlossary() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GlossaryCategory>('all');
  const [expandedId, setExpandedId] = useState<string | null>('sda');

  const filteredTerms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LOMLOE_GLOSSARY.filter((item) => {
      const matchesCat = category === 'all' || item.category === category;
      if (!matchesCat) return false;
      if (!q) return true;
      const haystack = `${item.term} ${item.acronym ?? ''} ${item.legalRef} ${item.definition} ${item.ghibliCanariasExample}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [query, category]);

  const handleJumpRelated = (relatedName: string) => {
    const target = LOMLOE_GLOSSARY.find(
      (item) =>
        item.term.toLowerCase().includes(relatedName.toLowerCase()) ||
        (item.acronym && item.acronym.toLowerCase() === relatedName.toLowerCase())
    );
    if (target) {
      setCategory('all');
      setQuery('');
      setExpandedId(target.id);
    }
  };

  return (
    <section
      id="glosario-lomloe"
      className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-8 space-y-6 scroll-mt-24"
    >
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5C48]">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Consulta rápida universitaria · Decreto 211/2022 (BOC n.º 231) y RD 157/2022</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#0F172A]">
            Glosario LOMLOE · Currículo de Canarias
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            Definiciones normativas precisas y transferencia práctica a la Didáctica de las Ciencias Sociales en Primaria. Busca por término, sigla o filtra por bloque.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          {/* Instant Search Input */}
          <div className="relative min-w-[230px]">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar término o sigla (SdA, CE, DUA)..."
              aria-label="Buscar término en el glosario LOMLOE"
              className="w-full pl-8 pr-8 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Category Segmented Filter + Count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 bg-[#F1F5F9] rounded-lg text-xs">
          {(
            [
              { id: 'all', label: `Todos (${LOMLOE_GLOSSARY.length})` },
              { id: 'elementos', label: 'Elementos LOMLOE' },
              { id: 'canarias', label: 'Propios de Canarias' },
              { id: 'evaluacion', label: 'Evaluación e Inclusión' },
            ] as Array<{ id: GlossaryCategory; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === tab.id
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-xs font-mono text-[#64748B] tabular-nums">
          Mostrando {filteredTerms.length} de {LOMLOE_GLOSSARY.length} términos
        </p>
      </div>

      {/* Glossary Entries Grid */}
      {filteredTerms.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-[#CBD5E1] rounded-lg space-y-2.5">
          <p className="text-sm font-medium text-[#0F172A]">
            No se encontraron términos que coincidan con «{query}».
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="px-3.5 py-1.5 text-xs font-semibold text-[#1F5C48] bg-[#ECF6F2] hover:bg-[#D7EDE4] rounded-lg transition-colors cursor-pointer"
          >
            Restablecer glosario
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTerms.map((item) => {
            const isExpanded = expandedId === item.id;
            return (
              <article
                key={item.id}
                className={`rounded-lg border transition-colors ${
                  isExpanded
                    ? 'bg-[#F8FAFC] border-[#1F5C48]/40'
                    : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  aria-expanded={isExpanded}
                  className="w-full text-left p-4 sm:p-5 space-y-2 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-mono text-[#475569]">
                        <span className="text-[#1F5C48] font-semibold">
                          {item.acronym ?? 'LOMLOE'}
                        </span>{' '}
                        · {CATEGORY_LABELS[item.category]}
                      </p>
                      <h3 className="font-serif text-base font-semibold text-[#0F172A] leading-snug">
                        {item.term}
                      </h3>
                    </div>
                    <span className="text-[#64748B] mt-1 shrink-0">
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </div>

                  <p className="text-xs text-[#334155] leading-relaxed">{item.definition}</p>
                  <p className="font-mono text-[11px] text-[#64748B]">{item.legalRef}</p>
                </button>

                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t border-[#E2E8F0] space-y-2.5 text-xs">
                    <p className="text-[#1E5B88] leading-relaxed">
                      <strong className="text-[#0F172A]">Aplicación en aula (Ghibli · Canarias):</strong>{' '}
                      {item.ghibliCanariasExample}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#475569]">
                      <span className="font-semibold text-[#0F172A]">Ver también:</span>
                      {item.relatedTerms.map((rel, idx) => (
                        <span key={rel} className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleJumpRelated(rel)}
                            className="text-[#1F5C48] font-medium hover:underline cursor-pointer"
                          >
                            {rel}
                          </button>
                          {idx < item.relatedTerms.length - 1 && (
                            <span className="text-[#CBD5E1]" aria-hidden="true">
                              ·
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
