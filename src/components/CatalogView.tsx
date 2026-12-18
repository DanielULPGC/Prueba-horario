import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  SlidersHorizontal,
  AlertTriangle,
  CheckCircle2,
  Ban,
  ExternalLink,
  Upload,
  Trash2,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  Film,
} from 'lucide-react';
import {
  AgeGateStatus,
  FilmFilterId,
  GHIBLI_FILMS,
  GhibliFilm,
  VISUAL_ASSETS,
} from '../data/curriculumData';
import { EditorialImage } from './EditorialImage';

interface CatalogViewProps {
  onSendFilmToWorkshop: (film: GhibliFilm) => void;
}

interface UploadedStill {
  id: string;
  name: string;
  url: string;
  filmId: string;
  sceneNote: string;
}

const FILM_ARTWORK_MAP: Record<
  string,
  { src: string; alt: string; kicker: string; caption: string; bleedCrop?: boolean }
> = {
  totoro: {
    src: VISUAL_ASSETS.heroLaurisilva.src,
    alt: VISUAL_ASSETS.heroLaurisilva.alt,
    kicker: 'Puente Canarias · Monteverde',
    caption: 'Laurisilva, ecofilia y redes de cuidado vecinal',
    bleedCrop: VISUAL_ASSETS.heroLaurisilva.bleedCrop,
  },
  ponyo: {
    src: VISUAL_ASSETS.litoral.src,
    alt: VISUAL_ASSETS.litoral.alt,
    kicker: 'Puente Canarias · Litoral volcánico',
    caption: 'Charcos intermareales y convivencia costera',
    bleedCrop: VISUAL_ASSETS.litoral.bleedCrop,
  },
  nicky: {
    src: VISUAL_ASSETS.medianias.src,
    alt: VISUAL_ASSETS.medianias.alt,
    kicker: 'Puente Canarias · Barrio y oficios',
    caption: 'Autonomía personal, coeducación y acogida comunitaria',
    bleedCrop: VISUAL_ASSETS.medianias.bleedCrop,
  },
  arrietty: {
    src: VISUAL_ASSETS.arriettyJardin.src,
    alt: VISUAL_ASSETS.arriettyJardin.alt,
    kicker: 'Puente Canarias · Escala y alteridad',
    caption: 'Respeto a minorías y consumo responsable insular',
    bleedCrop: VISUAL_ASSETS.arriettyJardin.bleedCrop,
  },
  chihiro: {
    src: VISUAL_ASSETS.puertoAtlantico.src,
    alt: VISUAL_ASSETS.puertoAtlantico.alt,
    kicker: 'Puente Canarias · Encrucijada atlántica',
    caption: 'Emigración histórica, derechos infantiles y acogida',
    bleedCrop: VISUAL_ASSETS.puertoAtlantico.bleedCrop,
  },
  castillo: {
    src: VISUAL_ASSETS.castilloPaz.src,
    alt: VISUAL_ASSETS.castilloPaz.alt,
    kicker: 'Puente Canarias · Cultura de paz',
    caption: 'Diálogo intergeneracional y rechazo crítico a la guerra',
    bleedCrop: VISUAL_ASSETS.castilloPaz.bleedCrop,
  },
  pompoko: {
    src: VISUAL_ASSETS.barranco.src,
    alt: VISUAL_ASSETS.barranco.alt,
    kicker: 'Puente Canarias · Barrancos y territorio',
    caption: 'Agricultura tradicional frente a transformación urbana',
    bleedCrop: VISUAL_ASSETS.barranco.bleedCrop,
  },
  porco: {
    src: VISUAL_ASSETS.pausaMa.src,
    alt: VISUAL_ASSETS.pausaMa.alt,
    kicker: 'Puente Canarias · Memoria democrática y trabajo femenino',
    caption: 'Horizonte marino, antifascismo y protagonismo de las mujeres en oficios',
    bleedCrop: VISUAL_ASSETS.pausaMa.bleedCrop,
  },
  mononoke: {
    src: VISUAL_ASSETS.mononokeBosque.src,
    alt: VISUAL_ASSETS.mononokeBosque.alt,
    kicker: 'Frontera ICAA +12 · Solo fragmentos 6.º / ESO',
    caption: 'Dilemas ecosociales complejos sin villanos puros',
    bleedCrop: VISUAL_ASSETS.mononokeBosque.bleedCrop,
  },
  luciernagas: {
    src: VISUAL_ASSETS.lucesMemoria.src,
    alt: VISUAL_ASSETS.lucesMemoria.alt,
    kicker: 'Excluida Primaria · Reservar ESO',
    caption: 'Memoria histórica y protección frente a trauma bélico',
    bleedCrop: VISUAL_ASSETS.lucesMemoria.bleedCrop,
  },
};

