import { useEffect } from 'react';
import { Printer, Copy, Check, X } from 'lucide-react';
import {
  CYCLE_CURRICULA,
  LEGAL_SCENARIOS,
  SdaDraft,
  UNIVERSITY_SDA_RUBRIC,
  computeOperativeDescriptors,
  computePeerReviewScore,
  getFilmById,
} from '../data/curriculumData';
import { evaluateSdaAudit } from './SdaWorkshopView';

interface PrintableSdaSheetProps {
  draft: SdaDraft;
  isOpen: boolean;
  onClose: () => void;
  onCopyStructured: () => void;
  copiedToast: boolean;
}

function SdaDocumentBody({ draft }: { draft: SdaDraft }) {
  const film = getFilmById(draft.filmId);
  const cycle = CYCLE_CURRICULA[draft.cycle];
  const legal = LEGAL_SCENARIOS[draft.legalMode];
  const audit = evaluateSdaAudit(draft);
  const descriptors = computeOperativeDescriptors(draft.cmnscCompetencies, draft.cycle);

  const routineText =
    draft.projectZeroRoutine === 'circulo'
      ? 'Círculo de Puntos de Vista (6 preguntas de descentración · Project Zero)'
      : draft.projectZeroRoutine === 'otra-cara'
        ? 'Ponte en su lugar / Pensar en la Otra Cara (Project Zero)'
        : 'Círculo de Puntos de Vista + Pensar en la Otra Cara (Project Zero)';

  return (
    <div className="space-y-6 text-[#0F172A] text-xs leading-relaxed">
      {/* Official Header */}
      <div className="pb-4 border-b-2 border-[#0F172A] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-[11px] text-[#475569]">
            SITUACIÓN DE APRENDIZAJE · EDUCACIÓN PRIMARIA · COMUNIDAD AUTÓNOMA DE CANARIAS (DECRETO 211/2022 · LOMLOE)
          </p>
          <h1 className="font-serif text-xl sm:text-2xl font-semibold text-[#0F172A]">
            {draft.title || 'Situación de Aprendizaje sin título'}
          </h1>
        </div>
        <div className="font-mono text-[11px] text-[#475569] sm:text-right shrink-0">
          <div>{cycle.shortLabel} · {draft.course}</div>
          <div>Temporalización: {draft.sessionsCount} sesiones</div>
        </div>
      </div>

      {/* 1. Identification Table */}
      <section className="space-y-2">
        <h2 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#1F5C48]">
          1. Datos de identificación y recurso cinematográfico
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 border border-[#CBD5E1] rounded-lg p-3.5">
          <div>
            <span className="font-semibold">Autoría / Equipo universitario:</span>{' '}
            {draft.authorGroup || 'No especificado'}
          </div>
          <div>
            <span className="font-semibold">Asignatura / Contexto:</span>{' '}
            {draft.subjectUniversity || 'Didáctica de las Ciencias Sociales'}
          </div>
          <div>
            <span className="font-semibold">Película eje (Studio Ghibli):</span>{' '}
            {film.title} ({film.directorYear} · {film.duration})
          </div>
          <div>
            <span className="font-semibold">Calificación y filtro ICAA:</span>{' '}
            {film.ageBadge}
          </div>
          <div className="sm:col-span-2">
            <span className="font-semibold">Modalidad de proyección (TRLPI):</span>{' '}
            {legal.buttonLabel} — <strong>{legal.statusTag}</strong> ({legal.statusHeadline})
          </div>
        </div>
      </section>

      {/* 2. Canary Islands Curriculum */}
      <section className="space-y-2">
        <h2 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#1F5C48]">
          2. Fundamentación curricular (Decreto 211/2022 · BOC n.º 231)
        </h2>
        <div className="border border-[#CBD5E1] rounded-lg p-3.5 space-y-2.5">
          <div>
            <span className="font-semibold">Competencias específicas CMNSC:</span>{' '}
            <span className="font-mono">{draft.cmnscCompetencies.join(', ') || 'Pendiente'}</span>
          </div>
          <div>
            <span className="font-semibold">Descriptores Operativos del Perfil de Salida (LOMLOE):</span>{' '}
            <span className="font-mono">{descriptors.join(' · ')}</span>
          </div>
          <div>
            <span className="font-semibold block mb-1">Criterios de evaluación del ciclo ({cycle.shortLabel}):</span>
            <ul className="list-disc pl-4 space-y-0.5 text-[#334155]">
              {draft.criteriosSelected.length > 0 ? (
                draft.criteriosSelected.map((c) => <li key={c}>{c}</li>)
              ) : (
                <li>Pendiente de selección</li>
              )}
            </ul>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
            <div>
              <span className="font-semibold block">Conexión EMOCREA (1.º–6.º Canarias):</span>
              <span className="text-[#334155]">{draft.emocreaAxis}</span>
            </div>
            <div>
              <span className="font-semibold block">Educación en Valores Cívicos y Éticos (EVCE):</span>
              <span className="text-[#334155]">{draft.evceAxis}</span>
            </div>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0]">
            <span className="font-semibold block mb-1">Contenidos Canarios y Agenda Canaria 2030:</span>
            <ul className="list-disc pl-4 space-y-0.5 text-[#334155]">
              {draft.contenidosCanarios.length > 0 ? (
                draft.contenidosCanarios.map((cc) => <li key={cc}>{cc}</li>)
              ) : (
                <li>Pendiente de selección</li>
              )}
            </ul>
          </div>
        </div>
      </section>

      {/* 3. Challenge, Local Canary Sources & ABC Sequence */}
      <section className="space-y-2">
        <h2 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#1F5C48]">
          3. Reto social, triangulación con fuentes de Canarias y secuencia ABC
        </h2>
        <div className="border border-[#CBD5E1] rounded-lg p-3.5 space-y-2.5">
          <div>
            <span className="font-semibold">Pregunta-reto social:</span> {draft.challengeQuestion || 'Pendiente'}
          </div>
          <div>
            <span className="font-semibold">Fuentes locales reales de Canarias:</span>{' '}
            {draft.canariasSources || 'Pendiente'}
          </div>
          <div>
            <span className="font-semibold">Rutina de pensamiento visible:</span> {routineText}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
            <div>
              <span className="font-semibold block">Fase 1 · Preparación y mediación cultural</span>
              <p className="text-[#334155]">{draft.phase1Notes || 'Pendiente'}</p>
            </div>
            <div>
              <span className="font-semibold block">Fase 2 · Visionado fragmentado y pausas ma</span>
              <p className="text-[#334155]">{draft.phase2Notes || 'Pendiente'}</p>
            </div>
            <div>
              <span className="font-semibold block">Fase 3 · Fuentes canarias y rutinas de perspectiva</span>
              <p className="text-[#334155]">{draft.phase3Notes || 'Pendiente'}</p>
            </div>
            <div>
              <span className="font-semibold block">Fase 4 · Transferencia ciudadana y cierre</span>
              <p className="text-[#334155]">{draft.phase4Notes || 'Pendiente'}</p>
            </div>
          </div>
          {(draft.sessionPlan?.length ?? 0) > 0 && (
            <div className="pt-2.5 border-t border-[#E2E8F0] space-y-1.5">
              <span className="font-semibold block">
                Cronograma sesión a sesión ({draft.sessionPlan!.length} sesiones):
              </span>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-[#475569] border-y border-[#CBD5E1]">
                      <th className="py-1.5 px-2 text-left font-semibold whitespace-nowrap">Sesión</th>
                      <th className="py-1.5 px-2 text-left font-semibold whitespace-nowrap">Fase / Tiempo</th>
                      <th className="py-1.5 px-2 text-left font-semibold">Actividad principal</th>
                      <th className="py-1.5 px-2 text-left font-semibold">Evidencia evaluable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {draft.sessionPlan!.map((s, idx) => (
                      <tr key={s.id} className="align-top">
                        <td className="py-1.5 px-2 font-mono font-semibold text-[#1F5C48] whitespace-nowrap">
                          S{idx + 1}
                        </td>
                        <td className="py-1.5 px-2 text-[#334155] whitespace-nowrap">
                          <div className="font-medium text-[#0F172A]">{s.phase}</div>
                          <div className="font-mono text-[10px] text-[#475569]">
                            {s.duration} · {s.grouping}
                          </div>
                        </td>
                        <td className="py-1.5 px-2 text-[#334155]">{s.activity || '—'}</td>
                        <td className="py-1.5 px-2 text-[#334155]">{s.evidence || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="pt-2 border-t border-[#E2E8F0]">
            <span className="font-semibold">Producto final transferible:</span>{' '}
            {draft.finalProduct || 'Pendiente'}
          </div>
        </div>
      </section>

      {/* 4. DUA, Evaluation & Audit */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="border border-[#CBD5E1] rounded-lg p-3.5 space-y-1.5">
          <h2 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#1F5C48]">
            4. Inclusión y medidas DUA
          </h2>
          <ul className="list-disc pl-4 space-y-0.5 text-[#334155]">
            {draft.duaMeasures.length > 0 ? (
              draft.duaMeasures.map((m) => <li key={m}>{m}</li>)
            ) : (
              <li>Pendiente de selección</li>
            )}
          </ul>
        </div>

        <div className="border border-[#CBD5E1] rounded-lg p-3.5 space-y-1.5">
          <h2 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#1F5C48]">
            5. Evaluación formativa e instrumentos
          </h2>
          <ul className="list-disc pl-4 space-y-0.5 text-[#334155]">
            {draft.evaluationTools.length > 0 ? (
              draft.evaluationTools.map((t) => <li key={t}>{t}</li>)
            ) : (
              <li>Pendiente de selección</li>
            )}
          </ul>
        </div>
      </section>

      {/* 5. Normative Audit Summary */}
      <section className="border border-[#CBD5E1] rounded-lg p-3.5 space-y-1.5">
        <h2 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#1F5C48]">
          6. Verificación normativa y pedagógica (ICAA · TRLPI · Decreto 211/2022)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
          {audit.map((a) => (
            <div key={a.id} className="text-[11px] text-[#334155]">
              <strong className="font-mono text-[#0F172A]">[{a.statusText.toUpperCase()}]</strong>{' '}
              {a.label}: {a.detail}
            </div>
          ))}
        </div>
      </section>

      {/* 7. Optional University Peer-Review Rubric */}
      {draft.peerReview?.includeInPrint && (
        <section className="border border-[#CBD5E1] rounded-lg p-3.5 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#1E5B88]">
              7. Coevaluación universitaria de la SdA
            </h2>
            <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
              Calificación orientativa: {computePeerReviewScore(draft.peerReview)} / 10 puntos
            </span>
          </div>
          <p className="text-[11px] text-[#334155]">
            <strong className="text-[#0F172A]">Evaluador / Equipo par:</strong>{' '}
            {draft.peerReview.evaluatorName || 'No especificado'}
          </p>
          <div className="space-y-1">
            {UNIVERSITY_SDA_RUBRIC.map((crit) => {
              const sc = draft.peerReview?.scores[crit.id] ?? 0;
              return (
                <div key={crit.id} className="text-[11px] text-[#334155]">
                  <strong className="font-mono text-[#1E5B88]">[{sc}/2]</strong>{' '}
                  <strong className="text-[#0F172A]">{crit.label}:</strong>{' '}
                  {crit.levels[sc] ?? crit.levels[0]}
                </div>
              );
            })}
          </div>
          {draft.peerReview.feedback.trim() && (
            <div className="pt-1.5 border-t border-[#E2E8F0] text-[11px] text-[#334155]">
              <strong className="text-[#0F172A]">Observaciones y propuestas de mejora:</strong>{' '}
              {draft.peerReview.feedback.trim()}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export function PrintableSdaSheet({
  draft,
  isOpen,
  onClose,
  onCopyStructured,
  copiedToast,
}: PrintableSdaSheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Hidden on screen, always rendered for window.print() */}
      <div className="hidden print-container">
        <SdaDocumentBody draft={draft} />
      </div>

      {/* Screen Preview Modal */}
      {isOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa de ficha imprimible de Situación de Aprendizaje"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <div>
                <h2 className="font-serif text-base font-semibold text-[#0F172A]">
                  Vista previa de Ficha Oficial · Situación de Aprendizaje (Canarias)
                </h2>
                <p className="text-xs text-[#475569]">
                  Formato preparado para impresión en A4 o guardado como PDF desde el navegador.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCopyStructured}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedToast ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#1F5C48]" />
                      <span className="text-[#1F5C48]">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar texto</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1F5C48] hover:bg-[#164435] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar vista previa"
                  className="p-2 text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 overflow-y-auto bg-white">
              <SdaDocumentBody draft={draft} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
