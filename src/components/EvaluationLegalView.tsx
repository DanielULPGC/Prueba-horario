import { useState } from 'react';
import { CheckCircle2, AlertTriangle, Ban } from 'lucide-react';
import {
  ACADEMIC_REFERENCES,
  AUDIT_PILLARS,
  INSTITUTIONAL_ROADMAP,
  LEGAL_SCENARIOS,
  LegalModeId,
  PROGRESSION_RUBRIC,
  PSYCHOMETRIC_CHART_DATA,
  PSYCHOMETRIC_INSTRUMENTS,
  VISUAL_ASSETS,
} from '../data/curriculumData';
import { HorizontalBarChart } from './Charts';
import { EditorialImage } from './EditorialImage';
import { SeminarCasesPanel } from './SeminarCasesPanel';

export function EvaluationLegalView() {
  const [rubricLevelFilter, setRubricLevelFilter] = useState<'all' | 1 | 2 | 3 | 4>('all');
  const [activeLegal, setActiveLegal] = useState<LegalModeId>('fragmentos');
  const [refFilter, setRefFilter] = useState<'all' | 'normativa' | 'psicologia' | 'didactica'>('all');

  const filteredReferences =
    refFilter === 'all'
      ? ACADEMIC_REFERENCES
      : ACADEMIC_REFERENCES.filter((r) => r.category === refFilter);

  const visibleRows =
    rubricLevelFilter === 'all'
      ? PROGRESSION_RUBRIC
      : PROGRESSION_RUBRIC.filter((r) => r.level === rubricLevelFilter);

  const legalItem = LEGAL_SCENARIOS[activeLegal];

  return (
    <div className="space-y-10">
      {/* Header */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-2.5">
          <p className="text-xs font-medium text-[#475569]">
            Bloques 5 y 6 · Evaluación formativa, psicometría, accesibilidad DUA y seguridad jurídica escolar
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Evaluación de la empatía, inclusión (DUA) y marco legal (TRLPI)
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Para superar evaluaciones centradas solo en el disfrute o la comprensión literal, triangula la rúbrica de progresión empática con escalas psicométricas validadas y aplica garantías de accesibilidad DUA y propiedad intelectual en el centro.
          </p>
        </div>
        <div className="lg:col-span-5 flex flex-col">
          <EditorialImage
            src={VISUAL_ASSETS.barranco.src}
            alt={VISUAL_ASSETS.barranco.alt}
            kicker={VISUAL_ASSETS.barranco.kicker}
            caption={VISUAL_ASSETS.barranco.caption}
            aspectClass="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[180px]"
          />
        </div>
      </section>

      {/* 4-Level Empathy Progression Rubric */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-[#475569]">
              Ashby y Lee · Endacott y Brooks · En 1.er ciclo se aplica sobre registros orales y tickets de emociones
            </p>
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
              Rúbrica de progresión de empatía social e histórica (4 niveles)
            </h2>
          </div>

          <div className="inline-flex flex-wrap p-1 bg-[#F1F5F9] rounded-lg text-xs shrink-0">
            {[
              { id: 'all', label: 'Ver 4 niveles' },
              { id: 1, label: 'Nivel 1' },
              { id: 2, label: 'Nivel 2' },
              { id: 3, label: 'Nivel 3' },
              { id: 4, label: 'Nivel 4' },
            ].map((opt) => (
              <button
                key={String(opt.id)}
                type="button"
                onClick={() => setRubricLevelFilter(opt.id as 'all' | 1 | 2 | 3 | 4)}
                className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rubricLevelFilter === opt.id
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#475569] font-semibold">
                <th className="py-3 pr-4">Nivel de logro</th>
                <th className="py-3 px-4">Contextualización social / histórica</th>
                <th className="py-3 px-4">Toma de perspectiva (Selman)</th>
                <th className="py-3 px-4">Conexión afectiva regulada</th>
                <th className="py-3 pl-4">Lectura audiovisual (BFI)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {visibleRows.map((row) => (
                <tr
                  key={row.level}
                  className={row.level === 4 ? 'bg-[#ECF6F2]/55 align-top' : 'hover:bg-[#F8FAFC] align-top'}
                >
                  <td className="py-3.5 pr-4 font-semibold text-[#0F172A] min-w-[180px]">{row.name}</td>
                  <td className="py-3.5 px-4 text-[#475569] min-w-[180px]">{row.context}</td>
                  <td className="py-3.5 px-4 text-[#475569] min-w-[180px]">{row.perspective}</td>
                  <td className="py-3.5 px-4 text-[#475569] min-w-[180px]">{row.affect}</td>
                  <td className="py-3.5 pl-4 text-[#475569] min-w-[180px]">{row.bfi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Psychometrics Chart & Technical Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs text-[#475569]">Rigor psicométrico para proyectos de investigación-acción o TFG</p>
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
              Fiabilidad interna documentada (α de Cronbach)
            </h2>
            <p className="text-xs text-[#475569] leading-relaxed">
              Comparativa de consistencia interna máxima reportada. El <strong className="text-[#0F172A]">TECA</strong> destaca como la escala más sólida validada originalmente en español desde los 10 años.
            </p>
          </div>

          <HorizontalBarChart
            data={PSYCHOMETRIC_CHART_DATA}
            maxValue={1.0}
            formatValue={(v) => `α = ${v.toFixed(2).replace('.', ',')}`}
            thresholdValue={0.7}
            thresholdLabel="α = 0,70 (umbral psicométrico aceptable de Nunnally)"
          />

          <p className="text-xs text-[#334155] pt-3 border-t border-[#E2E8F0] leading-relaxed">
            <strong className="text-[#0F172A]">Nota para 1.er ciclo (6–10 años):</strong> El <strong className="text-[#0F172A]">RTT de Flavell</strong> permite diagnosticar niveles 1–3 de Selman sin barrera lectoescritora mediante 7 tarjetas ilustradas.
          </p>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <p className="text-xs text-[#475569]">Instrumentos validados por tramo evolutivo</p>
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
              Ficha técnica de escalas de empatía e identificación
            </h2>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {PSYCHOMETRIC_INSTRUMENTS.map((inst) => (
              <div key={inst.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1 text-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-sans font-semibold text-sm text-[#0F172A]">{inst.name}</h3>
                  <span className="font-mono text-[#1E5B88] font-medium tabular-nums">
                    {inst.alphaLabel}
                  </span>
                </div>
                <p className="text-[#475569]">
                  {inst.authors} · {inst.age}
                </p>
                <p className="text-[#334155] leading-relaxed pt-0.5">{inst.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DUA + Legal Assistant */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#1F5C48]">Inclusión educativa · Decreto 211/2022 y EMOCREA</p>
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
              Diseño Universal para el Aprendizaje (DUA) y cuidado emocional
            </h2>
          </div>

          <div className="divide-y divide-[#E2E8F0] text-xs sm:text-sm">
            <div className="py-3.5 first:pt-0 space-y-1">
              <h3 className="font-sans font-semibold text-[#0F172A]">01. Accesibilidad perceptiva y lingüística</h3>
              <p className="text-[#475569] leading-relaxed">
                Subtítulos activos (discapacidad auditiva, TEL o incorporación tardía), audiodescripción en escenas silenciosas, mapas visuales de personajes ante nombres japoneses y revisionado pausado.
              </p>
            </div>
            <div className="py-3.5 space-y-1">
              <h3 className="font-sans font-semibold text-[#0F172A]">02. Diversificación de formas de expresión</h3>
              <p className="text-[#475569] leading-relaxed">
                Sustituir la dependencia exclusiva de redacciones extensas por paneles de 7 emociones, grabaciones orales, dramatizaciones y guiones gráficos ilustrados.
              </p>
            </div>
            <div className="py-3.5 last:pb-0 space-y-1">
              <h3 className="font-sans font-semibold text-[#0F172A]">03. Apoyo a la neurodiversidad (TEA) y familias</h3>
              <p className="text-[#475569] leading-relaxed">
                Anticipación visual de escenas intensas, apoyo pictográfico emocional, lectura guiada de rostros en las pausas tranquilas de <em>ma</em> y comunicación previa a familias ante temas sensibles (duelo, guerra o crisis ecológica).
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#B45309]">Seguridad jurídica · Propiedad Intelectual en España (TRLPI)</p>
              <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
                Verificador de cumplimiento legal en centros educativos
              </h2>
              <p className="text-xs text-[#475569] leading-relaxed">
                Según CEDRO, muchos centros incurren en «infracción inconsciente» al asumir que la finalidad docente autoriza proyectar películas enteras. Selecciona un escenario:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {(Object.keys(LEGAL_SCENARIOS) as LegalModeId[]).map((key) => {
                const sc = LEGAL_SCENARIOS[key];
                const isActive = activeLegal === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveLegal(key)}
                    className={`p-3 rounded-lg border text-left font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:border-[#94A3B8]'
                    }`}
                  >
                    {sc.buttonLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`p-5 rounded-lg border space-y-2.5 text-xs ${
              legalItem.severity === 'safe'
                ? 'bg-[#ECF6F2] border-[#A7F3D0]'
                : legalItem.severity === 'warn'
                  ? 'bg-[#FFFBEB] border-[#FDE68A]'
                  : 'bg-[#FEF2F2] border-[#FECACA]'
            }`}
          >
            <div
              className={`inline-flex items-center gap-1.5 font-mono font-semibold ${
                legalItem.severity === 'safe'
                  ? 'text-[#1F5C48]'
                  : legalItem.severity === 'warn'
                    ? 'text-[#B45309]'
                    : 'text-[#B91C1C]'
              }`}
            >
              {legalItem.severity === 'safe' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : legalItem.severity === 'warn' ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <Ban className="w-4 h-4" />
              )}
              <span>{legalItem.statusTag.toUpperCase()} · {legalItem.statusHeadline}</span>
            </div>
            <p className="text-[#334155] leading-relaxed">
              <strong className="text-[#0F172A]">Marco aplicable:</strong> {legalItem.conditions}
            </p>
            <p className="text-[#0F172A] leading-relaxed pt-2 border-t border-black/10">
              <strong>Vía recomendada en Primaria:</strong> {legalItem.recommendation}
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Seminar Case Studies */}
      <SeminarCasesPanel />

      {/* Institutional Roadmap */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs text-[#475569]">Sostenibilidad y transferencia a centros de Canarias</p>
          <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
            Hoja de ruta institucional: 4 líneas estratégicas
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-3 border-t border-[#E2E8F0] text-xs">
          {INSTITUTIONAL_ROADMAP.map((item) => (
            <div key={item.index} className="space-y-1.5">
              <div className="font-mono font-semibold text-[#1F5C48]">{item.index}.</div>
              <h3 className="font-sans font-semibold text-sm text-[#0F172A]">{item.title}</h3>
              <p className="text-[#475569] leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Scientific, Didactic & Technical Audit Panel */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#1F5C48]">
            Control de calidad académico del entorno · Estándares verificados
          </p>
          <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
            Auditoría científica, didáctica y técnica
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-3 border-t border-[#E2E8F0] text-xs">
          {AUDIT_PILLARS.map((block) => (
            <div key={block.pillar} className="space-y-2.5">
              <div className="space-y-0.5">
                <p className="font-mono text-[11px] text-[#1E5B88]">{block.badge}</p>
                <h3 className="font-serif text-base font-semibold text-[#0F172A]">
                  {block.pillar}
                </h3>
              </div>
              <ul className="space-y-1.5 text-[#475569] list-disc pl-4 leading-relaxed">
                {block.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* APA 7th Ed. Bibliography & Legal Sources */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-[#475569]">
              Fuentes primarias, literatura revisada por pares y marco normativo (APA 7.ª ed.)
            </p>
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
              Repertorio bibliográfico y normativo ({ACADEMIC_REFERENCES.length} referencias)
            </h2>
          </div>

          <div className="inline-flex flex-wrap p-1 bg-[#F1F5F9] rounded-lg text-xs shrink-0">
            {[
              { id: 'all', label: `Todas (${ACADEMIC_REFERENCES.length})` },
              { id: 'normativa', label: 'Normativa y Currículo' },
              { id: 'psicologia', label: 'Psicología y Psicometría' },
              { id: 'didactica', label: 'Didáctica y Cine' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setRefFilter(opt.id as 'all' | 'normativa' | 'psicologia' | 'didactica')
                }
                className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  refFilter === opt.id
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <ol className="divide-y divide-[#E2E8F0] text-xs">
          {filteredReferences.map((ref) => (
            <li key={ref.id} className="py-3 first:pt-1 last:pb-0 space-y-0.5">
              <p className="text-[#0F172A] leading-relaxed">{ref.citation}</p>
              <p className="text-[#475569]">
                <span className="font-mono text-[#1F5C48] uppercase text-[10px] mr-1.5">
                  {ref.category === 'normativa'
                    ? 'Normativa'
                    : ref.category === 'psicologia'
                      ? 'Psicología'
                      : 'Didáctica'}
                </span>
                · {ref.scope}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
