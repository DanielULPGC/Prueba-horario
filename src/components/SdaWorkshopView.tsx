import { ChangeEvent, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Ban,
  Copy,
  Check,
  Printer,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  ExternalLink,
  Plus,
  Library,
  CalendarClock,
  Trash2,
  ClipboardCheck,
} from 'lucide-react';
import {
  ABC_PHASES,
  CANARY_PRIMARY_SOURCES,
  CMNSC_COMPETENCIES,
  CONTENIDOS_CANARIOS_CATALOG,
  CYCLE_CURRICULA,
  CycleId,
  DEFAULT_PEER_REVIEW,
  DUA_MEASURES_CATALOG,
  EMOCREA_AXES,
  EVALUATION_TOOLS_CATALOG,
  EVCE_AXES,
  GHIBLI_FILMS,
  LEGAL_SCENARIOS,
  LegalModeId,
  SdaDraft,
  SessionPhaseLabel,
  SessionPlanItem,
  UNIVERSITY_SDA_RUBRIC,
  UniversityPeerReview,
  VISUAL_ASSETS,
  buildDefaultSessionPlan,
  computeOperativeDescriptors,
  computePeerReviewScore,
  getFilmById,
} from '../data/curriculumData';
import { EditorialImage } from './EditorialImage';

interface SdaWorkshopViewProps {
  draft: SdaDraft;
  onChangeDraft: (next: SdaDraft) => void;
  onLoadTemplate: (key: 'sda1' | 'sda2' | 'sda3') => void;
  onResetDraft: () => void;
  onCopyStructured: () => void;
  onOpenPrintPreview: () => void;
  copiedToast: boolean;
}

export interface AuditCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  statusText: string;
  detail: string;
}