const ALL_GALLERY_PLATES = [
  { id: 'hero', ...VISUAL_ASSETS.heroLaurisilva },
  { id: 'medianias', ...VISUAL_ASSETS.medianias },
  { id: 'litoral', ...VISUAL_ASSETS.litoral },
  { id: 'arrietty', ...VISUAL_ASSETS.arriettyJardin },
  { id: 'puerto', ...VISUAL_ASSETS.puertoAtlantico },
  { id: 'castillo', ...VISUAL_ASSETS.castilloPaz },
  { id: 'barranco', ...VISUAL_ASSETS.barranco },
  { id: 'mononoke', ...VISUAL_ASSETS.mononokeBosque },
  { id: 'luces', ...VISUAL_ASSETS.lucesMemoria },
  { id: 'pausa', ...VISUAL_ASSETS.pausaMa },
  { id: 'circulo', ...VISUAL_ASSETS.circuloPerspectiva },
  { id: 'aula', ...VISUAL_ASSETS.aulaDialogo },
];

const RUBRIC_DIMENSIONS = [
  { id: 0, label: '1. Mensaje y temas educativos' },
  { id: 1, label: '2. Adecuación evolutiva (6–12 años)' },
  { id: 2, label: '3. Diversidad y representación' },
  { id: 3, label: '4. Mensajes positivos y ética del cuidado' },
  { id: 4, label: '5. Impacto ambiental / ecosocial' },
  { id: 5, label: '6. Pertinencia CC. SS. (≥2 subbloques)' },
];

