import { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Ban,
  RotateCcw,
  Scale,
  ArrowRight,
} from 'lucide-react';
import { SEMINAR_CASE_STUDIES, SeminarCaseOption } from '../data/curriculumData';

export function SeminarCasesPanel() {
  const [activeCaseIndex, setActiveCaseIndex] = useState<number>(0);
  const [selectedByCase, setSelectedByCase] = useState<Record<string, string>>({});

  const currentCase = SEMINAR_CASE_STUDIES[activeCaseIndex];
  const selectedOptionId = selectedByCase[currentCase.id];
  const selectedOption: SeminarCaseOption | undefined = currentCase.options.find(
    (opt) => opt.id === selectedOptionId
  );

  const solvedCorrectlyCount = SEMINAR_CASE_STUDIES.filter((c) => {
    const chosenId = selectedByCase[c.id];
    const chosen = c.options.find((o) => o.id === chosenId);
    return chosen?.verdict === 'correct';
  }).length;

  const answeredCount = Object.keys(selectedByCase).length;

  const handleSelectOption = (caseId: string, optionId: string) => {
    setSelectedByCase((prev) => ({ ...prev, [caseId]: optionId }));
  };

  const handleResetAll = () => {
    setSelectedByCase({});
    setActiveCaseIndex(0);
  };

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#1E5B88]">
            Transferencia práctica · Seminario de Didáctica de Ciencias Sociales (CEIP de Canarias)
          </p>
          <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
            Casos prácticos de aula: «¿Qué harías como docente?»
          </h2>
          <p className="text-xs text-[#475569] leading-relaxed max-w-3xl">
            Cuatro dilemas reales sobre propiedad intelectual, sesgo ecologista, objeción familiar y protección emocional. Selecciona tu actuación profesional para contrastarla con el Decreto 211/2022, el ICAA y el TRLPI.
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <div className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
              {solvedCorrectlyCount} / {SEMINAR_CASE_STUDIES.length}
            </div>
            <div className="text-[11px] text-[#475569]">resueltos con rigor</div>
          </div>
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#475569] bg-[#F1F5F9] hover:bg-[#E2E8F0] hover:text-[#0F172A] rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>
          )}
        </div>
      </div>

      {/* Case Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {SEMINAR_CASE_STUDIES.map((item, idx) => {
          const isActive = idx === activeCaseIndex;
          const chosenId = selectedByCase[item.id];
          const chosen = item.options.find((o) => o.id === chosenId);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveCaseIndex(idx)}
              className={`text-left p-3 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                isActive
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:border-[#94A3B8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    isActive ? 'text-[#93C5FD]' : 'text-[#1E5B88]'
                  }`}
                >
                  Caso 0{idx + 1}
                </span>
                {chosen && (
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[10px] font-semibold ${
                      chosen.verdict === 'correct'
                        ? isActive
                          ? 'text-[#6EE7B7]'
                          : 'text-[#1F5C48]'
                        : chosen.verdict === 'partial'
                          ? isActive
                            ? 'text-[#FCD34D]'
                            : 'text-[#B45309]'
                          : isActive
                            ? 'text-[#FCA5A5]'
                            : 'text-[#B91C1C]'
                    }`}
                  >
                    {chosen.verdict === 'correct' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : chosen.verdict === 'partial' ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <Ban className="w-3.5 h-3.5" />
                    )}
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold leading-snug line-clamp-2">{item.title}</div>
            </button>
          );
        })}
      </div>

      {/* Active Case Scenario & Options */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-5 space-y-3 text-xs sm:text-sm">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#1F5C48]">
            <Scale className="w-3.5 h-3.5 shrink-0" />
            <span>{currentCase.legalRef}</span>
          </div>
          <h3 className="font-serif text-lg font-semibold text-[#0F172A] leading-snug">
            {currentCase.title}
          </h3>
          <p className="text-xs text-[#334155] leading-relaxed">
            <strong className="text-[#0F172A]">Contexto del CEIP:</strong> {currentCase.context}
          </p>
          <div className="pt-3 border-t border-[#E2E8F0]">
            <p className="text-xs font-semibold text-[#0F172A] mb-1">Dilema profesional:</p>
            <p className="text-xs text-[#334155] leading-relaxed">{currentCase.dilemma}</p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-semibold text-[#0F172A]">
            Elige la decisión docente más rigurosa:
          </p>

          <div className="space-y-2.5">
            {currentCase.options.map((opt, optIdx) => {
              const isChosen = selectedOptionId === opt.id;
              const letter = String.fromCharCode(65 + optIdx);

              let borderStyle = 'bg-white border-[#E2E8F0] hover:border-[#94A3B8] text-[#0F172A]';
              if (isChosen) {
                borderStyle =
                  opt.verdict === 'correct'
                    ? 'bg-[#ECF6F2] border-[#1F5C48] text-[#0F172A]'
                    : opt.verdict === 'partial'
                      ? 'bg-[#FFFBEB] border-[#B45309] text-[#0F172A]'
                      : 'bg-[#FEF2F2] border-[#B91C1C] text-[#0F172A]';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectOption(currentCase.id, opt.id)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer flex items-start gap-3 text-xs ${borderStyle}`}
                >
                  <span className="font-mono font-semibold text-[11px] px-2 py-0.5 rounded-sm bg-[#F1F5F9] text-[#0F172A] shrink-0">
                    {letter}
                  </span>
                  <span className="leading-relaxed flex-1">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {selectedOption && (
            <div
              className={`p-4 rounded-lg border space-y-2 text-xs ${
                selectedOption.verdict === 'correct'
                  ? 'bg-[#ECF6F2] border-[#A7F3D0]'
                  : selectedOption.verdict === 'partial'
                    ? 'bg-[#FFFBEB] border-[#FDE68A]'
                    : 'bg-[#FEF2F2] border-[#FECACA]'
              }`}
            >
              <div
                className={`inline-flex items-center gap-1.5 font-mono font-semibold ${
                  selectedOption.verdict === 'correct'
                    ? 'text-[#1F5C48]'
                    : selectedOption.verdict === 'partial'
                      ? 'text-[#B45309]'
                      : 'text-[#B91C1C]'
                }`}
              >
                {selectedOption.verdict === 'correct' ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>DECISIÓN RECOMENDADA · CONFORME A NORMATIVA Y EVIDENCIA</span>
                  </>
                ) : selectedOption.verdict === 'partial' ? (
                  <>
                    <AlertTriangle className="w-4 h-4" />
                    <span>ACTUACIÓN PARCIAL · REQUIERE AJUSTE DIDÁCTICO O LEGAL</span>
                  </>
                ) : (
                  <>
                    <Ban className="w-4 h-4" />
                    <span>NO RECOMENDADA · INCUMPLIMIENTO NORMATIVO O RIESGO PEDAGÓGICO</span>
                  </>
                )}
              </div>
              <p className="text-[#1E293B] leading-relaxed">{selectedOption.feedback}</p>

              {activeCaseIndex < SEMINAR_CASE_STUDIES.length - 1 && (
                <div className="pt-2 border-t border-black/10 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveCaseIndex((idx) => idx + 1)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] hover:text-[#1F5C48] cursor-pointer"
                  >
                    <span>Siguiente caso práctico</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