export function evaluateSdaAudit(draft: SdaDraft): AuditCheck[] {
  const film = getFilmById(draft.filmId);

  // 1. Filtro ICAA y edad
  let ageCheck: AuditCheck;
  if (film.ageGate === 'noapto') {
    ageCheck = {
      id: 'age',
      label: '1. Filtro ICAA y protección emocional',
      status: 'fail',
      statusText: 'Bloqueo',
      detail: `${film.title} está excluida en Primaria por riesgo traumático (+12). Sustituir por El castillo ambulante.`,
    };
  } else if (film.ageGate === 'frontera') {
    if (draft.course === '6.º de Primaria' && draft.legalMode === 'fragmentos') {
      ageCheck = {
        id: 'age',
        label: '1. Filtro ICAA y protección emocional',
        status: 'warn',
        statusText: 'Atención',
        detail: `${film.title} es frontera +12: válida solo con fragmentos breves en 6.º e información previa a familias.`,
      };
    } else {
      ageCheck = {
        id: 'age',
        label: '1. Filtro ICAA y protección emocional',
        status: 'fail',
        statusText: 'Bloqueo',
        detail: `${film.title} tiene calificación +12 ICAA. Solo se admite en fragmentos acotados en 6.º de Primaria.`,
      };
    }
  } else if (!film.cycles.includes(draft.cycle)) {
    ageCheck = {
      id: 'age',
      label: '1. Filtro ICAA y protección emocional',
      status: 'warn',
      statusText: 'Atención',
      detail: `${film.title} está recomendada prioritariamente para ${film.cycleLabel}. Ajusta el ciclo o justifica el andamiaje.`,
    };
  } else if (film.id === 'porco' && draft.course === '5.º de Primaria') {
    ageCheck = {
      id: 'age',
      label: '1. Filtro ICAA y protección emocional',
      status: 'warn',
      statusText: 'Mediación 6.º',
      detail:
        'Porco Rosso es apta (ICAA), pero por su densidad histórica (Europa 1929, antifascismo y consumo de tabaco/alcohol de época) se recomienda específicamente para 6.º de Primaria.',
    };
  } else {
    ageCheck = {
      id: 'age',
      label: '1. Filtro ICAA y protección emocional',
      status: 'pass',
      statusText: 'Cumple',
      detail: `${film.title} es evolutiva y legalmente adecuada para ${draft.course}.`,
    };
  }

  // 2. Legalidad TRLPI
  let legalCheck: AuditCheck;
  if (draft.legalMode === 'redes') {
    legalCheck = {
      id: 'legal',
      label: '2. Propiedad intelectual (TRLPI Art. 32)',
      status: 'fail',
      statusText: 'Bloqueo',
      detail: 'Difundir en abierto secuencias protegidas infringe el art. 32 TRLPI y expone la imagen de menores.',
    };
  } else if (draft.legalMode === 'completa') {
    legalCheck = {
      id: 'legal',
      label: '2. Propiedad intelectual (TRLPI Art. 32)',
      status: 'warn',
      statusText: 'Requiere licencia',
      detail: 'Proyectar la película completa desde DVD/archivo exige licencia EGEDA–MPLC vigente en el centro.',
    };
  } else {
    legalCheck = {
      id: 'legal',
      label: '2. Propiedad intelectual (TRLPI Art. 32)',
      status: 'pass',
      statusText: 'Cumple',
      detail:
        draft.legalMode === 'fragmentos'
          ? 'Amparado por el límite educativo de ilustración de la enseñanza (art. 32 TRLPI).'
          : 'Plena cobertura legal mediante plataforma escolar licenciada (Aulafilm).',
    };
  }

  // 3. Superación del sesgo ecologista (Sánchez Domínguez, 2020)
  const socialCount = draft.cmnscCompetencies.length;
  const hasSocioculturalComp = draft.cmnscCompetencies.some((c) =>
    ['CE7', 'CE8', 'CE9'].includes(c)
  );
  const biasCheck: AuditCheck =
    socialCount >= 2 && hasSocioculturalComp
      ? {
          id: 'bias',
          label: '3. Superación del sesgo ecologista',
          status: 'pass',
          statusText: 'Cumple',
          detail: `Activa ${socialCount} competencias de CMNSC (${draft.cmnscCompetencies.join(', ')}) integrando dimensión histórica, diversa o cívica.`,
        }
      : {
          id: 'bias',
          label: '3. Superación del sesgo ecologista',
          status: 'warn',
          statusText: 'Sesgo ambiental',
          detail:
            socialCount >= 2
              ? 'Solo has seleccionado CE5 y CE6 (entorno/sostenibilidad). Añade al menos una competencia histórica, intercultural o democrática (CE7, CE8 o CE9).'
              : 'Selecciona al menos 2 competencias específicas incluyendo CE7, CE8 o CE9 para superar el sesgo ecologista.',
        };

  // 4. Anclaje Canarias + Fuentes reales
  const hasCanariasContent = draft.contenidosCanarios.length >= 1;
  const hasSources = draft.canariasSources.trim().length >= 25;
  const canariasCheck: AuditCheck =
    hasCanariasContent && hasSources
      ? {
          id: 'canarias',
          label: '4. Contenidos Canarios y fuentes reales',
          status: 'pass',
          statusText: 'Cumple',
          detail: `${draft.contenidosCanarios.length} contenido(s) canario(s) vinculados y fuentes locales definidas para triangular.`,
        }
      : {
          id: 'canarias',
          label: '4. Contenidos Canarios y fuentes reales',
          status: 'warn',
          statusText: 'Atención',
          detail: 'Marca al menos un Contenido Canario y concreta qué fuentes reales del entorno insular contrastará el alumnado.',
        };

  // 5. EMOCREA, EVCE y DUA
  const needsEvce = draft.cycle === 'c3';
  const hasEvce = !needsEvce || draft.evceAxis.trim().length > 10;
  const hasDua = draft.duaMeasures.length >= 2;
  const inclusionCheck: AuditCheck =
    draft.emocreaAxis && hasEvce && hasDua
      ? {
          id: 'inclusion',
          label: '5. EMOCREA, EVCE y medidas DUA',
          status: 'pass',
          statusText: 'Cumple',
          detail: `Integra EMOCREA${needsEvce ? ' + EVCE (3.er ciclo)' : ''} y ${draft.duaMeasures.length} medidas DUA de accesibilidad.`,
        }
      : {
          id: 'inclusion',
          label: '5. EMOCREA, EVCE y medidas DUA',
          status: 'warn',
          statusText: 'Atención',
          detail: 'Asegura el eje EMOCREA, selecciona al menos 2 medidas DUA y vincula EVCE si diseñas para 3.er ciclo.',
        };

  // 6. Evaluación formativa y transferencia
  const hasEval = draft.evaluationTools.length >= 1;
  const hasCoreTexts =
    draft.challengeQuestion.trim().length >= 15 && draft.finalProduct.trim().length >= 15;
  const evalCheck: AuditCheck =
    hasEval && hasCoreTexts
      ? {
          id: 'eval',
          label: '6. Pregunta-reto, producto y evaluación',
          status: 'pass',
          statusText: 'Cumple',
          detail: `${draft.evaluationTools.length} instrumento(s) evaluativo(s) alineados con pregunta-reto y producto transferible.`,
        }
      : {
          id: 'eval',
          label: '6. Pregunta-reto, producto y evaluación',
          status: 'warn',
          statusText: 'Atención',
          detail: 'Redacta la pregunta-reto, el producto final transferible y selecciona al menos un instrumento de evaluación.',
        };

  // 7. Criterios del ciclo y secuencia ABC completa (4 fases)
  const hasCriterios = draft.criteriosSelected.length >= 1;
  const completedPhases = [
    draft.phase1Notes,
    draft.phase2Notes,
    draft.phase3Notes,
    draft.phase4Notes,
  ].filter((p) => p.trim().length >= 15).length;
  const sequenceCheck: AuditCheck =
    hasCriterios && completedPhases === 4
      ? {
          id: 'sequence',
          label: '7. Criterios del ciclo y 4 fases ABC',
          status: 'pass',
          statusText: 'Cumple',
          detail: `${draft.criteriosSelected.length} criterio(s) del ciclo vinculados y secuencia completa en 4 fases ABC.`,
        }
      : {
          id: 'sequence',
          label: '7. Criterios del ciclo y 4 fases ABC',
          status: 'warn',
          statusText: 'Incompleto',
          detail: `Fases ABC desarrolladas: ${completedPhases}/4. Vincula al menos 1 criterio del ciclo y completa las 4 fases.`,
        };

  // 8. Validez evolutiva de instrumentos psicométricos vs. ciclo
  const hasTecaOrEmque = draft.evaluationTools.some(
    (t) => t.includes('TECA') || t.includes('EmQue-CA')
  );
  const hasEdi = draft.evaluationTools.some((t) => t.includes('Escala EDI'));
  const hasRtt = draft.evaluationTools.some((t) => t.includes('RTT de Flavell'));
  const cycleAgeRange = CYCLE_CURRICULA[draft.cycle].ageRange;

  let psychometricsCheck: AuditCheck;
  if (draft.evaluationTools.length === 0) {
    psychometricsCheck = {
      id: 'psychometrics',
      label: '8. Validez evolutiva (Psicometría)',
      status: 'warn',
      statusText: 'Pendiente',
      detail: 'Selecciona instrumentos de evaluación coherentes con el tramo evolutivo del ciclo.',
    };
  } else if (draft.cycle === 'c1' && (hasTecaOrEmque || hasEdi)) {
    psychometricsCheck = {
      id: 'psychometrics',
      label: '8. Validez evolutiva (Psicometría)',
      status: 'warn',
      statusText: 'Desajuste edad',
      detail:
        'TECA (10+ años), EmQue-CA (9–12 años) y EDI (5.º–6.º) superan el nivel lector de 1.er Ciclo (6–8 años). Sustituir por RTT de Flavell y diarios visuales/orales.',
    };
  } else if (draft.cycle === 'c2' && hasEdi) {
    psychometricsCheck = {
      id: 'psychometrics',
      label: '8. Validez evolutiva (Psicometría)',
      status: 'warn',
      statusText: 'Desajuste edad',
      detail:
        'La Escala EDI está validada para 5.º–6.º de Primaria (3.er Ciclo). En 2.º Ciclo prioriza rúbrica, listas de cotejo o RTT de Flavell.',
    };
  } else if (draft.cycle === 'c3' && hasRtt && !hasTecaOrEmque && !hasEdi) {
    psychometricsCheck = {
      id: 'psychometrics',
      label: '8. Validez evolutiva (Psicometría)',
      status: 'warn',
      statusText: 'Efecto techo',
      detail:
        'El RTT de Flavell (6–10 años) presenta efecto techo en 3.er Ciclo. Triangula la rúbrica con TECA, EmQue-CA o Escala EDI.',
    };
  } else {
    psychometricsCheck = {
      id: 'psychometrics',
      label: '8. Validez evolutiva (Psicometría)',
      status: 'pass',
      statusText: 'Cumple',
      detail: `Instrumentos alineados con el desarrollo cognitivo y lector del ciclo (${cycleAgeRange}).`,
    };
  }

  return [
    ageCheck,
    legalCheck,
    biasCheck,
    canariasCheck,
    inclusionCheck,
    evalCheck,
    sequenceCheck,
    psychometricsCheck,
  ];
}