export function CatalogView({ onSendFilmToWorkshop }: CatalogViewProps) {
  const [filter, setFilter] = useState<FilmFilterId>('all');
  const [cardVisualMode, setCardVisualMode] = useState<'ghibli' | 'canarias'>('ghibli');
  const [cardStillIndex, setCardStillIndex] = useState<Record<string, number>>({});
  const [selectedFilmName, setSelectedFilmName] = useState<string>('Mi vecino Totoro');
  const [ageGate, setAgeGate] = useState<AgeGateStatus>('apto');
  const [scores, setScores] = useState<[number, number, number, number, number, number]>([
    5, 5, 4, 5, 5, 5,
  ]);
  const [mediaTab, setMediaTab] = useState<'official' | 'local' | 'gallery'>('official');
  const [fototecaFilmId, setFototecaFilmId] = useState<string>('totoro');
  const [uploadedStills, setUploadedStills] = useState<UploadedStill[]>([]);
  const [uploadFilmId, setUploadFilmId] = useState<string>('totoro');
  const [lightboxState, setLightboxState] = useState<{
    items: Array<{
      src: string;
      fallbackSrc?: string;
      alt: string;
      kicker: string;
      caption: string;
      prompt?: string;
      bleedCrop?: boolean;
    }>;
    index: number;
  } | null>(null);

  const rubricRef = useRef<HTMLElement | null>(null);
  const uploadedStillsRef = useRef<UploadedStill[]>([]);
  uploadedStillsRef.current = uploadedStills;

  const filmsWithOfficialStills = GHIBLI_FILMS.filter(
    (f) => f.officialStills && f.officialStills.length > 0
  );
  const totalOfficialStills = filmsWithOfficialStills.reduce(
    (sum, f) => sum + (f.officialStills?.length ?? 0),
    0
  );
  const activeFototecaFilm =
    filmsWithOfficialStills.find((f) => f.id === fototecaFilmId) ?? filmsWithOfficialStills[0];

  const stepCardStill = (filmId: string, totalStills: number, delta: number) => {
    setCardStillIndex((prev) => {
      const current = prev[filmId] ?? 0;
      const next = (current + delta + totalStills) % totalStills;
      return { ...prev, [filmId]: next };
    });
  };

  useEffect(() => {
    return () => {
      uploadedStillsRef.current.forEach((still) => {
        URL.revokeObjectURL(still.url);
      });
    };
  }, []);

  useEffect(() => {
    if (!lightboxState) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxState(null);
      } else if (e.key === 'ArrowRight' && lightboxState.items.length > 1) {
        setLightboxState((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
        );
      } else if (e.key === 'ArrowLeft' && lightboxState.items.length > 1) {
        setLightboxState((prev) =>
          prev
            ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length }
            : null
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxState]);

  const activeLightboxItem = lightboxState ? lightboxState.items[lightboxState.index] : null;

  const filteredFilms =
    filter === 'all'
      ? GHIBLI_FILMS
      : GHIBLI_FILMS.filter((f) => f.cycles.includes(filter));

  const loadFilmIntoRubric = (film: GhibliFilm) => {
    setSelectedFilmName(film.title);
    setAgeGate(film.ageGate);
    setScores([...film.rubricPreset] as [number, number, number, number, number, number]);
    rubricRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleScoreChange = (idx: number, val: number) => {
    setScores((prev) => {
      const next = [...prev] as [number, number, number, number, number, number];
      next[idx] = val;
      return next;
    });
  };

  const handleStillFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const newItems: UploadedStill[] = [];
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const objectUrl = URL.createObjectURL(file);
      newItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        url: objectUrl,
        filmId: uploadFilmId,
        sceneNote: '',
      });
    });
    if (newItems.length > 0) {
      setUploadedStills((prev) => [...newItems, ...prev]);
    }
    e.target.value = '';
  };

  const handleRemoveStill = (id: string) => {
    setUploadedStills((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleUpdateStillNote = (id: string, note: string) => {
    setUploadedStills((prev) =>
      prev.map((item) => (item.id === id ? { ...item, sceneNote: note } : item))
    );
  };

  const total = scores.reduce((acc, v) => acc + v, 0);
  const dim6 = scores[5];

  const verdict = (() => {
    if (ageGate === 'noapto') {
      return {
        tone: 'alert' as const,
        statusLabel: 'BLOQUEO · NO APTA EN PRIMARIA',
        title: 'Excluida de visionado íntegro en Educación Primaria',
        desc: 'El filtro ético y de calificación ICAA (+12 o riesgo de estrés empático traumático) prevalece sobre la puntuación numérica. Reservar para Educación Secundaria Obligatoria (ESO).',
      };
    }
    if (ageGate === 'frontera') {
      return {
        tone: 'warn' as const,
        statusLabel: 'FRONTERA +12 · SOLO FRAGMENTOS',
        title: 'No proyectar íntegramente · Uso acotado en 6.º',
        desc: 'Por respeto a la calificación ICAA +12, solo debe emplearse mediante secuencias breves seleccionadas bajo el art. 32 TRLPI y con información previa a las familias.',
      };
    }
    if (dim6 < 3) {
      return {
        tone: 'warn' as const,
        statusLabel: 'ATENCIÓN · BAJA PERTINENCIA SOCIAL',
        title: 'Riesgo de sesgo unidimensional (ecologista o recreativo)',
        desc: `Aunque alcanza ${total}/30 puntos, la 6.ª dimensión (Ciencias Sociales) es inferior a 3. Verifica que la obra active al menos dos subbloques de Sociedades y territorios y Contenidos Canarios.`,
      };
    }
    if (total >= 27) {
      return {
        tone: 'safe' as const,
        statusLabel: 'APTA · ÓPTIMA 1.ER Y 2.º CICLO',
        title: 'Óptima para 1.er y 2.º Ciclo de Primaria (6–10 años)',
        desc: 'Excelente equilibrio entre claridad narrativa, seguridad emocional (EMOCREA), ética del cuidado y pertinencia curricular en Ciencias Sociales.',
      };
    }
    if (total >= 23) {
      return {
        tone: 'safe' as const,
        statusLabel: 'APTA · IDÓNEA 2.º Y 3.ER CICLO',
        title: 'Idónea para 2.º y 3.er Ciclo de Primaria (8–12 años)',
        desc: 'Supera el filtro de protección de menores y acredita alta densidad social. Requiere visionado fragmentado y triangulación con fuentes reales de Canarias.',
      };
    }
    if (total >= 19) {
      return {
        tone: 'safe' as const,
        statusLabel: 'APTA CON MEDIACIÓN · 3.ER CICLO',
        title: 'Apta para 3.er Ciclo (10–12 años) con mediación cultural intensa',
        desc: 'Su densidad simbólica o folclórica exige contextualización previa, pausas reflexivas y rutinas de toma de perspectiva del Project Zero.',
      };
    }
    return {
      tone: 'alert' as const,
      statusLabel: 'NO RECOMENDADA · ≤18 PUNTOS',
      title: 'Insuficiente adecuación para una SdA de Ciencias Sociales',
      desc: 'La puntuación global no alcanza el umbral mínimo pedagógico o curricular para articular una Situación de Aprendizaje en Primaria.',
    };
  })();

  return (
    <div className="space-y-10">
      {/* Header */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-medium text-[#475569]">
              Bloque 3 · Curaduría filmográfica, fotogramas oficiales (ghibli.jp) y salvaguardas ICAA
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
              Catálogo curado de Studio Ghibli, fototeca oficial y rúbrica de selección
            </h1>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              Adecuar cada película a los objetivos curriculares fue el mayor reto docente (5/9 docentes en el piloto). Alterna entre los <strong className="text-[#0F172A]">fotogramas oficiales de Studio Ghibli</strong> y las <strong className="text-[#0F172A]">láminas puente con Canarias</strong>, evalúa cada obra con la rúbrica corregida o envíala al Taller SdA.
            </p>
          </div>

          <div className="inline-flex p-1 bg-[#F1F5F9] rounded-lg text-xs shrink-0 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setCardVisualMode('ghibli')}
              className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cardVisualMode === 'ghibli'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Fotogramas oficiales (ghibli.jp)
            </button>
            <button
              type="button"
              onClick={() => setCardVisualMode('canarias')}
              className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cardVisualMode === 'canarias'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Láminas puente Canarias
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap p-1 bg-[#F1F5F9] rounded-lg text-xs shrink-0">
            {[
              { id: 'all', label: `Todas (${GHIBLI_FILMS.length})` },
              { id: 'c1', label: '1.er Ciclo' },
              { id: 'c2', label: '2.º Ciclo' },
              { id: 'c3', label: '3.er Ciclo' },
              { id: 'cautela', label: 'Frontera +12 / Excluidas' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id as FilmFilterId)}
                className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === opt.id
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <p className="text-[11px] font-mono text-[#64748B]">
            Fotogramas oficiales: © Studio Ghibli (archivo público ghibli.jp · uso educativo no comercial)
          </p>
        </div>
      </section>

      {/* Films Grid: Official ghibli.jp stills + Canary Islands Ghibli artwork toggle */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredFilms.map((film) => {
          const isRestricted = film.severity === 'restricted';
          const statusColor = isRestricted
            ? 'text-[#B91C1C]'
            : film.severity === 'mediated'
              ? 'text-[#B45309]'
              : 'text-[#1F5C48]';
          const artwork = FILM_ARTWORK_MAP[film.id];
          const officialStills = film.officialStills ?? [];
          const hasOfficialStills = officialStills.length > 0;
          const activeIdx = cardStillIndex[film.id] ?? 0;
          const showOfficial = cardVisualMode === 'ghibli' && hasOfficialStills;

          const displaySrc = showOfficial ? officialStills[activeIdx] : artwork.src;
          const displayKicker = showOfficial
            ? `© Studio Ghibli · Fotograma oficial ${activeIdx + 1}/${officialStills.length}`
            : artwork.kicker;
          const displayCaption = showOfficial
            ? `${film.title} (${film.originalTitleJa})`
            : artwork.caption;

          return (
            <article
              key={film.id}
              className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3.5">
                <div className="relative group">
                  <EditorialImage
                    src={displaySrc}
                    fallbackSrc={showOfficial ? artwork.src : undefined}
                    alt={
                      showOfficial
                        ? `Fotograma oficial de ${film.title} (© Studio Ghibli)`
                        : artwork.alt
                    }
                    kicker={displayKicker}
                    caption={displayCaption}
                    bleedCrop={!showOfficial && artwork.bleedCrop}
                    aspectClass="aspect-[16/10]"
                  />

                  {showOfficial && officialStills.length > 1 && (
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => stepCardStill(film.id, officialStills.length, -1)}
                        aria-label={`Fotograma anterior de ${film.title}`}
                        className="p-1 rounded-md bg-black/55 text-white opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepCardStill(film.id, officialStills.length, 1)}
                        aria-label={`Fotograma siguiente de ${film.title}`}
                        className="p-1 rounded-md bg-black/55 text-white opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (showOfficial) {
                        setLightboxState({
                          index: activeIdx,
                          items: officialStills.map((url, idx) => ({
                            src: url,
                            fallbackSrc: artwork.src,
                            alt: `Fotograma oficial ${idx + 1} de ${film.title} (© Studio Ghibli)`,
                            kicker: `© Studio Ghibli · Fotograma oficial ${idx + 1}/${officialStills.length}`,
                            caption: `${film.title} (${film.originalTitleJa})`,
                            prompt: `Puente Canarias: ${film.canariasBridge} · EMOCREA: ${film.emocreaAxes}`,
                          })),
                        });
                      } else {
                        setLightboxState({
                          index: 0,
                          items: [
                            {
                              src: artwork.src,
                              alt: artwork.alt,
                              kicker: artwork.kicker,
                              caption: artwork.caption,
                              prompt: `Puente Canarias: ${film.canariasBridge}`,
                              bleedCrop: artwork.bleedCrop,
                            },
                          ],
                        });
                      }
                    }}
                    aria-label={`Ampliar imagen de ${film.title}`}
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-md bg-black/55 text-white opacity-85 hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <p className={`text-xs font-semibold ${statusColor}`}>
                    {film.cycleLabel} · {film.duration}
                  </p>
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-serif text-lg font-semibold text-[#0F172A] leading-snug">
                      {film.title}
                    </h2>
                    <span className="text-[11px] text-[#64748B] shrink-0">
                      {film.originalTitleJa}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569]">
                    {film.directorYear} · {film.ageBadge}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] space-y-2 text-xs text-[#475569] leading-relaxed">
                  <p>
                    <strong className="text-[#0F172A]">Ejes CC. SS.:</strong> {film.axes}
                  </p>
                  <p>
                    <strong className="text-[#1F5C48]">Empatía y EMOCREA:</strong> {film.empathy} {film.emocreaAxes}
                  </p>
                  <p>
                    <strong className="text-[#1E5B88]">Puente con Canarias:</strong> {film.canariasBridge}
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#E2E8F0]">
                <p className="text-[11px] text-[#B45309] leading-relaxed">
                  <strong>Mediación y cautela:</strong> {film.caution}
                </p>

                {film.officialStillsUrl ? (
                  <a
                    href={film.officialStillsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E5B88] hover:underline"
                  >
                    <span>Fotogramas oficiales (archivo ghibli.jp)</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <p className="text-[11px] text-[#64748B]">
                    Sin banco público en ghibli.jp (derechos de distribución externos · obra reservada a ESO).
                  </p>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadFilmIntoRubric(film)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Evaluar rúbrica</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendFilmToWorkshop(film)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1F5C48] hover:bg-[#164435] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Usar en SdA</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Fototeca de Aula: Official ghibli.jp Stills Viewer, Local Workbench & 12 Canary Plates */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-xs font-medium text-[#1E5B88]">
              Recurso visual para proyección en seminario · Archivo oficial ghibli.jp y Art. 32 TRLPI
            </p>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#0F172A]">
              Fototeca de aula: {totalOfficialStills} fotogramas oficiales de Studio Ghibli y galería de Canarias
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              Studio Ghibli ofrece oficialmente 50 fotogramas originales por película en <strong className="text-[#0F172A]">ghibli.jp</strong> para uso no comercial dentro del sentido común. Explora aquí una selección curada lista para proyectar en el aula universitaria, añade tus propias capturas locales o consulta las 12 láminas puente con Canarias.
            </p>
          </div>

          <div className="inline-flex flex-wrap p-1 bg-[#F1F5F9] rounded-lg text-xs shrink-0">
            <button
              type="button"
              onClick={() => setMediaTab('official')}
              className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mediaTab === 'official'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Fotogramas oficiales ({totalOfficialStills})
            </button>
            <button
              type="button"
              onClick={() => setMediaTab('local')}
              className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mediaTab === 'local'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Mesa local (Art. 32)
            </button>
            <button
              type="button"
              onClick={() => setMediaTab('gallery')}
              className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mediaTab === 'gallery'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              12 láminas Canarias
            </button>
          </div>
        </div>

        {mediaTab === 'official' ? (
          <div className="space-y-5">
            {/* Film selector strip */}
            <div className="flex flex-wrap items-center gap-2">
              {filmsWithOfficialStills.map((f) => {
                const isSelected = activeFototecaFilm.id === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFototecaFilmId(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-[#1F5C48] text-white border-[#1F5C48]'
                        : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[#1F5C48]/50'
                    }`}
                  >
                    {f.title}
                  </button>
                );
              })}
            </div>

            {/* Active film context + full archive link */}
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
                  <Film className="w-3.5 h-3.5 text-[#1F5C48]" />
                  <span>
                    {activeFototecaFilm.title} ({activeFototecaFilm.originalTitleJa}) · {activeFototecaFilm.directorYear}
                  </span>
                </div>
                <p className="text-[#475569]">
                  <strong className="text-[#1E5B88]">Guía de lectura BFI / EMOCREA:</strong> Analiza encuadre, paleta cromática y pausas <em>ma</em> para vincular la escena con: {activeFototecaFilm.canariasBridge}
                </p>
              </div>
              {activeFototecaFilm.officialStillsUrl && (
                <a
                  href={activeFototecaFilm.officialStillsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1E5B88] bg-[#EDF4F9] hover:bg-[#DCEAF4] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Ver los 50 en ghibli.jp</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {/* 4-Still Official Projection Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(activeFototecaFilm.officialStills ?? []).map((stillUrl, idx, list) => {
                const fallbackArt = FILM_ARTWORK_MAP[activeFototecaFilm.id];
                const kicker = `© Studio Ghibli · Escena oficial ${idx + 1}/${list.length}`;
                const caption = `${activeFototecaFilm.title} (${activeFototecaFilm.cycleLabel})`;
                return (
                  <button
                    key={stillUrl}
                    type="button"
                    onClick={() =>
                      setLightboxState({
                        index: idx,
                        items: list.map((u, i) => ({
                          src: u,
                          fallbackSrc: fallbackArt?.src,
                          alt: `Fotograma oficial ${i + 1} de ${activeFototecaFilm.title} (© Studio Ghibli)`,
                          kicker: `© Studio Ghibli · Escena oficial ${i + 1}/${list.length}`,
                          caption,
                          prompt: `Guía BFI / EMOCREA: ¿Qué comunican el encuadre, el color y la pausa ma? Contraste Canarias: ${activeFototecaFilm.canariasBridge}`,
                        })),
                      })
                    }
                    className="text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C48] rounded-lg"
                  >
                    <EditorialImage
                      src={stillUrl}
                      fallbackSrc={fallbackArt?.src}
                      alt={`Fotograma oficial ${idx + 1} de ${activeFototecaFilm.title} (© Studio Ghibli)`}
                      kicker={kicker}
                      caption={caption}
                      aspectClass="aspect-[16/10]"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ) : mediaTab === 'local' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Official ghibli.jp links */}
            <div className="lg:col-span-5 space-y-4">
              <div className="space-y-1">
                <h3 className="font-serif text-base font-semibold text-[#0F172A]">
                  1. Banco oficial completo de fotogramas (ghibli.jp)
                </h3>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Abre la galería oficial de Studio Ghibli, descarga los fotogramas de las escenas clave de tu Situación de Aprendizaje y cárgalos en la mesa derecha para anotarlos en clase.
                </p>
              </div>

              <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg">
                {GHIBLI_FILMS.filter((f) => Boolean(f.officialStillsUrl)).map((film) => (
                  <div
                    key={film.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-[#0F172A]">{film.title}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {film.originalTitleJa} · {film.cycleLabel}
                      </div>
                    </div>
                    <a
                      href={film.officialStillsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#1E5B88] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Abrir 50 fotogramas</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Local Classroom Still Analysis Workbench */}
            <div className="lg:col-span-7 space-y-4">
              <div className="space-y-1">
                <h3 className="font-serif text-base font-semibold text-[#0F172A]">
                  2. Mesa local de análisis de fotogramas (Lectura crítica BFI + EMOCREA)
                </h3>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Los archivos se muestran únicamente en tu sesión local del navegador (no se suben a servidores externos), cumpliendo el entorno cerrado de aula del art. 32 TRLPI.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="still-film-select" className="font-semibold text-[#0F172A] whitespace-nowrap">
                    Obra:
                  </label>
                  <select
                    id="still-film-select"
                    value={uploadFilmId}
                    onChange={(e) => setUploadFilmId(e.target.value)}
                    className="bg-white border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0F172A]"
                  >
                    {GHIBLI_FILMS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.title}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1F5C48] hover:bg-[#164435] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Cargar fotogramas locales (.jpg / .png)</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleStillFilesSelected}
                    className="sr-only"
                  />
                </label>
              </div>

              {uploadedStills.length === 0 ? (
                <div className="p-6 rounded-lg border border-dashed border-[#CBD5E1] text-center space-y-2">
                  <p className="text-sm font-medium text-[#0F172A]">
                    Ningún fotograma local cargado en esta sesión todavía
                  </p>
                  <p className="text-xs text-[#475569] max-w-md mx-auto leading-relaxed">
                    Descarga cualquier fotograma adicional desde los enlaces de <strong className="text-[#0F172A]">ghibli.jp</strong> a la izquierda y cárgalo aquí para añadir notas de aula y preguntas de análisis audiovisual.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {uploadedStills.map((still) => {
                    const filmObj = GHIBLI_FILMS.find((f) => f.id === still.filmId);
                    return (
                      <div
                        key={still.id}
                        className="border border-[#E2E8F0] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start"
                      >
                        <div className="sm:col-span-5">
                          <img
                            src={still.url}
                            alt={`Fotograma cargado de ${filmObj?.title ?? 'Studio Ghibli'}`}
                            className="w-full aspect-video object-cover rounded-md border border-[#E2E8F0]"
                          />
                        </div>
                        <div className="sm:col-span-7 space-y-2 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-semibold text-[#0F172A]">
                                {filmObj?.title ?? 'Studio Ghibli'}
                              </div>
                              <div className="font-mono text-[11px] text-[#64748B] truncate max-w-[240px]">
                                {still.name}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveStill(still.id)}
                              aria-label="Eliminar fotograma de la mesa"
                              className="p-1.5 text-[#475569] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-[11px] text-[#1E5B88]">
                            Guía BFI / EMOCREA: ¿Qué comunica el encuadre, la paleta de color o el silencio <em>ma</em>? ¿Qué siente el personaje y qué fuente canaria contrastamos?
                          </p>
                          <textarea
                            rows={2}
                            value={still.sceneNote}
                            onChange={(e) => handleUpdateStillNote(still.id, e.target.value)}
                            placeholder="Anota aquí la lectura de clase, minuto de la escena o preguntas para el alumnado..."
                            className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-[#475569]">
              Pulsa cualquier lámina para proyectarla a tamaño completo en clase. Colección completa de 12 ilustraciones en gouache estilo Ghibli conectadas con paisajes y aulas de Canarias.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ALL_GALLERY_PLATES.map((plate, idx) => (
                <button
                  key={plate.id}
                  type="button"
                  onClick={() =>
                    setLightboxState({
                      index: idx,
                      items: ALL_GALLERY_PLATES.map((p) => ({
                        src: p.src,
                        alt: p.alt,
                        kicker: p.kicker,
                        caption: p.caption,
                        bleedCrop: p.bleedCrop,
                      })),
                    })
                  }
                  className="text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C48] rounded-lg"
                >
                  <EditorialImage
                    src={plate.src}
                    alt={plate.alt}
                    kicker={plate.kicker}
                    caption={plate.caption}
                    bleedCrop={plate.bleedCrop}
                    aspectClass="aspect-[4/3]"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Interactive Corrected Rubric Simulator */}
      <section
        ref={rubricRef}
        className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-8 space-y-6 scroll-mt-24"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-xs font-medium text-[#1F5C48]">
              Rúbrica ampliada de selección filmográfica (0–30 puntos) · Corrección a García Gómez et al. (2025)
            </p>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#0F172A]">
              Simulador de evaluación previa para Ciencias Sociales
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              Integra las dos salvaguardas obligatorias que faltaban en la rúbrica piloto original (25 pts): (1) <strong className="text-[#0F172A]">Filtro excluyente ICAA / protección emocional</strong> y (2) <strong className="text-[#0F172A]">6.ª dimensión de Pertinencia en Ciencias Sociales</strong> (exigiendo al menos dos subbloques de <em>Sociedades y territorios</em>).
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs shrink-0">
            <label htmlFor="preset-film-select" className="font-medium text-[#475569] whitespace-nowrap">
              Cargar perfil de obra:
            </label>
            <select
              id="preset-film-select"
              value={selectedFilmName}
              onChange={(e) => {
                const f = GHIBLI_FILMS.find((item) => item.title === e.target.value);
                if (f) loadFilmIntoRubric(f);
              }}
              className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
            >
              {GHIBLI_FILMS.map((f) => (
                <option key={f.id} value={f.title}>
                  {f.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls */}
          <div className="lg:col-span-7 space-y-5">
            <div className="p-4 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-[#B45309]">
                  Paso 0 · Filtro Excluyente Previo (ICAA y Protección Emocional)
                </div>
                <p className="text-xs text-[#475569]">
                  ¿La obra es apta para menores de 12 años y carece de violencia gráfica o duelo traumático?
                </p>
              </div>
              <select
                aria-label="Filtro excluyente previo de edad ICAA"
                value={ageGate}
                onChange={(e) => setAgeGate(e.target.value as AgeGateStatus)}
                className="bg-white border border-[#D97706]/40 rounded-lg px-3 py-2 text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#B45309] shrink-0"
              >
                <option value="apto">Apta para el ciclo (Pasa filtro)</option>
                <option value="frontera">Frontera +12 (Solo fragmentos en 6.º)</option>
                <option value="noapto">No apta / Trauma (Reservar ESO)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              {RUBRIC_DIMENSIONS.map((dim) => (
                <div key={dim.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor={`dim-slider-${dim.id}`} className="font-medium text-[#0F172A]">
                      {dim.label}
                    </label>
                    <span className="font-mono font-semibold text-[#1F5C48] tabular-nums">
                      {scores[dim.id]} / 5
                    </span>
                  </div>
                  <input
                    id={`dim-slider-${dim.id}`}
                    type="range"
                    min={0}
                    max={5}
                    step={1}
                    value={scores[dim.id]}
                    onChange={(e) => handleScoreChange(dim.id, Number(e.target.value))}
                    className="w-full h-2 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-[#64748B] tabular-nums">
                    <span>0</span>
                    <span>1</span>
                    <span>2</span>
                    <span>3</span>
                    <span>4</span>
                    <span>5</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Verdict Panel */}
          <div
            className={`lg:col-span-5 rounded-xl border p-6 space-y-4 ${
              verdict.tone === 'alert'
                ? 'bg-[#FEF2F2] border-[#FECACA]'
                : verdict.tone === 'warn'
                  ? 'bg-[#FFFBEB] border-[#FDE68A]'
                  : 'bg-[#ECF6F2] border-[#A7F3D0]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold ${
                  verdict.tone === 'alert'
                    ? 'text-[#B91C1C]'
                    : verdict.tone === 'warn'
                      ? 'text-[#B45309]'
                      : 'text-[#1F5C48]'
                }`}
              >
                {verdict.tone === 'alert' ? (
                  <Ban className="w-4 h-4" />
                ) : verdict.tone === 'warn' ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>{verdict.statusLabel}</span>
              </span>
              <span className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                {total} / 30 pts
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-[#475569]">
                Obra evaluada: <strong className="text-[#0F172A]">{selectedFilmName}</strong>
              </p>
              <h3 className="font-serif text-lg font-semibold text-[#0F172A]">{verdict.title}</h3>
              <p className="text-xs text-[#334155] leading-relaxed">{verdict.desc}</p>
            </div>

            <div className="pt-3 border-t border-black/10 text-[11px] text-[#334155] space-y-1">
              <p className="font-semibold text-[#0F172A]">Escala orientativa (sobre 30 puntos):</p>
              <p className="font-mono tabular-nums">27–30 pts · Óptima para 1.er–2.º ciclo (alta claridad narrativa y cuidado).</p>
              <p className="font-mono tabular-nums">23–26 pts · Idónea para 2.º–3.er ciclo (requiere andamiaje de fuentes).</p>
              <p className="font-mono tabular-nums">19–22 pts · Solo 3.er ciclo con mediación cultural y visionado fragmentado.</p>
              <p className="font-mono tabular-nums">≤18 pts o filtro +12 · No apta para visionado íntegro en Primaria.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Lightbox Modal for Classroom Projection */}
      {lightboxState && activeLightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Proyección ampliada de lámina o fotograma didáctico"
          onClick={() => setLightboxState(null)}
        >
          <div
            className="bg-white rounded-xl overflow-hidden max-w-4xl w-full shadow-2xl border border-[#E2E8F0]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#E2E8F0]">
              <div>
                <p className="font-mono text-[11px] text-[#1F5C48]">
                  {activeLightboxItem.kicker}
                  {lightboxState.items.length > 1
                    ? ` · Vista ${lightboxState.index + 1} de ${lightboxState.items.length}`
                    : ''}
                </p>
                <p className="font-serif text-base font-semibold text-[#0F172A]">
                  {activeLightboxItem.caption}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {lightboxState.items.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxState((prev) =>
                          prev
                            ? {
                                ...prev,
                                index:
                                  (prev.index - 1 + prev.items.length) % prev.items.length,
                              }
                            : null
                        )
                      }
                      aria-label="Imagen anterior"
                      className="p-2 text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxState((prev) =>
                          prev
                            ? { ...prev, index: (prev.index + 1) % prev.items.length }
                            : null
                        )
                      }
                      aria-label="Imagen siguiente"
                      className="p-2 text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxState(null)}
                  aria-label="Cerrar proyección"
                  className="p-2 text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-[#0F172A] overflow-hidden">
              <img
                src={activeLightboxItem.src}
                alt={activeLightboxItem.alt}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (
                    activeLightboxItem.fallbackSrc &&
                    e.currentTarget.src !== activeLightboxItem.fallbackSrc
                  ) {
                    e.currentTarget.src = activeLightboxItem.fallbackSrc;
                  }
                }}
                className={`w-full max-h-[70vh] object-contain mx-auto ${
                  activeLightboxItem.bleedCrop ? 'scale-[1.07]' : ''
                }`}
              />
            </div>
            {activeLightboxItem.prompt && (
              <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] text-xs text-[#334155] leading-relaxed">
                {activeLightboxItem.prompt}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
