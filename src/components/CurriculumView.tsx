import { useState } from 'react';
import { ExternalLink, ArrowRight, BookOpen } from 'lucide-react';
import {
  CANARIAS_OFFICIAL_URL,
  CMNSC_COMPETENCIES,
  CYCLE_CURRICULA,
  CycleId,
  VISUAL_ASSETS,
} from '../data/curriculumData';
import { CycleRadarChart } from './Charts';
import { EditorialImage } from './EditorialImage';
import { LomloeGlossary } from './LomloeGlossary';

interface CurriculumViewProps {
  onStartSdaForCycle: (cycle: CycleId) => void;
}

const CYCLE_VISUAL_MAP = {
  c1: VISUAL_ASSETS.medianias,
  c2: VISUAL_ASSETS.litoral,
  c3: VISUAL_ASSETS.puertoAtlantico,
} as const;

export function CurriculumView({ onStartSdaForCycle }: CurriculumViewProps) {
  const [activeCycle, setActiveCycle] = useState<CycleId>('c1');
  const [showStateComparison, setShowStateComparison] = useState<boolean>(false);

  const cycle = CYCLE_CURRICULA[activeCycle];
  const cycleVisual = CYCLE_VISUAL_MAP[activeCycle];
  const scoresByCycle: Record<CycleId, number[]> = {
    c1: CYCLE_CURRICULA.c1.radarScores,
    c2: CYCLE_CURRICULA.c2.radarScores,
    c3: CYCLE_CURRICULA.c3.radarScores,
  };

  return (
    <div className="space-y-10">
      {/* Header strip */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-medium text-[#475569]">
            Bloque 2 · Ordenación de Educación Primaria en Canarias · Decreto 211/2022 (BOC n.º 231, 23 nov. 2022)
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Psicología evolutiva (6–12 años) y currículo de Canarias
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Selecciona cada ciclo para articular la maduración socioemocional (Selman, Hoffman y Sobel) con las competencias específicas, criterios de evaluación y saberes básicos de <strong className="text-[#0F172A]">CMNSC</strong>, <strong className="text-[#0F172A]">EMOCREA</strong>, <strong className="text-[#0F172A]">Contenidos Canarios</strong> y <strong className="text-[#0F172A]">EVCE</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href={CANARIAS_OFFICIAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E5B88] bg-[#EDF4F9] hover:bg-[#DCEAF4] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Portal Ordenación Gobierno de Canarias</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => {
              document.getElementById('glosario-lomloe')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1F5C48] bg-[#ECF6F2] hover:bg-[#D7EDE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Glosario LOMLOE</span>
          </button>
          <button
            type="button"
            onClick={() => setShowStateComparison((v) => !v)}
            className="px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showStateComparison ? 'Ocultar comparativa RD vs. Canarias' : '¿Qué añade Canarias al RD 157/2022?'}
          </button>
        </div>
      </section>

      {/* Optional RD 157/2022 vs Decreto 211/2022 comparison panel */}
      {showStateComparison && (
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
              Claves diferenciales del Decreto 211/2022 (Canarias) frente al Real Decreto 157/2022 (Estatal)
            </h2>
            <span className="text-xs font-mono text-[#475569]">LOMLOE · Marco Autonómico</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-2 border-t border-[#E2E8F0] text-xs sm:text-sm">
            <div className="space-y-1.5">
              <h3 className="font-sans font-semibold text-[#1F5C48]">1. EMOCREA en toda la etapa</h3>
              <p className="text-[#475569] leading-relaxed">
                Canarias extiende <em>Educación Emocional y para la Creatividad</em> de 1.º a 6.º de Primaria como área medular, ofreciendo anclaje directo para la regulación afectiva y el ritmo pausado (<em>ma</em>) de Studio Ghibli.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-sans font-semibold text-[#1F5C48]">2. Contenidos Canarios</h3>
              <p className="text-[#475569] leading-relaxed">
                Exige contextualizar los saberes en el patrimonio natural, histórico, etnográfico, geográfico y lingüístico del archipiélago, clave para triangular la ficción japonesa con fuentes reales cercanas.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-sans font-semibold text-[#1F5C48]">3. Agenda Canaria 2030</h3>
              <p className="text-[#475569] leading-relaxed">
                Conecta la competencia específica CE6 y EVCE CE3 con la fragilidad insular: territorio limitado, agua, biodiversidad volcánica, turismo sostenible y cohesión social.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-sans font-semibold text-[#1F5C48]">4. Situaciones de Aprendizaje</h3>
              <p className="text-[#475569] leading-relaxed">
                Fija pautas oficiales de diseño competencial (Anexo de orientaciones) que integran 9 competencias específicas y 24 criterios en CMNSC, DUA y productos transferibles al entorno.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Main 2-column Cycle Explorer + Radar Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
            <div>
              <p className="text-xs text-[#475569]">{cycle.ageRange} · {cycle.evoSummary}</p>
              <h2 className="font-serif text-xl font-semibold text-[#0F172A] mt-0.5">
                {cycle.title}
              </h2>
            </div>

            <div className="inline-flex p-1 bg-[#F1F5F9] rounded-lg text-xs">
              {(['c1', 'c2', 'c3'] as CycleId[]).map((cid) => (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setActiveCycle(cid)}
                  className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCycle === cid
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {cid === 'c1' ? '1.er Ciclo' : cid === 'c2' ? '2.º Ciclo' : '3.er Ciclo'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-5 text-xs sm:text-sm">
            <div className="space-y-1">
              <h3 className="font-sans font-semibold text-[#0F172A]">Desarrollo psicoevolutivo y ecosocial</h3>
              <p className="text-[#475569] leading-relaxed">{cycle.psico}</p>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] space-y-1.5">
              <h3 className="font-sans font-semibold text-[#1F5C48]">Saberes básicos · CMNSC (Decreto 211/2022)</h3>
              <p className="text-[#475569] leading-relaxed">{cycle.cmnscSaberes}</p>
              <div className="pt-2 space-y-1.5">
                <p className="text-xs font-semibold text-[#0F172A]">Criterios de evaluación de referencia en el ciclo:</p>
                <ul className="space-y-1 text-xs text-[#334155] list-disc pl-4">
                  {cycle.criteriosCanarias.map((crit) => (
                    <li key={crit}>{crit}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1">
                <h3 className="font-sans font-semibold text-[#1E5B88]">Conexión EMOCREA (Canarias)</h3>
                <p className="text-xs text-[#475569] leading-relaxed">{cycle.emocreaConnection}</p>
              </div>
              <div className="space-y-1">
                <h3 className="font-sans font-semibold text-[#1F5C48]">Contenidos Canarios y territorio</h3>
                <p className="text-xs text-[#475569] leading-relaxed">{cycle.contenidosCanarios}</p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1">
                <h3 className="font-sans font-semibold text-[#0F172A]">Educación en Valores Cívicos y Éticos (EVCE)</h3>
                <p className="text-xs text-[#475569] leading-relaxed">{cycle.evceConnection}</p>
              </div>
              <div className="space-y-1">
                <h3 className="font-sans font-semibold text-[#0F172A]">Sinergia interdisciplinar y obras eje</h3>
                <p className="text-xs text-[#475569] leading-relaxed">
                  {cycle.artAndTutorialSynergy} <strong className="text-[#0F172A] block mt-1">Películas eje: {cycle.anchorFilms}</strong>
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] flex justify-end">
              <button
                type="button"
                onClick={() => onStartSdaForCycle(activeCycle)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1F5C48] hover:bg-[#164435] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Diseñar SdA para {cycle.shortLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between space-y-5">
          <EditorialImage
            src={cycleVisual.src}
            alt={cycleVisual.alt}
            kicker={cycleVisual.kicker}
            caption={cycleVisual.caption}
            aspectClass="aspect-[16/10]"
          />

          <div className="space-y-1.5">
            <p className="text-xs text-[#475569]">Progresión 6–12 años</p>
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
              Perfil competencial y madurativo
            </h2>
          </div>

          <CycleRadarChart
            activeCycle={activeCycle}
            scoresByCycle={scoresByCycle}
            onSelectCycle={setActiveCycle}
          />

          <p className="text-[11px] text-[#64748B] leading-relaxed">
            Nota metodológica: el gráfico sintetiza un perfil didáctico-evolutivo orientativo (escala 0–100) derivado de Selman (1980), Hoffman (2000) y Sobel (1996); no corresponde a baremos psicométricos normativos.
          </p>

          <div className="pt-4 border-t border-[#E2E8F0] text-xs text-[#334155] leading-relaxed">
            <strong className="text-[#B45309]">Alerta empírica (Flavell / Bryant, 6–13 años):</strong>{' '}
            La toma de perspectiva crece con la edad (<span className="font-mono tabular-nums">r = 0,18; p = 0,015</span>), pero presenta correlación global negativa con la empatía autoinformada (<span className="font-mono tabular-nums">r = -0,20; p = 0,006</span>): comprender el sufrimiento sin regulación emocional (EMOCREA) puede derivar en evitación o sobrecarga.
          </div>
        </div>
      </section>

      {/* CMNSC Competencies Reference Grid (CE5-CE9) */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs text-[#475569]">Conocimiento del Medio Natural, Social y Cultural · Decreto 211/2022</p>
          <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
            Competencias específicas sociales (CE5–CE9) y su anclaje en Canarias
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 pt-3 border-t border-[#E2E8F0]">
          {CMNSC_COMPETENCIES.map((comp) => (
            <div key={comp.code} className="space-y-2 text-xs">
              <div className="flex items-baseline gap-2">
                <span className="font-mono font-semibold text-[#1F5C48]">{comp.code}</span>
                <span className="text-[#475569]">· {comp.area}</span>
              </div>
              <h3 className="font-sans font-semibold text-sm text-[#0F172A] leading-snug">
                {comp.title}
              </h3>
              <p className="text-[#475569] leading-relaxed">{comp.description}</p>
              <p className="font-mono text-[11px] text-[#334155]">
                Perfil de Salida: {comp.descriptors.join(' · ')}
              </p>
              <p className="text-[#1E5B88] leading-relaxed pt-1 border-t border-[#E2E8F0]">
                <strong>Canarias:</strong> {comp.canariasFocus}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3 Foundational Didactic Frameworks */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <article className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-2.5">
          <p className="text-xs font-medium text-[#1F5C48]">Endacott y Brooks · Ashby y Lee</p>
          <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
            Empatía histórica contra el presentismo
          </h3>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            Integra tres pilares inseparables: (1) <strong className="text-[#0F172A]">Contextualización histórica</strong> (normas y condiciones de época), (2) <strong className="text-[#0F172A]">Toma de perspectiva</strong> (creencias y motivaciones) y (3) <strong className="text-[#0F172A]">Conexión afectiva regulada</strong> con fuentes reales, evitando la interferencia emocional (Foster, 2001).
          </p>
        </article>

        <article className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-2.5">
          <p className="text-xs font-medium text-[#1E5B88]">Nussbaum · Gallese y Guerra · Igartua</p>
          <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
            De la simulación encarnada al cambio actitudinal
          </h3>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            El cine activa la <strong className="text-[#0F172A]">simulación encarnada</strong> y la <strong className="text-[#0F172A]">imaginación narrativa</strong>. Según la Escala EDI (Igartua y Páez), la identificación con los personajes media el cambio de actitudes hacia grupos estigmatizados e impulsa mayor elaboración cognitiva en el diálogo posterior.
          </p>
        </article>

        <article className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-2.5">
          <p className="text-xs font-medium text-[#B45309]">British Film Institute (BFI) · UNESCO MIL</p>
          <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
            Alfabetización fílmica: las «3 Cs»
          </h3>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            Para erradicar el visionado pasivo, articula tres dimensiones: (1) <strong className="text-[#0F172A]">Cultural</strong> (diálogo entre sociedades), (2) <strong className="text-[#0F172A]">Crítica</strong> (leer cómo encuadre, color y silencio construyen emoción) y (3) <strong className="text-[#0F172A]">Creativa</strong> (producir relatos audiovisuales propios).
          </p>
        </article>
      </section>
      {/* Quick Reference Glossary: LOMLOE & Decreto 211/2022 (Canarias) */}
      <LomloeGlossary />
    </div>
  );
}