export function SdaWorkshopView({
  draft,
  onChangeDraft,
  onLoadTemplate,
  onResetDraft,
  onCopyStructured,
  onOpenPrintPreview,
  copiedToast,
}: SdaWorkshopViewProps) {
  const [activePhase, setActivePhase] = useState<1 | 2 | 3 | 4>(1);
  const [showMethodGuide, setShowMethodGuide] = useState<boolean>(true);
  const [showSourcesBank, setShowSourcesBank] = useState<boolean>(false);
  const [sourcesBankFilter, setSourcesBankFilter] = useState<'recommended' | 'all'>('recommended');
  const [showSessionPlan, setShowSessionPlan] = useState<boolean>(true);
  const [showPeerReview, setShowPeerReview] = useState<boolean>(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const cycleData = CYCLE_CURRICULA[draft.cycle];
  const selectedFilm = getFilmById(draft.filmId);
  const operativeDescriptors = computeOperativeDescriptors(draft.cmnscCompetencies, draft.cycle);
  const auditChecks = evaluateSdaAudit(draft);
  const passedCount = auditChecks.filter((c) => c.status === 'pass').length;
  const hasBlocker = auditChecks.some((c) => c.status === 'fail');
  const sessionPlan = draft.sessionPlan ?? [];
  const peerReview: UniversityPeerReview = draft.peerReview ?? DEFAULT_PEER_REVIEW;
  const peerReviewTotal = computePeerReviewScore(peerReview);

  const updatePeerReview = (patch: Partial<UniversityPeerReview>) => {
    onChangeDraft({
      ...draft,
      peerReview: { ...peerReview, ...patch },
    });
  };

  const setPeerReviewCriterionScore = (criterionId: string, score: number) => {
    onChangeDraft({
      ...draft,
      peerReview: {
        ...peerReview,
        scores: { ...peerReview.scores, [criterionId]: score },
      },
    });
  };

  const visiblePrimarySources =
    sourcesBankFilter === 'recommended'
      ? CANARY_PRIMARY_SOURCES.filter((s) => s.recommendedFilms.includes(draft.filmId))
      : CANARY_PRIMARY_SOURCES;

  const updateField = <K extends keyof SdaDraft>(key: K, value: SdaDraft[K]) => {
    onChangeDraft({ ...draft, [key]: value });
  };

  const appendPrimarySource = (snippet: string) => {
    const current = draft.canariasSources.trim();
    if (current.includes(snippet)) return;
    const next = current ? `${current}\n• ${snippet}` : `• ${snippet}`;
    updateField('canariasSources', next);
  };

  const handleGenerateSessionPlan = () => {
    const generated = buildDefaultSessionPlan(selectedFilm.title, draft.cycle);
    onChangeDraft({
      ...draft,
      sessionPlan: generated,
      sessionsCount: generated.length,
    });
    setShowSessionPlan(true);
  };

  const handleAddSession = () => {
    const nextNum = sessionPlan.length + 1;
    const defaultPhase: SessionPhaseLabel =
      nextNum === 1
        ? 'Fase 1 · Antes'
        : nextNum <= 3
          ? 'Fase 2 · Durante'
          : nextNum <= 5
            ? 'Fase 3 · Profundización'
            : 'Fase 4 · Cierre';
    const newItem: SessionPlanItem = {
      id: `sess-${Date.now().toString(36)}-${nextNum}`,
      sessionNumber: nextNum,
      phase: defaultPhase,
      duration: '50 min',
      grouping: 'Equipos cooperativos (4)',
      activity: '',
      evidence: '',
    };
    const nextPlan = [...sessionPlan, newItem];
    onChangeDraft({
      ...draft,
      sessionPlan: nextPlan,
      sessionsCount: Math.max(draft.sessionsCount, nextPlan.length),
    });
    setShowSessionPlan(true);
  };

  const handleUpdateSession = (
    id: string,
    field: keyof Omit<SessionPlanItem, 'id' | 'sessionNumber'>,
    value: string
  ) => {
    const nextPlan = sessionPlan.map((item) =>
      item.id === id ? { ...item, [field]: value } : item
    );
    updateField('sessionPlan', nextPlan);
  };

  const handleRemoveSession = (id: string) => {
    const nextPlan = sessionPlan
      .filter((item) => item.id !== id)
      .map((item, idx) => ({ ...item, sessionNumber: idx + 1 }));
    onChangeDraft({
      ...draft,
      sessionPlan: nextPlan,
      sessionsCount: nextPlan.length > 0 ? nextPlan.length : draft.sessionsCount,
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const slug = (draft.title || 'borrador-sda-canarias')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'sda-canarias'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<SdaDraft>;
        if (!parsed || typeof parsed.title !== 'string' || !parsed.cycle) {
          setImportFeedback('Archivo no válido: selecciona un borrador .json exportado desde este taller.');
          return;
        }
        onChangeDraft({ ...draft, ...parsed });
        setImportFeedback(`Borrador «${parsed.title || 'Sin título'}» cargado correctamente.`);
        window.setTimeout(() => setImportFeedback(null), 3500);
      } catch {
        setImportFeedback('No se pudo leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCycleChange = (newCycle: CycleId) => {
    const targetCycle = CYCLE_CURRICULA[newCycle];
    onChangeDraft({
      ...draft,
      cycle: newCycle,
      course: targetCycle.courses[1] ?? targetCycle.courses[0],
      criteriosSelected: [targetCycle.criteriosCanarias[0]],
      evceAxis:
        newCycle === 'c3'
          ? EVCE_AXES[1]
          : 'Integración transversal desde CMNSC, EMOCREA y Acción Tutorial (área EVCE específica en 3.er ciclo).',
    });
  };

  const toggleArrayItem = (
    key: 'cmnscCompetencies' | 'criteriosSelected' | 'contenidosCanarios' | 'duaMeasures' | 'evaluationTools',
    item: string
  ) => {
    const current = draft[key];
    const next = current.includes(item)
      ? current.filter((v) => v !== item)
      : [...current, item];
    updateField(key, next);
  };

  const activePhaseObj = ABC_PHASES.find((p) => p.phase === activePhase) ?? ABC_PHASES[0];

  return (
    <div className="space-y-8">
      {/* Header + Template Switcher with Seminar Artwork */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#1F5C48]">
              Bloque 4 · Aplicación práctica universitaria · Decreto 211/2022 (Canarias)
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
              Taller guiado de Situaciones de Aprendizaje (ABC · Canarias)
            </h1>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              Diseña paso a paso una Situación de Aprendizaje lista para aplicar en un CEIP de Canarias, partiendo de uno de los tres modelos de referencia o desde cero. El panel lateral audita en tiempo real el cumplimiento curricular, ético (ICAA) y legal (TRLPI).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onLoadTemplate('sda1')}
              className="px-3 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Modelo 2.º (Totoro)
            </button>
            <button
              type="button"
              onClick={() => onLoadTemplate('sda2')}
              className="px-3 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Modelo 4.º (Nicky)
            </button>
            <button
              type="button"
              onClick={() => onLoadTemplate('sda3')}
              className="px-3 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Modelo 6.º (Chihiro)
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1E5B88] bg-[#EDF4F9] hover:bg-[#DCEAF4] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar .json</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1F5C48] bg-[#ECF6F2] hover:bg-[#D7EDE4] rounded-lg transition-colors whitespace-nowrap cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Importar .json</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportJson}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={onResetDraft}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
          </div>
          {importFeedback && (
            <p className="text-xs font-medium text-[#1F5C48]">{importFeedback}</p>
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col">
          <EditorialImage
            src={VISUAL_ASSETS.aulaDialogo.src}
            alt={VISUAL_ASSETS.aulaDialogo.alt}
            kicker={VISUAL_ASSETS.aulaDialogo.kicker}
            caption={VISUAL_ASSETS.aulaDialogo.caption}
            aspectClass="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[200px]"
          />
        </div>
      </section>

      {/* Collapsible Reference: 4-Phase ABC Sequence & Project Zero */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#475569]">Referencia metodológica · Endacott y Brooks + Project Zero + BFI</p>
            <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
              Arquitectura ABC en 4 fases y rutinas de pensamiento visible
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowMethodGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{showMethodGuide ? 'Contraer guía' : 'Desplegar guía'}</span>
            {showMethodGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showMethodGuide && (
          <div className="space-y-6 pt-3 border-t border-[#E2E8F0]">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {ABC_PHASES.map((p) => {
                const isActive = activePhase === p.phase;
                return (
                  <button
                    key={p.phase}
                    type="button"
                    onClick={() => setActivePhase(p.phase)}
                    className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1F5C48] text-white border-[#1F5C48]'
                        : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:border-[#1F5C48]/50'
                    }`}
                  >
                    <div className={`text-xs font-mono ${isActive ? 'text-white/80' : 'text-[#1F5C48]'}`}>
                      {p.moment}
                    </div>
                    <div className="font-serif font-semibold text-base mt-1">{p.shortTitle}</div>
                    <p className={`text-xs mt-1 leading-relaxed ${isActive ? 'text-white/90' : 'text-[#475569]'}`}>
                      {p.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-[#E2E8F0]">
              <div className="lg:col-span-7 space-y-2.5">
                <p className="text-xs font-medium text-[#1F5C48]">{activePhaseObj.subtitle}</p>
                <h3 className="font-serif text-base sm:text-lg font-semibold text-[#0F172A]">
                  {activePhaseObj.title}
                </h3>
                <ul className="space-y-2 text-xs sm:text-sm text-[#334155] list-disc pl-4">
                  {activePhaseObj.points.map((pt) => (
                    <li key={pt} className="leading-relaxed">{pt}</li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-5 lg:border-l lg:border-[#E2E8F0] lg:pl-6 space-y-4 text-xs">
                <EditorialImage
                  src={VISUAL_ASSETS.circuloPerspectiva.src}
                  alt={VISUAL_ASSETS.circuloPerspectiva.alt}
                  kicker={VISUAL_ASSETS.circuloPerspectiva.kicker}
                  caption={VISUAL_ASSETS.circuloPerspectiva.caption}
                  aspectClass="aspect-[16/9]"
                />
                <div className="space-y-1.5">
                  <p className="font-semibold text-[#1E5B88]">Rutina 1 · Círculo de Puntos de Vista (20–25 min)</p>
                  <p className="text-[#475569]">
                    Cada equipo adopta un actor del conflicto y responde 6 preguntas: (1) Desde quién observo, (2) Qué piensa, (3) Qué siente, (4) Qué necesita, (5) Qué teme perder y (6) Qué nueva pregunta surge.
                  </p>
                </div>
                <div className="pt-3 border-t border-[#E2E8F0] space-y-1.5">
                  <p className="font-semibold text-[#1F5C48]">Rutina 2 · Pensar en la Otra Cara (15–20 min)</p>
                  <p className="text-[#475569]">
                    Tras fijar su postura inicial ante un dilema, el alumnado analiza los argumentos, evidencias y emociones (miedo, desigualdad, trauma previo) de quien sostiene la postura contraria.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Two-zone Guided Builder + Live Normative Audit */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Zone: Guided SdA Editor */}
        <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-8 space-y-8">
          {/* Block A: Identification & Film */}
          <div className="space-y-4">
            <div className="space-y-0.5">
              <p className="text-xs font-mono text-[#1F5C48]">01 · IDENTIFICACIÓN Y RECURSO FÍLMICO</p>
              <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
                Datos técnicos, etapa y selección cinematográfica
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="sda-title" className="block font-semibold text-[#0F172A]">
                  Título de la Situación de Aprendizaje
                </label>
                <input
                  id="sda-title"
                  type="text"
                  value={draft.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="Ej.: Quién cuida a quién: redes vecinales y monteverde con Totoro"
                  className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sda-author" className="block font-semibold text-[#0F172A]">
                  Estudiante / Equipo docente universitario
                </label>
                <input
                  id="sda-author"
                  type="text"
                  value={draft.authorGroup}
                  onChange={(e) => updateField('authorGroup', e.target.value)}
                  placeholder="Nombre y apellidos o grupo de seminario"
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sda-subject" className="block font-semibold text-[#0F172A]">
                  Asignatura / Centro universitario
                </label>
                <input
                  id="sda-subject"
                  type="text"
                  value={draft.subjectUniversity}
                  onChange={(e) => updateField('subjectUniversity', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sda-cycle" className="block font-semibold text-[#0F172A]">
                  Ciclo (Decreto 211/2022)
                </label>
                <select
                  id="sda-cycle"
                  value={draft.cycle}
                  onChange={(e) => handleCycleChange(e.target.value as CycleId)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                >
                  <option value="c1">1.er Ciclo (1.º y 2.º · 6–8 años)</option>
                  <option value="c2">2.º Ciclo (3.º y 4.º · 8–10 años)</option>
                  <option value="c3">3.er Ciclo (5.º y 6.º · 10–12 años)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="sda-course" className="block font-semibold text-[#0F172A]">
                    Curso
                  </label>
                  <select
                    id="sda-course"
                    value={draft.course}
                    onChange={(e) => updateField('course', e.target.value)}
                    className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                  >
                    {cycleData.courses.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sda-sessions" className="block font-semibold text-[#0F172A]">
                    Sesiones
                  </label>
                  <input
                    id="sda-sessions"
                    type="number"
                    min={3}
                    max={16}
                    value={draft.sessionsCount}
                    onChange={(e) => updateField('sessionsCount', Math.max(1, Number(e.target.value) || 4))}
                    className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-mono tabular-nums text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sda-film" className="block font-semibold text-[#0F172A]">
                  Película de Studio Ghibli
                </label>
                <select
                  id="sda-film"
                  value={draft.filmId}
                  onChange={(e) => updateField('filmId', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                >
                  {GHIBLI_FILMS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.title} ({f.cycleLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sda-legal" className="block font-semibold text-[#0F172A]">
                  Modalidad de proyección (TRLPI)
                </label>
                <select
                  id="sda-legal"
                  value={draft.legalMode}
                  onChange={(e) => updateField('legalMode', e.target.value as LegalModeId)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                >
                  {Object.values(LEGAL_SCENARIOS).map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.buttonLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <strong className="text-[#0F172A]">{selectedFilm.title}:</strong> {selectedFilm.ageBadge}.{' '}
                <span className="text-[#1E5B88]">Puente Canarias: {selectedFilm.canariasBridge}</span>
              </div>
            </div>

            {draft.course === '5.º de Primaria' && (
              <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] leading-relaxed">
                <strong>Alerta empírica para 5.º de Primaria (García Gómez et al., 2025):</strong> En el estudio piloto se registró una caída motivacional significativa en 5.º curso (mediana <span className="font-mono tabular-nums">3,0 / 5</span>). Compénsala aumentando el reto cognitivo: combina <em>Pensar en la Otra Cara</em> con fuentes documentales complejas de Canarias y un producto final con audiencia real (pódcast o exposición).
              </div>
            )}
          </div>

          {/* Block B: Canary Islands Curriculum */}
          <div className="pt-6 border-t border-[#E2E8F0] space-y-5">
            <div className="space-y-0.5">
              <p className="text-xs font-mono text-[#1F5C48]">02 · FUNDAMENTACIÓN CURRICULAR (DECRETO 211/2022 · CANARIAS)</p>
              <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
                CMNSC, criterios del ciclo, EMOCREA, EVCE y Contenidos Canarios
              </h2>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">
                Competencias específicas de Conocimiento del Medio (selecciona al menos 2 para superar el sesgo ecologista):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CMNSC_COMPETENCIES.map((comp) => {
                  const checked = draft.cmnscCompetencies.includes(comp.code);
                  return (
                    <label
                      key={comp.code}
                      className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#ECF6F2] border-[#1F5C48]/40 text-[#0F172A]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleArrayItem('cmnscCompetencies', comp.code)}
                        className="mt-0.5 accent-[#1F5C48]"
                      />
                      <span>
                        <strong className="font-mono text-[#1F5C48]">{comp.code}</strong> · {comp.title}
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="pt-2 text-xs text-[#475569]">
                <span className="font-semibold text-[#0F172A]">
                  Descriptores Operativos del Perfil de Salida (automáticos · LOMLOE / Decreto 211/2022):
                </span>{' '}
                <span className="font-mono text-[#1F5C48] font-medium">
                  {operativeDescriptors.join(' · ')}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">
                Criterios de evaluación de CMNSC para {cycleData.shortLabel}:
              </p>
              <div className="space-y-2">
                {cycleData.criteriosCanarias.map((crit) => {
                  const checked = draft.criteriosSelected.includes(crit);
                  return (
                    <label
                      key={crit}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#EDF4F9] border-[#1E5B88]/40 text-[#0F172A]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleArrayItem('criteriosSelected', crit)}
                        className="mt-0.5 accent-[#1E5B88]"
                      />
                      <span>{crit}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label htmlFor="sda-emocrea" className="block font-semibold text-[#1E5B88]">
                  Eje EMOCREA (Obligatoria de 1.º a 6.º en Canarias)
                </label>
                <select
                  id="sda-emocrea"
                  value={draft.emocreaAxis}
                  onChange={(e) => updateField('emocreaAxis', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E5B88]"
                >
                  {EMOCREA_AXES.map((ax) => (
                    <option key={ax} value={ax}>{ax}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sda-evce" className="block font-semibold text-[#0F172A]">
                  Educación en Valores Cívicos y Éticos (EVCE · 3.er Ciclo)
                </label>
                {draft.cycle === 'c3' ? (
                  <select
                    id="sda-evce"
                    value={draft.evceAxis}
                    onChange={(e) => updateField('evceAxis', e.target.value)}
                    className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                  >
                    {EVCE_AXES.map((ax) => (
                      <option key={ax} value={ax}>{ax}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="sda-evce"
                    type="text"
                    value={draft.evceAxis}
                    onChange={(e) => updateField('evceAxis', e.target.value)}
                    className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#475569] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                  />
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">
                Contenidos Canarios y Agenda Canaria 2030:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CONTENIDOS_CANARIOS_CATALOG.map((cc) => {
                  const checked = draft.contenidosCanarios.includes(cc);
                  return (
                    <label
                      key={cc}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#ECF6F2] border-[#1F5C48]/40 text-[#0F172A]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleArrayItem('contenidosCanarios', cc)}
                        className="mt-0.5 accent-[#1F5C48]"
                      />
                      <span>{cc}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Block C: Challenge, Local Canary Sources & 4 ABC Phases */}
          <div className="pt-6 border-t border-[#E2E8F0] space-y-4 text-xs">
            <div className="space-y-0.5">
              <p className="text-xs font-mono text-[#1F5C48]">03 · RETO SOCIAL, FUENTES CANARIAS Y SECUENCIA ABC</p>
              <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
                Triangulación documental y desarrollo en 4 fases
              </h2>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sda-challenge" className="block font-semibold text-[#0F172A]">
                Pregunta-reto social (eje de la Situación de Aprendizaje)
              </label>
              <textarea
                id="sda-challenge"
                rows={2}
                value={draft.challengeQuestion}
                onChange={(e) => updateField('challengeQuestion', e.target.value)}
                placeholder="Formula una pregunta abierta que conecte el conflicto del filme con la realidad social del alumnado..."
                className="w-full px-3.5 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="sda-sources" className="block font-semibold text-[#0F172A]">
                  Fuentes reales del territorio canario para triangular con el filme
                </label>
                <button
                  type="button"
                  onClick={() => updateField('canariasSources', selectedFilm.canariasBridge)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E5B88] hover:underline cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Insertar puente sugerido para {selectedFilm.title}</span>
                </button>
              </div>
              <textarea
                id="sda-sources"
                rows={3}
                value={draft.canariasSources}
                onChange={(e) => updateField('canariasSources', e.target.value)}
                placeholder="Ej.: entrevistas familiares, planos del barrio, fotografías históricas del municipio, prensa local..."
                className="w-full px-3.5 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
              />

              {/* Toggleable Canary Islands Primary Sources Bank */}
              <div className="pt-1 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSourcesBank((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1F5C48] bg-[#ECF6F2] hover:bg-[#D7EDE4] rounded-lg transition-colors cursor-pointer"
                  >
                    <Library className="w-3.5 h-3.5" />
                    <span>
                      {showSourcesBank
                        ? 'Ocultar banco de fuentes reales de Canarias'
                        : `Abrir banco de fuentes reales de Canarias (${CANARY_PRIMARY_SOURCES.length} archivos)`}
                    </span>
                    {showSourcesBank ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {showSourcesBank && (
                    <div className="inline-flex p-0.5 bg-[#F1F5F9] rounded-md text-[11px]">
                      <button
                        type="button"
                        onClick={() => setSourcesBankFilter('recommended')}
                        className={`px-2.5 py-1 rounded-sm font-medium cursor-pointer ${
                          sourcesBankFilter === 'recommended'
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-[#475569]'
                        }`}
                      >
                        Sugeridas para {selectedFilm.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSourcesBankFilter('all')}
                        className={`px-2.5 py-1 rounded-sm font-medium cursor-pointer ${
                          sourcesBankFilter === 'all'
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-[#475569]'
                        }`}
                      >
                        Todos ({CANARY_PRIMARY_SOURCES.length})
                      </button>
                    </div>
                  )}
                </div>

                {showSourcesBank && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                    {(visiblePrimarySources.length > 0
                      ? visiblePrimarySources
                      : CANARY_PRIMARY_SOURCES
                    ).map((src) => {
                      const alreadyAdded = draft.canariasSources.includes(src.insertSnippet);
                      return (
                        <div
                          key={src.id}
                          className="bg-white border border-[#E2E8F0] rounded-lg p-3 flex flex-col justify-between space-y-2.5"
                        >
                          <div className="space-y-1">
                            <p className="font-mono text-[10px] text-[#1E5B88]">
                              {src.institution}
                            </p>
                            <h4 className="font-serif text-xs sm:text-sm font-semibold text-[#0F172A] leading-snug">
                              {src.name}
                            </h4>
                            <p className="text-[11px] text-[#475569] leading-relaxed">
                              {src.didacticUse}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E5B88] hover:underline whitespace-nowrap"
                            >
                              <span>Abrir archivo</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <button
                              type="button"
                              disabled={alreadyAdded}
                              onClick={() => appendPrimarySource(src.insertSnippet)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                alreadyAdded
                                  ? 'bg-[#ECF6F2] text-[#1F5C48] cursor-default'
                                  : 'bg-[#1F5C48] text-white hover:bg-[#164435] cursor-pointer'
                              }`}
                            >
                              {alreadyAdded ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Añadida</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3 h-3" />
                                  <span>Insertar en SdA</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sda-routine" className="block font-semibold text-[#0F172A]">
                Rutina de pensamiento visible (Project Zero)
              </label>
              <select
                id="sda-routine"
                value={draft.projectZeroRoutine}
                onChange={(e) =>
                  updateField('projectZeroRoutine', e.target.value as 'circulo' | 'otra-cara' | 'ambas')
                }
                className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
              >
                <option value="circulo">Círculo de Puntos de Vista (6 preguntas de descentración)</option>
                <option value="otra-cara">Ponte en su lugar / Pensar en la Otra Cara</option>
                <option value="ambas">Combinación progresiva de ambas rutinas (recomendado 3.er ciclo)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="sda-p1" className="block font-semibold text-[#0F172A]">Fase 1 · Preparación y mediación cultural</label>
                <textarea
                  id="sda-p1"
                  rows={3}
                  value={draft.phase1Notes}
                  onChange={(e) => updateField('phase1Notes', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="sda-p2" className="block font-semibold text-[#0F172A]">Fase 2 · Visionado fragmentado y pausas ma</label>
                <textarea
                  id="sda-p2"
                  rows={3}
                  value={draft.phase2Notes}
                  onChange={(e) => updateField('phase2Notes', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="sda-p3" className="block font-semibold text-[#0F172A]">Fase 3 · Fuentes canarias y diálogo</label>
                <textarea
                  id="sda-p3"
                  rows={3}
                  value={draft.phase3Notes}
                  onChange={(e) => updateField('phase3Notes', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="sda-p4" className="block font-semibold text-[#0F172A]">Fase 4 · Transferencia, creación y cierre</label>
                <textarea
                  id="sda-p4"
                  rows={3}
                  value={draft.phase4Notes}
                  onChange={(e) => updateField('phase4Notes', e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                />
              </div>
            </div>

            {/* Session-by-session timeline */}
            <div className="pt-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowSessionPlan((v) => !v)}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] hover:text-[#1F5C48] cursor-pointer"
                >
                  <CalendarClock className="w-4 h-4 text-[#1F5C48]" />
                  <span>
                    Cronograma sesión a sesión ({sessionPlan.length}{' '}
                    {sessionPlan.length === 1 ? 'sesión' : 'sesiones'})
                  </span>
                  {showSessionPlan ? (
                    <ChevronUp className="w-3.5 h-3.5 text-[#475569]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[#475569]" />
                  )}
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateSessionPlan}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1E5B88] bg-[#EDF4F9] hover:bg-[#DCEAF5] rounded-md transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Generar base (6 sesiones)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddSession}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1F5C48] bg-[#ECF6F2] hover:bg-[#D7EDE4] rounded-md transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Añadir sesión</span>
                  </button>
                </div>
              </div>

              {showSessionPlan && (
                <div className="space-y-2.5">
                  {sessionPlan.length === 0 ? (
                    <p className="text-xs text-[#475569] bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-lg p-4">
                      Aún no hay sesiones detalladas. Pulsa «Generar base (6 sesiones)» para crear un cronograma adaptado a {selectedFilm.title} y al {cycleData.shortLabel}, o añade sesiones una a una.
                    </p>
                  ) : (
                    sessionPlan.map((sess, index) => (
                      <div
                        key={sess.id}
                        className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-2 justify-between">
                          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                            <span className="font-mono text-[11px] font-semibold text-[#1F5C48] tabular-nums shrink-0">
                              Sesión {index + 1}
                            </span>
                            <select
                              aria-label={`Fase ABC de la sesión ${index + 1}`}
                              value={sess.phase}
                              onChange={(e) =>
                                handleUpdateSession(sess.id, 'phase', e.target.value)
                              }
                              className="px-2 py-1 bg-white border border-[#E2E8F0] rounded-md text-[11px] font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                            >
                              <option value="Fase 1 · Antes">Fase 1 · Antes</option>
                              <option value="Fase 2 · Durante">Fase 2 · Durante</option>
                              <option value="Fase 3 · Profundización">Fase 3 · Profundización</option>
                              <option value="Fase 4 · Cierre">Fase 4 · Cierre</option>
                            </select>
                            <input
                              type="text"
                              aria-label={`Duración de la sesión ${index + 1}`}
                              value={sess.duration}
                              onChange={(e) =>
                                handleUpdateSession(sess.id, 'duration', e.target.value)
                              }
                              placeholder="50 min"
                              className="w-20 px-2 py-1 bg-white border border-[#E2E8F0] rounded-md text-[11px] font-mono text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                            />
                            <input
                              type="text"
                              aria-label={`Agrupamiento de la sesión ${index + 1}`}
                              value={sess.grouping}
                              onChange={(e) =>
                                handleUpdateSession(sess.id, 'grouping', e.target.value)
                              }
                              placeholder="Ej.: Equipos cooperativos (4)"
                              className="flex-1 min-w-[140px] px-2 py-1 bg-white border border-[#E2E8F0] rounded-md text-[11px] text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveSession(sess.id)}
                            aria-label={`Eliminar sesión ${index + 1}`}
                            className="p-1 text-[#64748B] hover:text-[#B91C1C] hover:bg-white rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className="block text-[11px] font-medium text-[#475569]">
                              Actividad principal
                            </label>
                            <input
                              type="text"
                              value={sess.activity}
                              onChange={(e) =>
                                handleUpdateSession(sess.id, 'activity', e.target.value)
                              }
                              placeholder="Describe la tarea docente y del alumnado..."
                              className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-md text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-[11px] font-medium text-[#475569]">
                              Evidencia evaluable
                            </label>
                            <input
                              type="text"
                              value={sess.evidence}
                              onChange={(e) =>
                                handleUpdateSession(sess.id, 'evidence', e.target.value)
                              }
                              placeholder="Ej.: Diario de visionado, ficha de fuentes, rúbrica..."
                              className="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-md text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
                            />
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sda-product" className="block font-semibold text-[#0F172A]">
                Producto final transferible a la comunidad escolar o local
              </label>
              <input
                id="sda-product"
                type="text"
                value={draft.finalProduct}
                onChange={(e) => updateField('finalProduct', e.target.value)}
                placeholder="Ej.: Mural de cuidados, mapa del barrio, pódcast escolar o storyboard alternativo..."
                className="w-full px-3.5 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1F5C48]"
              />
            </div>
          </div>

          {/* Block D: DUA & Evaluation */}
          <div className="pt-6 border-t border-[#E2E8F0] space-y-5">
            <div className="space-y-0.5">
              <p className="text-xs font-mono text-[#1F5C48]">04 · INCLUSIÓN (DUA) Y EVALUACIÓN FORMATIVA</p>
              <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
                Accesibilidad universal e instrumentos de seguimiento
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F172A]">Medidas DUA seleccionadas:</p>
                <div className="space-y-2">
                  {DUA_MEASURES_CATALOG.map((m) => {
                    const checked = draft.duaMeasures.includes(m);
                    return (
                      <label
                        key={m}
                        className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                          checked
                            ? 'bg-[#ECF6F2] border-[#1F5C48]/40 text-[#0F172A]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleArrayItem('duaMeasures', m)}
                          className="mt-0.5 accent-[#1F5C48]"
                        />
                        <span>{m}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F172A]">Instrumentos de evaluación:</p>
                <div className="space-y-2">
                  {EVALUATION_TOOLS_CATALOG.map((tool) => {
                    const checked = draft.evaluationTools.includes(tool);
                    return (
                      <label
                        key={tool}
                        className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                          checked
                            ? 'bg-[#EDF4F9] border-[#1E5B88]/40 text-[#0F172A]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleArrayItem('evaluationTools', tool)}
                          className="mt-0.5 accent-[#1E5B88]"
                        />
                        <span>{tool}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Block E: Collapsible University Peer-Review Rubric (0–10 pts) */}
          <div className="pt-6 border-t border-[#E2E8F0] space-y-4">
            <button
              type="button"
              onClick={() => setShowPeerReview((v) => !v)}
              className="w-full flex flex-wrap items-center justify-between gap-3 text-left cursor-pointer group"
            >
              <div className="space-y-0.5">
                <p className="text-xs font-mono text-[#1E5B88]">
                  05 · COEVALUACIÓN UNIVERSITARIA DE LA SdA (RÚBRICA 0–10)
                </p>
                <h2 className="font-serif text-lg font-semibold text-[#0F172A] group-hover:text-[#1E5B88] transition-colors">
                  Evaluación entre pares de Magisterio y calificación orientativa
                </h2>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div
                    className={`font-mono text-base font-semibold tabular-nums ${
                      peerReviewTotal >= 8
                        ? 'text-[#1F5C48]'
                        : peerReviewTotal >= 5
                          ? 'text-[#B45309]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {peerReviewTotal} / 10 pts
                  </div>
                  <div className="text-[11px] text-[#475569]">
                    {peerReviewTotal >= 9
                      ? 'Sobresaliente'
                      : peerReviewTotal >= 7
                        ? 'Notable'
                        : peerReviewTotal >= 5
                          ? 'Aprobado'
                          : 'Revisar diseño'}
                  </div>
                </div>
                <span className="p-1.5 rounded-lg bg-[#F1F5F9] text-[#475569]">
                  {showPeerReview ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </div>
            </button>

            {showPeerReview && (
              <div className="space-y-4 pt-1 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3.5">
                  <div className="flex-1 space-y-1">
                    <label
                      htmlFor="peer-evaluator"
                      className="block font-semibold text-[#0F172A]"
                    >
                      Estudiante o equipo coevaluador
                    </label>
                    <input
                      id="peer-evaluator"
                      type="text"
                      value={peerReview.evaluatorName}
                      onChange={(e) => updatePeerReview({ evaluatorName: e.target.value })}
                      placeholder="Ej.: Equipo B · Seminario Didáctica CC. SS. (ULPGC)"
                      className="w-full px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-md text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E5B88]"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer pb-1">
                    <input
                      type="checkbox"
                      checked={peerReview.includeInPrint}
                      onChange={(e) => updatePeerReview({ includeInPrint: e.target.checked })}
                      className="accent-[#1E5B88]"
                    />
                    <span>Incluir en ficha A4 (PDF) y copia</span>
                  </label>
                </div>

                <div className="space-y-3">
                  {UNIVERSITY_SDA_RUBRIC.map((crit) => {
                    const currentScore = peerReview.scores[crit.id] ?? 0;
                    const levelLabels = ['0 · Insuficiente', '1 · En proceso', '2 · Logrado'];
                    return (
                      <div
                        key={crit.id}
                        className="border border-[#E2E8F0] rounded-lg p-3.5 space-y-2.5 bg-white"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                            <ClipboardCheck className="w-3.5 h-3.5 text-[#1E5B88] shrink-0" />
                            <span>{crit.label}</span>
                          </h3>
                          <span className="font-mono text-[11px] font-semibold text-[#1E5B88] tabular-nums">
                            {currentScore} / {crit.maxPoints} pts
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          {crit.levels.map((descriptor, scoreVal) => {
                            const selected = currentScore === scoreVal;
                            const activeStyle =
                              scoreVal === 2
                                ? 'bg-[#ECF6F2] border-[#1F5C48] text-[#0F172A]'
                                : scoreVal === 1
                                  ? 'bg-[#FEF3C7]/60 border-[#B45309] text-[#0F172A]'
                                  : 'bg-[#FEE2E2]/60 border-[#B91C1C] text-[#0F172A]';
                            return (
                              <button
                                key={scoreVal}
                                type="button"
                                onClick={() => setPeerReviewCriterionScore(crit.id, scoreVal)}
                                className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                                  selected
                                    ? activeStyle
                                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:bg-white'
                                }`}
                              >
                                <div className="font-mono text-[11px] font-semibold">
                                  {levelLabels[scoreVal]}
                                </div>
                                <p className="text-[11px] leading-relaxed">{descriptor}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="peer-feedback" className="block font-semibold text-[#0F172A]">
                    Retroalimentación cualitativa (fortalezas y propuestas de mejora)
                  </label>
                  <textarea
                    id="peer-feedback"
                    rows={3}
                    value={peerReview.feedback}
                    onChange={(e) => updatePeerReview({ feedback: e.target.value })}
                    placeholder="Señala 2 fortalezas didácticas de esta SdA y 1 ajuste concreto antes de llevarla a un CEIP de Canarias..."
                    className="w-full px-3.5 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E5B88]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Zone: Live Normative & Pedagogical Audit + Export */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
            <div>
              <p className="text-xs text-[#475569]">Auditoría en tiempo real</p>
              <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
                Control de calidad LOMLOE Canarias
              </h2>
            </div>
            <div className="text-right shrink-0">
              <div
                className={`font-mono text-lg font-semibold tabular-nums ${
                  hasBlocker
                    ? 'text-[#B91C1C]'
                    : passedCount === auditChecks.length
                      ? 'text-[#1F5C48]'
                      : 'text-[#B45309]'
                }`}
              >
                {passedCount} / {auditChecks.length}
              </div>
              <div className="text-[11px] text-[#475569]">controles</div>
            </div>
          </div>

          <div className="space-y-3">
            {auditChecks.map((check) => (
              <div
                key={check.id}
                className="pb-3 border-b border-[#E2E8F0] last:border-b-0 last:pb-0 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F172A]">{check.label}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold shrink-0 ${
                      check.status === 'pass'
                        ? 'text-[#1F5C48]'
                        : check.status === 'warn'
                          ? 'text-[#B45309]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {check.status === 'pass' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : check.status === 'warn' ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <Ban className="w-3.5 h-3.5" />
                    )}
                    <span>{check.statusText}</span>
                  </span>
                </div>
                <p className="text-[#475569] leading-relaxed">{check.detail}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
            <button
              type="button"
              onClick={onOpenPrintPreview}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1F5C48] hover:bg-[#164435] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Vista previa e Imprimir PDF</span>
            </button>

            <button
              type="button"
              onClick={onCopyStructured}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedToast ? (
                <>
                  <Check className="w-4 h-4 text-[#1F5C48]" />
                  <span className="text-[#1F5C48]">Ficha copiada al portapapeles</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar ficha estructurada</span>
                </>
              )}
            </button>

            <p className="text-[11px] text-[#64748B] text-center">
              El borrador se guarda automáticamente en este navegador para tus sesiones de clase.
            </p>
          </div>
        </aside>
      </section>
    </div>
  );
}

export function formatSdaAsStructuredText(draft: SdaDraft): string {
  const film = getFilmById(draft.filmId);
  const cycle = CYCLE_CURRICULA[draft.cycle];
  const legal = LEGAL_SCENARIOS[draft.legalMode];
  const routineLabel =
    draft.projectZeroRoutine === 'circulo'
      ? 'Círculo de Puntos de Vista (Project Zero)'
      : draft.projectZeroRoutine === 'otra-cara'
        ? 'Ponte en su lugar / Pensar en la Otra Cara (Project Zero)'
        : 'Círculo de Puntos de Vista + Pensar en la Otra Cara (Project Zero)';

  const audit = evaluateSdaAudit(draft);
  const descriptors = computeOperativeDescriptors(draft.cmnscCompetencies, draft.cycle);

  return [
    `# SITUACIÓN DE APRENDIZAJE · EDUCACIÓN PRIMARIA (CANARIAS · DECRETO 211/2022)`,
    ``,
    `## 1. Datos de identificación`,
    `- **Título:** ${draft.title || 'Sin título'}`,
    `- **Autoría / Equipo:** ${draft.authorGroup || 'No especificado'}`,
    `- **Asignatura:** ${draft.subjectUniversity || 'Didáctica de las Ciencias Sociales'}`,
    `- **Ciclo y curso:** ${cycle.shortLabel} · ${draft.course} (${draft.sessionsCount} sesiones)`,
    `- **Película eje (Studio Ghibli):** ${film.title} — ${film.directorYear} (${film.ageBadge})`,
    `- **Modalidad legal de proyección:** ${legal.buttonLabel} (${legal.statusTag}: ${legal.statusHeadline})`,
    ``,
    `## 2. Fundamentación curricular (Decreto 211/2022 · BOC n.º 231)`,
    `- **Competencias específicas CMNSC:** ${draft.cmnscCompetencies.join(', ') || 'Ninguna seleccionada'}`,
    `- **Descriptores Operativos del Perfil de Salida (LOMLOE):** ${descriptors.join(', ')}`,
    `- **Criterios de evaluación del ciclo:**`,
    ...(draft.criteriosSelected.length > 0
      ? draft.criteriosSelected.map((c) => `  - ${c}`)
      : ['  - Pendiente de selección']),
    `- **Conexión EMOCREA (1.º–6.º Canarias):** ${draft.emocreaAxis}`,
    `- **Conexión EVCE (3.er ciclo):** ${draft.evceAxis}`,
    `- **Contenidos Canarios y Agenda Canaria 2030:**`,
    ...(draft.contenidosCanarios.length > 0
      ? draft.contenidosCanarios.map((cc) => `  - ${cc}`)
      : ['  - Pendiente de selección']),
    ``,
    `## 3. Reto social, fuentes locales canarias y secuencia ABC`,
    `- **Pregunta-reto:** ${draft.challengeQuestion}`,
    `- **Fuentes locales canarias de triangulación:** ${draft.canariasSources}`,
    `- **Rutina de pensamiento visible:** ${routineLabel}`,
    `- **Fase 1 (Preparación y mediación cultural):** ${draft.phase1Notes}`,
    `- **Fase 2 (Visionado activo fragmentado y pausas ma):** ${draft.phase2Notes}`,
    `- **Fase 3 (Contraste documental y diálogo):** ${draft.phase3Notes}`,
    `- **Fase 4 (Transferencia ciudadana y metacognición):** ${draft.phase4Notes}`,
    ...((draft.sessionPlan?.length ?? 0) > 0
      ? [
          `- **Cronograma sesión a sesión:**`,
          ...(draft.sessionPlan ?? []).map(
            (s, i) =>
              `  - Sesión ${i + 1} (${s.phase} · ${s.duration} · ${s.grouping}): ${s.activity || 'Sin definir'} | Evidencia: ${s.evidence || 'Sin definir'}`
          ),
        ]
      : []),
    `- **Producto final transferible:** ${draft.finalProduct}`,
    ``,
    `## 4. Medidas DUA y evaluación formativa`,
    `- **Inclusión (DUA):**`,
    ...(draft.duaMeasures.length > 0
      ? draft.duaMeasures.map((m) => `  - ${m}`)
      : ['  - Pendiente de selección']),
    `- **Instrumentos de evaluación:**`,
    ...(draft.evaluationTools.length > 0
      ? draft.evaluationTools.map((t) => `  - ${t}`)
      : ['  - Pendiente de selección']),
    ``,
    `## 5. Resumen de auditoría normativa y pedagógica`,
    ...audit.map((a) => `- [${a.statusText.toUpperCase()}] ${a.label}: ${a.detail}`),
    ...(draft.peerReview?.includeInPrint
      ? [
          ``,
          `## 6. Coevaluación universitaria de la SdA (${computePeerReviewScore(draft.peerReview)} / 10 puntos)`,
          `- **Equipo / Estudiante evaluador:** ${draft.peerReview.evaluatorName || 'No especificado'}`,
          ...UNIVERSITY_SDA_RUBRIC.map((crit) => {
            const sc = draft.peerReview?.scores[crit.id] ?? 0;
            return `- **${crit.label}:** ${sc}/2 — ${crit.levels[sc] ?? crit.levels[0]}`;
          }),
          ...(draft.peerReview.feedback.trim()
            ? [`- **Observaciones cualitativas:** ${draft.peerReview.feedback.trim()}`]
            : []),
        ]
      : []),
  ].join('\n');
}
