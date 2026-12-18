import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import {
  EMPIRICAL_STUDIES,
  MADRID_PILOT_DATA,
  TEACHER_GAPS_DATA,
  VISUAL_ASSETS,
} from '../data/curriculumData';
import { HorizontalBarChart, VerticalBarChart } from './Charts';
import { EditorialImage } from './EditorialImage';

interface EvidenceViewProps {
  onNavigate: (tab: 'curriculo' | 'catalogo' | 'taller') => void;
}

export function EvidenceView({ onNavigate }: EvidenceViewProps) {
  const [chartMode, setChartMode] = useState<'madrid' | 'brechas'>('madrid');
  const [studyFilter, setStudyFilter] = useState<'all' | 'primaria' | 'docentes'>('all');
  const [expandedStudyId, setExpandedStudyId] = useState<string | null>('garcia-2025');

  const filteredStudies =
    studyFilter === 'all'
      ? EMPIRICAL_STUDIES
      : EMPIRICAL_STUDIES.filter((s) => s.category === studyFilter);

  return (
    <div className="space-y-12">
      {/* Editorial Hero & Thesis */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#475569]">
                Aprendizaje Basado en el Cine (ABC) · Decreto 211/2022 (Canarias) · Real Decreto 157/2022 (LOMLOE)
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-tight tracking-tight">
                Studio Ghibli como recurso didáctico para trabajar la empatía en Ciencias Sociales en Educación Primaria
              </h1>
              <p className="text-base text-[#475569] leading-relaxed">
                El cine de animación de Studio Ghibli aporta personajes moralmente complejos, pausas contemplativas (<em className="font-serif text-[#0F172A]">ma</em>), protagonismo femenino basado en la ética del cuidado y conflictos sociales estructurantes. Sin embargo, <strong className="text-[#0F172A]">proyectar una película no genera empatía ni pensamiento social de forma automática</strong>: solo una mediación docente rigurosa —visionado fragmentado, rutinas de perspectiva y contraste con fuentes reales de Canarias— convierte la resonancia emocional en ciudadanía crítica.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('taller')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1F5C48] hover:bg-[#164435] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Abrir Taller de Situaciones de Aprendizaje</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('curriculo')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explorar Currículo de Canarias</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <EditorialImage
              src={VISUAL_ASSETS.heroLaurisilva.src}
              alt={VISUAL_ASSETS.heroLaurisilva.alt}
              kicker={VISUAL_ASSETS.heroLaurisilva.kicker}
              caption={VISUAL_ASSETS.heroLaurisilva.caption}
              aspectClass="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[240px]"
            />
          </div>
        </div>

        {/* Full-width 4-column quantitative proof strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-[#E2E8F0]">
          <div>
            <div className="font-mono text-2xl font-semibold text-[#1F5C48] tabular-nums">4,22 / 5</div>
            <div className="text-xs text-[#475569] mt-1">Valoración media del alumnado en piloto ABC (CEIP Madrid, N = 117)</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-semibold text-[#1F5C48] tabular-nums">100 %</div>
            <div className="text-xs text-[#475569] mt-1">Respaldo docente a la metodología ABC tras 4 semanas de aula</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-semibold text-[#B45309] tabular-nums">31,7 %</div>
            <div className="text-xs text-[#475569] mt-1">Futuros docentes plenamente competentes en creación audiovisual</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-semibold text-[#1E5B88] tabular-nums">1.º a 6.º</div>
            <div className="text-xs text-[#475569] mt-1">Presencia de EMOCREA junto a CMNSC en Primaria en Canarias</div>
          </div>
        </div>
      </section>

      {/* Empirical charts + Studio Ghibli specificity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#475569]">Bloque 1 · Estado de la cuestión</p>
                <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
                  Evidencia empírica y brechas docentes
                </h2>
              </div>
              <div className="inline-flex p-1 bg-[#F1F5F9] rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setChartMode('madrid')}
                  className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartMode === 'madrid'
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Piloto ABC (Madrid)
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('brechas')}
                  className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartMode === 'brechas'
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Brechas docentes
                </button>
              </div>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              {chartMode === 'madrid'
                ? 'Mediana de satisfacción estudiantil por curso (escala 1–5, N = 117 respuestas válidas) en el CEIP Tomé y Orgaz (García Gómez et al., 2025). Destaca la caída en 5.º curso (mediana 3), que exige mayor densidad cognitiva en preadolescencia.'
                : 'Indicadores clave de implementación y formación docente extraídos de García Gómez et al. (2025, n = 9 docentes) y de la encuesta nacional sobre alfabetización fílmica en Magisterio (2022).'}
            </p>
          </div>

          <div>
            {chartMode === 'madrid' ? (
              <VerticalBarChart
                data={MADRID_PILOT_DATA}
                maxValue={5}
                yLabel="Mediana de satisfacción del alumnado por curso en escala de 1 a 5"
              />
            ) : (
              <HorizontalBarChart
                data={TEACHER_GAPS_DATA}
                maxValue={100}
                formatValue={(v) => `${v.toString().replace('.', ',')} %`}
              />
            )}
          </div>

          <p className="text-xs text-[#334155] pt-3 border-t border-[#E2E8F0] leading-relaxed">
            <strong className="text-[#0F172A]">Auditoría metodológica:</strong> Los datos reflejan medianas sobre escala ordinal (1–5) en muestra de conveniencia de centro único (<span className="font-mono tabular-nums">N = 117</span>, 4 semanas, sin grupo control ni validez convergente). Por ello no permiten inferir causalidad directa y evidencian dos retos docentes reales: adecuar el filme al currículo (<span className="font-mono tabular-nums">5/9</span>) y gestionar el tiempo (<span className="font-mono tabular-nums">3/9</span>).
          </p>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <p className="text-xs text-[#475569]">Especificidad estética y pedagógica</p>
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
              Qué aporta Studio Ghibli a Ciencias Sociales (y qué sesgos mediar)
            </h2>
          </div>

          <EditorialImage
            src={VISUAL_ASSETS.pausaMa.src}
            alt={VISUAL_ASSETS.pausaMa.alt}
            kicker={VISUAL_ASSETS.pausaMa.kicker}
            caption={VISUAL_ASSETS.pausaMa.caption}
            aspectClass="aspect-[16/9]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-xs sm:text-sm">
            <div className="space-y-1">
              <h3 className="font-sans font-semibold text-[#0F172A]">01. Complejidad sin villanos puros</h3>
              <p className="text-[#475569] leading-relaxed">
                Personajes falibles con intereses entrecruzados y finales abiertos o agridulces que desmontan el maniqueísmo comercial (Monleón Oliva, 2020).
              </p>
            </div>
            <div className="space-y-1">
              <h3 className="font-sans font-semibold text-[#0F172A]">02. El valor del <em className="font-serif">ma</em> (間)</h3>
              <p className="text-[#475569] leading-relaxed">
                Pausas silenciosas y contemplativas entre acciones que actúan como regulador atencional y puente directo con EMOCREA en Canarias (Miyazaki, 2002).
              </p>
            </div>
            <div className="space-y-1">
              <h3 className="font-sans font-semibold text-[#0F172A]">03. Coeducación y ética del cuidado</h3>
              <p className="text-[#475569] leading-relaxed">
                Protagonistas femeninas activas centradas en la sostenibilidad de la vida, la amistad igualitaria y la ecodependencia (Aguado &amp; Martínez, 2019).
              </p>
            </div>
            <div className="space-y-1">
              <h3 className="font-sans font-semibold text-[#0F172A]">04. Conflictos sociales estructurantes</h3>
              <p className="text-[#475569] leading-relaxed">
                Guerra y paz (<em>El castillo ambulante</em>), migración y trabajo (<em>Chihiro</em>), urbanismo y territorio (<em>Pompoko</em>) y redes vecinales (<em>Totoro</em>).
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] space-y-2">
            <p className="text-xs font-semibold text-[#B45309]">
              Atención docente · Tres cautelas culturales obligatorias
            </p>
            <ul className="space-y-1.5 text-xs text-[#475569] list-disc pl-4">
              <li><strong className="text-[#0F172A]">Sesgo espiritual sintoísta:</strong> complementar con actividades de pluralismo cultural y religioso (Monleón Oliva, 2020).</li>
              <li><strong className="text-[#0F172A]">Prevención del orientalismo:</strong> situar cada obra en coordenadas sociales e históricas reales sin estereotipos exóticos.</li>
              <li><strong className="text-[#0F172A]">Superar el «sesgo ecologista»:</strong> mediar el folclore (p. ej., <em>tanukis</em> y grabados <em>ukiyo-e</em> en <em>Pompoko</em>) y activar contenidos sociales diversos (Sánchez Domínguez, 2020).</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Empirical Studies Table with University Seminar Prompts */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-[#475569]">Revisión de literatura · Haz clic en cada fila para ver la pregunta de seminario universitario</p>
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
              Síntesis comparativa de la evidencia empírica (6 estudios)
            </h2>
          </div>
          <div className="inline-flex p-1 bg-[#F1F5F9] rounded-lg text-xs self-start sm:self-auto">
            {[
              { id: 'all', label: 'Todos (6)' },
              { id: 'primaria', label: 'Aula Primaria (2)' },
              { id: 'docentes', label: 'Magisterio y Revisión (4)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStudyFilter(opt.id as 'all' | 'primaria' | 'docentes')}
                className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  studyFilter === opt.id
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
                <th className="py-3 pr-4">Estudio y contexto</th>
                <th className="py-3 px-4">Muestra y enfoque</th>
                <th className="py-3 px-4">Hallazgos principales</th>
                <th className="py-3 pl-4">Brecha crítica</th>
                <th className="py-3 pl-2 w-8 text-right">Debate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredStudies.map((item) => {
                const isOpen = expandedStudyId === item.id;
                return (
                  <tr
                    key={item.id}
                    onClick={() => setExpandedStudyId(isOpen ? null : item.id)}
                    className="hover:bg-[#F8FAFC] transition-colors cursor-pointer align-top"
                  >
                    <td className="py-3.5 pr-4 font-semibold text-[#0F172A] min-w-[200px]">
                      <div>{item.study}</div>
                      {isOpen && (
                        <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] font-normal text-xs text-[#1F5C48]">
                          <strong>Pregunta de seminario:</strong> {item.seminarPrompt}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#475569] min-w-[190px]">{item.sample}</td>
                    <td className="py-3.5 px-4 text-[#0F172A] min-w-[200px]">{item.findings}</td>
                    <td className="py-3.5 pl-4 text-[#B45309] min-w-[210px]">{item.gap}</td>
                    <td className="py-3.5 pl-2 text-right text-[#475569]">
                      {isOpen ? <ChevronUp className="w-4 h-4 inline" /> : <ChevronDown className="w-4 h-4 inline" />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
