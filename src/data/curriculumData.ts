export type CycleId = 'c1' | 'c2' | 'c3';
export type FilmFilterId = 'all' | CycleId | 'cautela';
export type AgeGateStatus = 'apto' | 'frontera' | 'noapto';
export type LegalModeId = 'fragmentos' | 'completa' | 'plataforma' | 'redes';

export interface EmpiricalStudy {
  id: string;
  category: 'primaria' | 'docentes';
  study: string;
  sample: string;
  findings: string;
  gap: string;
  seminarPrompt: string;
}

export interface CompetencyItem {
  code: string;
  area: 'CMNSC' | 'EMOCREA' | 'EVCE';
  title: string;
  description: string;
  canariasFocus: string;
  descriptors: string[];
}

export interface AcademicReference {
  id: string;
  category: 'normativa' | 'psicologia' | 'didactica';
  citation: string;
  scope: string;
}

export interface GlossaryTerm {
  id: string;
  term: string;
  acronym?: string;
  category: 'elementos' | 'canarias' | 'evaluacion';
  legalRef: string;
  definition: string;
  ghibliCanariasExample: string;
  relatedTerms: string[];
}

export interface CanaryPrimarySource {
  id: string;
  name: string;
  institution: string;
  url: string;
  topic: 'historia' | 'territorio' | 'etnografia' | 'ecosocial';
  recommendedFilms: string[];
  didacticUse: string;
  insertSnippet: string;
}

export interface CycleCurriculum {
  id: CycleId;
  shortLabel: string;
  title: string;
  courses: string[];
  ageRange: string;
  evoSummary: string;
  psico: string;
  cmnscSaberes: string;
  criteriosCanarias: string[];
  emocreaConnection: string;
  contenidosCanarios: string;
  evceConnection: string;
  artAndTutorialSynergy: string;
  anchorFilms: string;
  radarScores: number[];
}

export interface GhibliFilm {
  id: string;
  title: string;
  originalTitleJa: string;
  directorYear: string;
  duration: string;
  cycles: Array<CycleId | 'cautela'>;
  cycleLabel: string;
  ageBadge: string;
  ageGate: AgeGateStatus;
  severity: 'safe' | 'mediated' | 'restricted';
  axes: string;
  empathy: string;
  canariasBridge: string;
  emocreaAxes: string;
  caution: string;
  officialStillsUrl?: string;
  officialStills?: string[];
  rubricPreset: [number, number, number, number, number, number];
}

export interface AbcPhase {
  phase: 1 | 2 | 3 | 4;
  moment: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  summary: string;
  points: string[];
}

export type SessionPhaseLabel =
  | 'Fase 1 · Antes'
  | 'Fase 2 · Durante'
  | 'Fase 3 · Profundización'
  | 'Fase 4 · Cierre';

export interface SessionPlanItem {
  id: string;
  sessionNumber: number;
  phase: SessionPhaseLabel;
  duration: string;
  grouping: string;
  activity: string;
  evidence: string;
}

export interface UniversityRubricCriterion {
  id: string;
  label: string;
  maxPoints: 2;
  levels: [string, string, string];
}

export interface UniversityPeerReview {
  evaluatorName: string;
  scores: Record<string, number>;
  feedback: string;
  includeInPrint: boolean;
}

export interface SdaDraft {
  id: string;
  title: string;
  authorGroup: string;
  subjectUniversity: string;
  cycle: CycleId;
  course: string;
  sessionsCount: number;
  filmId: string;
  legalMode: LegalModeId;
  cmnscCompetencies: string[];
  criteriosSelected: string[];
  emocreaAxis: string;
  evceAxis: string;
  contenidosCanarios: string[];
  challengeQuestion: string;
  canariasSources: string;
  projectZeroRoutine: 'circulo' | 'otra-cara' | 'ambas';
  phase1Notes: string;
  phase2Notes: string;
  phase3Notes: string;
  phase4Notes: string;
  sessionPlan?: SessionPlanItem[];
  peerReview?: UniversityPeerReview;
  finalProduct: string;
  duaMeasures: string[];
  evaluationTools: string[];
}

export interface ProgressionRow {
  level: 1 | 2 | 3 | 4;
  name: string;
  context: string;
  perspective: string;
  affect: string;
  bfi: string;
}

export interface PsychometricInstrument {
  id: string;
  name: string;
  authors: string;
  age: string;
  alphaLabel: string;
  alphaValue?: number;
  desc: string;
}

export interface LegalScenario {
  id: LegalModeId;
  buttonLabel: string;
  statusTag: 'Autorizado' | 'Requiere licencia' | 'No autorizado';
  statusHeadline: string;
  severity: 'safe' | 'warn' | 'alert';
  conditions: string;
  recommendation: string;
}

export interface SeminarCaseOption {
  id: string;
  label: string;
  verdict: 'correct' | 'partial' | 'incorrect';
  feedback: string;
}

export interface SeminarCaseStudy {
  id: string;
  title: string;
  context: string;
  dilemma: string;
  legalRef: string;
  options: SeminarCaseOption[];
}

export const CANARIAS_OFFICIAL_URL =
  'https://www.gobiernodecanarias.org/educacion/web/primaria/informacion/ordenacion/index.html';

export const VISUAL_ASSETS = {
  heroLaurisilva: {
    src: '/src/assets/images/ghibli_hero_laurisilva_v2_1796298695469.jpg',
    alt: 'Sendero entre laurisilva canaria con luz matinal, niebla y helechos en gouache estilo Studio Ghibli',
    kicker: 'Monteverde y laurisilva · Canarias',
    caption: 'Vínculo afectivo con el entorno (ecofilia) y pausas contemplativas ma',
    bleedCrop: false,
  },
  medianias: {
    src: '/src/assets/images/ghibli_medianias_v2_1796298696392.jpg',
    alt: 'Pueblo tradicional de medianías en Canarias con balcones de madera, caminos empedrados y huertas en gouache estilo Ghibli',
    kicker: '1.er Ciclo · Medianías y redes de cuidado',
    caption: 'Relaciones familiares, vecindad y patrimonio rural canario',
    bleedCrop: false,
  },
  litoral: {
    src: '/src/assets/images/ghibli_litoral_v2_1796298697213.jpg',
    alt: 'Litoral volcánico de Canarias con charcos intermareales turquesa y pueblo costero en gouache estilo Ghibli',
    kicker: '2.º Ciclo · Litoral y espacio común',
    caption: 'Charcos intermareales, barrio y convivencia igualitaria',
    bleedCrop: false,
  },
  puertoAtlantico: {
    src: '/src/assets/images/ghibli_puerto_atlantico_v2_1796298699363.jpg',
    alt: 'Puerto histórico canario al anochecer con faroles cálidos reflejados en el Atlántico y encuentro familiar en el muelle',
    kicker: '3.er Ciclo · Encrucijada atlántica',
    caption: 'Memoria migratoria canaria, derechos de la infancia y tierra de acogida',
    bleedCrop: false,
  },
  barranco: {
    src: '/src/assets/images/ghibli_barranco_v2_1796298700713.jpg',
    alt: 'Barranco volcánico de Canarias con palmeral, bancales agrícolas y núcleos urbanos en la ladera en gouache estilo Ghibli',
    kicker: 'Agenda Canaria 2030 · Territorio insular',
    caption: 'Equilibrio entre agricultura tradicional, barrancos y expansión urbana',
    bleedCrop: false,
  },
  aulaDialogo: {
    src: '/src/assets/images/ghibli_aula_seminario_v2_1796298699310.jpg',
    alt: 'Seminario universitario luminoso con ventanales al océano, cuadernos ilustrados y mesa de diálogo didáctico estilo Ghibli',
    kicker: 'Seminario universitario · Aprendizaje Basado en el Cine',
    caption: 'Del visionado activo y las rutinas Project Zero a la Situación de Aprendizaje',
    bleedCrop: false,
  },
  arriettyJardin: {
    src: '/src/assets/images/ghibli_arrietty_jardin_1796298279334.jpg',
    alt: 'Jardín luminoso visto desde escala diminuta con helechos, rocío y piedras con musgo en acuarela estilo Ghibli',
    kicker: '2.º Ciclo · Escala, alteridad y recursos',
    caption: 'Mirar el mundo desde el lugar de quien es percibido como minoría',
    bleedCrop: false,
  },
  castilloPaz: {
    src: '/src/assets/images/ghibli_castillo_paz_1796298281130.jpg',
    alt: 'Pradera florida de montaña con casa de piedra y grandes nubes blancas en estilo acuarela Ghibli',
    kicker: '3.er Ciclo · Cultura de paz y dignidad',
    caption: 'Rechazo crítico a la guerra, convivencia y diálogo intergeneracional',
    bleedCrop: true,
  },
  mononokeBosque: {
    src: '/src/assets/images/ghibli_mononoke_bosque_1796298282060.jpg',
    alt: 'Claro profundo de bosque ancestral con raíces cubiertas de musgo, estanque de niebla y rayos de luz',
    kicker: 'Frontera ICAA +12 · Solo fragmentos en 6.º o ESO',
    caption: 'Complejidad moral sin villanos puros ante conflictos ecosociales',
    bleedCrop: true,
  },
  pausaMa: {
    src: '/src/assets/images/ghibli_pausa_ma_tren_1796298281352.jpg',
    alt: 'Horizonte marino en calma al atardecer con reflejo de nubes e isla volcánica lejana evocando la pausa ma',
    kicker: 'Estética del ma (間) · Regulación emocional (EMOCREA)',
    caption: 'El silencio contemplativo como espacio de atención y empatía',
    bleedCrop: false,
  },
  circuloPerspectiva: {
    src: '/src/assets/images/ghibli_circulo_perspectiva_1796298283120.jpg',
    alt: 'Patio escolar canario soleado bajo un gran laurel con niños y niñas en círculo dialogando con cuadernos',
    kicker: 'Project Zero y DUA · Patio escolar en Canarias',
    caption: 'Círculo de Puntos de Vista y expresión multimodal en el aula',
    bleedCrop: false,
  },
  lucesMemoria: {
    src: '/src/assets/images/ghibli_luces_memoria_1796298283166.jpg',
    alt: 'Luciérnagas cálidas al anochecer sobre un arroyo tranquilo y puente de piedra bajo cielo estrellado',
    kicker: 'Reservada para ESO · Memoria histórica y paz',
    caption: 'Protección emocional en Primaria: sustituir por El castillo ambulante',
    bleedCrop: true,
  },
} as const;

export const MADRID_PILOT_DATA = [
  { label: '1.º Prim.', value: 5.0, highlight: false, detail: 'Mediana 5,0 / 5 · Alta receptividad emocional' },
  { label: '2.º Prim.', value: 5.0, highlight: false, detail: 'Mediana 5,0 / 5 · Consolidación del vínculo' },
  { label: '3.º Prim.', value: 4.0, highlight: false, detail: 'Mediana 4,0 / 5 · Transición narrativa' },
  { label: '4.º Prim.', value: 4.5, highlight: false, detail: 'Mediana 4,5 / 5 · Mayor análisis grupal' },
  { label: '5.º Prim.', value: 3.0, highlight: true, detail: 'Mediana 3,0 / 5 · Caída significativa: exige mayor reto cognitivo' },
  { label: '6.º Prim.', value: 4.0, highlight: false, detail: 'Mediana 4,0 / 5 · Debate ético más complejo' },
];

export const TEACHER_GAPS_DATA = [
  { label: 'Docentes que recomiendan ABC', value: 100, tone: 'laurisilva' as const, note: '9/9 docentes (piloto CEIP Madrid)' },
  { label: 'Reto: adecuar filme a objetivos', value: 55.6, tone: 'alert' as const, note: '5/9 docentes señalaron dificultad curricular' },
  { label: 'Reto: gestión del tiempo en aula', value: 33.3, tone: 'atlantic' as const, note: '3/9 docentes señalaron tensión horaria' },
  { label: 'Magisterio: competencia creación plena', value: 31.7, tone: 'alert' as const, note: 'Encuesta nacional en facultades (2022)' },
];

export const EMPIRICAL_STUDIES: EmpiricalStudy[] = [
  {
    id: 'garcia-2025',
    category: 'primaria',
    study: 'García Gómez, Bruno e Iborra Cuéllar (2025) · U. de Alcalá (Pulso)',
    sample: 'Mixto convergente (4 semanas) en CEIP de Madrid; 120 escolares (1.º–6.º; 117 respuestas válidas) y 9 docentes.',
    findings: 'Valoración media 4,22/5; 100 % recomendación docente; mejora percibida en compromiso, pensamiento crítico, empatía y debates.',
    gap: 'Centro único; intervención breve (4 semanas); caída significativa en 5.º (mediana 3); rúbrica sin validación psicométrica; retos de adecuación (5/9) y tiempo (3/9).',
    seminarPrompt: '¿Cómo diseñarías una Situación de Aprendizaje para 5.º de Primaria en Canarias que evite la caída motivacional detectada en el piloto madrileño?',
  },
  {
    id: 'sanchez-2020',
    category: 'docentes',
    study: 'Sánchez Domínguez (2020; cap. 2021) · U. de Córdoba (Nodos)',
    sample: 'Propuesta en 2 fases en Didáctica de CC. SS. (2019–2020); 57 estudiantes de Grado en Primaria con Pompoko (1994).',
    findings: 'Clara identificación de contenidos de educación ambiental, ecologismo y sostenibilidad.',
    gap: 'Sesgo ecologista: escaso reconocimiento de otros contenidos evidentes de CC. SS.; película relegada a actividad secundaria en las unidades didácticas.',
    seminarPrompt: 'Al trabajar Pompoko en un CEIP canario, ¿qué saberes sociales (territorio, urbanismo, identidad y conflicto de intereses) añadirías para superar el sesgo ecologista?',
  },
  {
    id: 'huerta-2021',
    category: 'docentes',
    study: 'Huerta y Monleón Oliva (2021) · U. de València (Pulso)',
    sample: 'Estudio de caso cualitativo con estudiantes del Grado en Maestro en Educación Primaria (Disney vs. Studio Ghibli).',
    findings: 'Reafirma el valor educativo del cine de animación para abordar la migración y la cultura visual.',
    gap: 'Escasa formación docente inicial y desconocimiento generalizado de la didáctica del audiovisual.',
    seminarPrompt: '¿Qué diferencia la construcción de personajes en Studio Ghibli frente a la animación comercial maniquea al trabajar alteridad y migración?',
  },
  {
    id: 'diaz-2021',
    category: 'docentes',
    study: 'Díaz Herrero y Gértrudix Barrio (2021) · Contratexto',
    sample: 'Revisión sistemática de literatura (20 años, español e inglés) sobre Aprendizaje Basado en el Cine (ABC).',
    findings: 'El cine transfiere conocimientos de la realidad social y facilita el aprendizaje experiencial por identificación.',
    gap: 'Falta evidencia del ABC como método consolidado y de correlación causal con rendimiento o empatía; uso pasivo como «pretexto».',
    seminarPrompt: '¿Qué protocolos de aula transforman un visionado recreativo pasivo en una experiencia rigurosa de Aprendizaje Basado en el Cine?',
  },
  {
    id: 'alfabetizacion-2022',
    category: 'docentes',
    study: 'Alfabetización fílmica de futuros docentes en España (2022) · Education Sciences',
    sample: 'Encuesta a estudiantes universitarios de Magisterio en España sobre competencia técnica y análisis audiovisual.',
    findings: 'La formación externa eleva la valoración del cine para transmitir contenidos y la predisposición a aplicarlo.',
    gap: 'Solo el 31,7 % se percibe plenamente competente con su dispositivo de creación; mayores dificultades en análisis crítico.',
    seminarPrompt: '¿Cómo aplicar las 3 Cs del BFI (Cultural, Crítica y Creativa) en una asignatura de Didáctica de las Ciencias Sociales en la universidad?',
  },
  {
    id: 'uchile-2026',
    category: 'primaria',
    study: 'Laboratorio de Vinculación con el Medio, U. de Chile (2026)',
    sample: 'Intervención escolar en 4 sesiones (Escuela Básica Hernán Merino Correa, San Bernardo) sobre posguerra japonesa.',
    findings: 'Alto interés reflexivo con La tumba de las luciérnagas, Porco Rosso y El viento se levanta; solicitud de réplica.',
    gap: 'Sin informe de edad exacta, sin medición psicométrica de empatía y sin protocolo de contención ante trauma bélico.',
    seminarPrompt: '¿Por qué es obligatorio aplicar el filtro previo ICAA (+12) y protocolos de protección emocional antes de programar películas bélicas en Primaria?',
  },
];

export const CMNSC_COMPETENCIES: CompetencyItem[] = [
  {
    code: 'CE5',
    area: 'CMNSC',
    title: 'Sistemas del medio y patrimonio natural, social y cultural',
    description: 'Identificar características de los elementos o sistemas del medio natural, social y cultural, analizando su organización para valorar, conservar y mejorar el patrimonio.',
    canariasFocus: 'Paisajes volcánicos, monteverde/laurisilva, medianías, barrios históricos y patrimonio etnográfico del archipiélago.',
    descriptors: ['STEM5', 'CC1', 'CC4', 'CCEC1'],
  },
  {
    code: 'CE6',
    area: 'CMNSC',
    title: 'Problemas ecosociales, sostenibilidad y resiliencia',
    description: 'Identificar causas y consecuencias de la intervención humana en el entorno para afrontar problemas ecosociales desde estilos de vida sostenibles.',
    canariasFocus: 'Agenda Canaria 2030, fragilidad del territorio insular, gestión del agua, litoral y equilibrio entre turismo y conservación.',
    descriptors: ['CCL5', 'STEM2', 'STEM5', 'CPSAA4', 'CC1', 'CC3', 'CC4', 'CE1'],
  },
  {
    code: 'CE7',
    area: 'CMNSC',
    title: 'Continuidades y cambios históricos y memoria democrática',
    description: 'Observar, comprender e interpretar continuidades y cambios del medio social y cultural mediante fuentes históricas y relaciones de causalidad.',
    canariasFocus: 'Historia de Canarias, fuentes orales familiares, huella del tiempo en los municipios, papel de la mujer y memoria democrática.',
    descriptors: ['CCL3', 'STEM4', 'CPSAA4', 'CC1', 'CC3', 'CCEC1'],
  },
  {
    code: 'CE8',
    area: 'CMNSC',
    title: 'Diversidad, igualdad de género y derechos humanos',
    description: 'Reconocer y valorar la diversidad y la igualdad de género con empatía y respeto para promover una convivencia inclusiva y pacífica.',
    canariasFocus: 'Canarias como encrucijada atlántica: emigración histórica canaria, tierra de acogida intercultural, coeducación y desmontaje de estereotipos.',
    descriptors: ['CCL5', 'CPSAA3', 'CC1', 'CC2', 'CC3', 'CCEC1'],
  },
  {
    code: 'CE9',
    area: 'CMNSC',
    title: 'Participación democrática y resolución pacífica de conflictos',
    description: 'Participar de forma eficaz y constructiva en la vida social y crear estrategias para la resolución dialogada de conflictos.',
    canariasFocus: 'Corresponsabilidad vecinal y escolar, participación ciudadana en el municipio y cultura de paz en el aula.',
    descriptors: ['CCL1', 'CCL5', 'CPSAA1', 'CPSAA3', 'CC1', 'CC2', 'CC3'],
  },
];

export function computeOperativeDescriptors(
  cmnscCodes: string[],
  cycle: CycleId
): string[] {
  const set = new Set<string>();
  cmnscCodes.forEach((code) => {
    const found = CMNSC_COMPETENCIES.find((c) => c.code === code);
    found?.descriptors.forEach((d) => set.add(d));
  });
  // EMOCREA (1.º-6.º en Canarias) aporta autorregulación emocional, empatía y creatividad expresiva
  set.add('CPSAA1');
  set.add('CPSAA3');
  set.add('CCEC3');
  // EVCE (3.er ciclo en Canarias) refuerza ciudadanía ética y ecosocial
  if (cycle === 'c3') {
    set.add('CC2');
    set.add('CC3');
    set.add('CC4');
  }
  const order = ['CCL', 'STEM', 'CD', 'CPSAA', 'CC', 'CE', 'CCEC'];
  return Array.from(set).sort((a, b) => {
    const prefA = a.replace(/\d+$/, '');
    const prefB = b.replace(/\d+$/, '');
    const idxA = order.indexOf(prefA);
    const idxB = order.indexOf(prefB);
    if (idxA !== idxB) return idxA - idxB;
    return a.localeCompare(b, 'es');
  });
}

export const EMOCREA_AXES = [
  'Conciencia emocional: identificar y nombrar emociones propias y ajenas a partir de pausas contemplativas (ma) y lenguaje corporal.',
  'Regulación emocional: gestionar miedo, tristeza, enfado o sobrecarga empática sin bloquear la reflexión crítica.',
  'Empatía y habilidades sociales: practicar la escucha activa, el cuidado mutuo y la toma de perspectiva ante dilemas de convivencia.',
  'Creatividad expresiva: reinterpretar conflictos sociales mediante creación audiovisual, guiones gráficos o narrativas alternativas.',
];

export const EVCE_AXES = [
  'EVCE CE1–CE2: Autonomía moral, diálogo argumentado y convivencia democrática en torno a los derechos de la infancia.',
  'EVCE CE3: Análisis crítico de problemas ecosociales, consumo responsable, explotación laboral e infantil y Agenda Canaria 2030.',
  'EVCE CE4: Empatía, ética del cuidado con el entorno cercano y compromiso cívico hacia grupos vulnerables.',
];

export const CONTENIDOS_CANARIOS_CATALOG = [
  'Patrimonio natural insular: laurisilva, monteverde, barrancos y litoral volcánico',
  'Organización territorial y paisaje: medianías, núcleos rurales, barrios y crecimiento urbano',
  'Memoria e historia oral familiar en Canarias: oficios tradicionales y redes de apoyo vecinal',
  'Canarias como encrucijada atlántica: emigración histórica y archipiélago de acogida intercultural',
  'Agenda Canaria 2030: agua, soberanía alimentaria, movilidad y sostenibilidad insular',
  'Patrimonio cultural, etnográfico y lingüístico canario: diálogo respetuoso entre culturas',
];

export const CYCLE_CURRICULA: Record<CycleId, CycleCurriculum> = {
  c1: {
    id: 'c1',
    shortLabel: '1.er Ciclo (6–8 años)',
    title: 'Primer Ciclo · 1.º y 2.º de Educación Primaria',
    courses: ['1.º de Primaria', '2.º de Primaria'],
    ageRange: '6–8 años',
    evoSummary: 'Selman Niveles 1–2 · Ecofilia (Sobel)',
    psico: 'Transición desde el egocentrismo (Selman Nivel 1) hacia el reconocimiento inicial de perspectivas ajenas aún mezcladas con la propia (Nivel 2). Empatía ligada a indicios emocionales inmediatos (Hoffman). Fase de «empatía y alianza con el mundo animal y natural» (Sobel): construir vínculo afectivo (ecofilia) antes de introducir crisis ecológicas.',
    cmnscSaberes: 'Bloque Sociedades y territorios (Decreto 211/2022): entorno próximo, ciclo vital, fuentes orales y biografía familiar, diversidad familiar, corresponsabilidad, resolución dialogada de conflictos, paisajes naturales y humanizados y cuidado animal.',
    criteriosCanarias: [
      'CMNSC 5.1 (1.er ciclo): Identificar características y relaciones básicas entre elementos del medio natural, social y cultural del entorno canario cercano.',
      'CMNSC 7.1 (1.er ciclo): Ordenar cronológicamente hechos de la historia personal y familiar mediante fuentes orales y objetos cotidianos.',
      'CMNSC 8.1 (1.er ciclo): Mostrar actitudes de respeto, empatía y corresponsabilidad ante la diversidad familiar y de género en el aula y el entorno.',
      'CMNSC 9.1 (1.er ciclo): Participar en la vida del grupo escolar respetando normas y resolviendo conflictos mediante el diálogo.',
    ],
    emocreaConnection: 'EMOCREA (1.º y 2.º de Primaria, obligatoria en Canarias): reconocimiento de emociones básicas en el rostro y cuerpo, vocabulario afectivo y regulación tranquila del miedo o la tristeza apoyada en el ritmo pausado (ma) de Studio Ghibli.',
    contenidosCanarios: 'Relaciones vecinales y familiares en barrios y medianías de Canarias, biodiversidad cercana (monteverde/costa) y relatos orales de abuelos y abuelas.',
    evceConnection: 'No se imparte como área independiente en 1.er ciclo; sus valores se integran transversalmente desde CMNSC, EMOCREA y Acción Tutorial.',
    artAndTutorialSynergy: 'Educación Artística (CE1–CE2: descubrimiento cultural y lectura visual básica) y Acción Tutorial (acogida, cooperación e igualdad).',
    anchorFilms: 'Mi vecino Totoro (1988) · Ponyo en el acantilado (2008)',
    radarScores: [40, 75, 30, 45, 50],
  },
  c2: {
    id: 'c2',
    shortLabel: '2.º Ciclo (8–10 años)',
    title: 'Segundo Ciclo · 3.º y 4.º de Educación Primaria',
    courses: ['3.º de Primaria', '4.º de Primaria'],
    ageRange: '8–10 años',
    evoSummary: 'Consolidación de perspectiva · Exploración del paisaje cercano',
    psico: 'Aceleración de la toma de perspectiva entre los 6 y 8 años y consolidación hacia los 10 años; crecimiento notable de la empatía afectiva. Fase de «exploración del paisaje cercano» (8–11 años, Sobel): descubrir relaciones internas entre comunidad humana, oficios y territorio.',
    cmnscSaberes: 'Bloque Sociedades y territorios (Decreto 211/2022): representación cartográfica y planos, retos demográficos, desigualdad social y acceso a recursos, costumbres etnoculturales, cohesión social, cultura de paz y la localidad como espacio de convivencia.',
    criteriosCanarias: [
      'CMNSC 6.1 (2.º ciclo): Identificar problemas ecosociales del entorno cercano y proponer acciones cotidianas de cuidado y sostenibilidad.',
      'CMNSC 8.1 (2.º ciclo): Analizar la diversidad cultural y desmontar roles o estereotipos de género en oficios y vida comunitaria.',
      'CMNSC 9.1 (2.º ciclo): Adoptar estrategias democráticas y dialogadas en la gestión de espacios comunes del colegio y el barrio.',
      'CMNSC 5.2 (2.º ciclo): Interpretar representaciones del espacio próximo (planos y recorridos) valorando el patrimonio local canario.',
    ],
    emocreaConnection: 'EMOCREA (3.º y 4.º de Primaria): inferencia de estados de ánimo sin diálogo explícito, autoestima vinculada a la autonomía personal y creatividad cooperativa en la resolución de retos sociales.',
    contenidosCanarios: 'Cascos históricos y barrios canarios como espacios de convivencia, oficios tradicionales y actuales, litoral volcánico y charcos intermareales, diversidad etnocultural insular.',
    evceConnection: 'Trabajo transversal previo a la materia específica del 3.er ciclo mediante asambleas de aula, igualdad efectiva y cultura de paz.',
    artAndTutorialSynergy: 'Educación Artística (lectura intencional de encuadres, color y música) y Matemáticas (planos, escalas y gráficos sencillos).',
    anchorFilms: 'Nicky, la aprendiz de bruja (1989) · Ponyo (2008) · Arrietty (2010)',
    radarScores: [70, 88, 60, 72, 72],
  },
  c3: {
    id: 'c3',
    shortLabel: '3.er Ciclo (10–12 años)',
    title: 'Tercer Ciclo · 5.º y 6.º de Educación Primaria',
    courses: ['5.º de Primaria', '6.º de Primaria'],
    ageRange: '10–12 años',
    evoSummary: 'Selman Nivel 3 · Empatía histórica contextual y agencia cívica',
    psico: 'Toma de perspectiva mutua en tercera persona (Selman Nivel 3): coordinación simultánea de múltiples puntos de vista y generalización de la preocupación empática más allá del «aquí y ahora» (Hoffman). Preparación para la acción social constructiva evitando la ecoansiedad.',
    cmnscSaberes: 'Bloque Sociedades y territorios (Decreto 211/2022): migraciones y diversidad cultural, contraste urbano-rural, crítica de estereotipos de género, fuentes históricas, papel de la mujer en la historia, memoria democrática, derechos de la infancia y conflictos de intereses.',
    criteriosCanarias: [
      'CMNSC 6.1–6.2 (3.er ciclo): Promover estilos de vida sostenibles y analizar conflictos socioambientales insulares y globales vinculados a la Agenda Canaria 2030.',
      'CMNSC 7.1–7.2 (3.er ciclo): Interpretar procesos históricos y transformaciones territoriales mediante fuentes primarias evitando el presentismo.',
      'CMNSC 8.1–8.2 (3.er ciclo): Valorar la diversidad cultural, los movimientos migratorios y la igualdad de género desde los derechos humanos.',
      'CMNSC 9.1 (3.er ciclo): Argumentar y negociar acuerdos ante dilemas sociales complejos aplicando criterios democráticos y cultura de paz.',
    ],
    emocreaConnection: 'EMOCREA (5.º y 6.º de Primaria): regulación del estrés empático ante conflictos complejos (migración, guerra, desplazamiento), autoconocimiento y creación audiovisual crítica (dimensión creativa BFI).',
    contenidosCanarios: 'Historia migratoria de Canarias (emigración a América y Canarias como frontera/tierra de acogida), transformación del paisaje insular (barrancos, agricultura tradicional vs. urbanismo y turismo), patrimonio histórico y memoria democrática.',
    evceConnection: 'Educación en Valores Cívicos y Éticos (obligatoria en 3.er ciclo en Canarias · Decreto 211/2022 Anexo 2): CE3 (problemas ecosociales, consumo responsable, explotación laboral e infantil) y CE4 (empatía, ética del cuidado y compromiso ciudadano).',
    artAndTutorialSynergy: 'Educación Artística (CE4: producción audiovisual y storyboards propios) y Lengua Castellana (argumentación, debate y cartas en primera persona).',
    anchorFilms: 'El viaje de Chihiro (2001) · El castillo ambulante (2004) · Pompoko (1994) · Porco Rosso (1992, 6.º con mediación)',
    radarScores: [95, 92, 90, 95, 94],
  },
};

export const RADAR_AXES = [
  'Perspectiva cognitiva',
  'Empatía afectiva / ecofilia',
  'Contexto sin presentismo',
  'Complejidad narrativa',
  'Agencia cívica y ecosocial',
];

export const GHIBLI_FILMS: GhibliFilm[] = [
  {
    id: 'totoro',
    title: 'Mi vecino Totoro',
    originalTitleJa: 'となりのトトロ',
    directorYear: 'Hayao Miyazaki (1988)',
    duration: '86 min',
    cycles: ['c1'],
    cycleLabel: '1.er Ciclo (6–8 años)',
    ageBadge: 'Apta todos los públicos · Guía Aulafilm disponible',
    ageGate: 'apto',
    severity: 'safe',
    axes: 'Relaciones familiares y vecinales, paisajes rurales, patrimonio folclórico y cuidado del entorno.',
    empathy: 'Empatía familiar ante cambios o enfermedad, gestión de miedos mediante imaginación y ecofilia.',
    canariasBridge: 'Redes de apoyo vecinal en medianías y barrios canarios; comparación entre el bosque sagrado japonés y el monteverde/laurisilva canaria; historia oral familiar.',
    emocreaAxes: 'Reconocimiento del miedo y la incertidumbre; consuelo mutuo entre hermanas; disfrute pausado (ma).',
    caution: 'Acompañar emocionalmente si hay vivencias recientes de hospitalización, angustia familiar o duelo en el aula.',
    officialStillsUrl: 'https://www.ghibli.jp/works/totoro/',
    officialStills: [
      'https://www.ghibli.jp/gallery/totoro014.jpg',
      'https://www.ghibli.jp/gallery/totoro004.jpg',
      'https://www.ghibli.jp/gallery/totoro029.jpg',
      'https://www.ghibli.jp/gallery/totoro044.jpg',
    ],
    rubricPreset: [5, 5, 4, 5, 5, 5],
  },
  {
    id: 'ponyo',
    title: 'Ponyo en el acantilado',
    originalTitleJa: '崖の上のポニョ',
    directorYear: 'Hayao Miyazaki (2008)',
    duration: '101 min',
    cycles: ['c1', 'c2'],
    cycleLabel: '1.er y 2.º Ciclo (6–9 años)',
    ageBadge: 'Apta todos los públicos · Uso validado en Primaria',
    ageGate: 'apto',
    severity: 'safe',
    axes: 'Relación sociedad-naturaleza en escenarios costeros, convivencia intergeneracional y cuidado comunitario.',
    empathy: 'Amistad no sexista entre iguales, cuidado hacia mayores (residencia) y sensibilidad ecosocial.',
    canariasBridge: 'Litoral volcánico, charcos intermareales, contaminación marina en costas canarias y convivencia intergeneracional en pueblos costeros.',
    emocreaAxes: 'Asombro, vínculo afectivo sin estereotipos de género y responsabilidad compartida en emergencias.',
    caution: 'Encuadrar su dimensión fabulística en 1.er ciclo para evitar miedos ante temporales o inundaciones reales.',
    officialStillsUrl: 'https://www.ghibli.jp/works/ponyo/',
    officialStills: [
      'https://www.ghibli.jp/gallery/ponyo018.jpg',
      'https://www.ghibli.jp/gallery/ponyo005.jpg',
      'https://www.ghibli.jp/gallery/ponyo032.jpg',
      'https://www.ghibli.jp/gallery/ponyo045.jpg',
    ],
    rubricPreset: [5, 5, 4, 5, 5, 4],
  },
  {
    id: 'nicky',
    title: 'Nicky, la aprendiz de bruja',
    originalTitleJa: '魔女の宅急便',
    directorYear: 'Hayao Miyazaki (1989)',
    duration: '103 min',
    cycles: ['c2'],
    cycleLabel: '2.º Ciclo (8–10 años)',
    ageBadge: 'Apta todos los públicos · Empleada en piloto Madrid',
    ageGate: 'apto',
    severity: 'safe',
    axes: 'Igualdad de género, subversión de roles tradicionales, oficios, independencia y vida urbana en comunidad.',
    empathy: 'Coeducación, empatía hacia el proceso de autonomía personal y valoración de las redes de acogida.',
    canariasBridge: 'La ciudad y el barrio canario como espacios de convivencia; comercio local y oficios; acogida de alumnado recién llegado al municipio.',
    emocreaAxes: 'Gestión de la frustración y el bloqueo creativo; autoestima y petición de ayuda en comunidad.',
    caution: 'Aprovechar sus pausas contemplativas (ma) para inferir estados de ánimo sin diálogo explícito.',
    officialStillsUrl: 'https://www.ghibli.jp/works/majo/',
    officialStills: [
      'https://www.ghibli.jp/gallery/majo019.jpg',
      'https://www.ghibli.jp/gallery/majo006.jpg',
      'https://www.ghibli.jp/gallery/majo031.jpg',
      'https://www.ghibli.jp/gallery/majo043.jpg',
    ],
    rubricPreset: [5, 5, 5, 5, 3, 5],
  },
  {
    id: 'arrietty',
    title: 'Arrietty y el mundo de los diminutos',
    originalTitleJa: '借りぐらしのアリエッティ',
    directorYear: 'Hiromasa Yonebayashi / Guion Miyazaki (2010)',
    duration: '94 min',
    cycles: ['c2'],
    cycleLabel: '2.º Ciclo (8–10 años)',
    ageBadge: 'Apta todos los públicos · Repertorios escolares',
    ageGate: 'apto',
    severity: 'safe',
    axes: 'Convivencia con grupos minoritarios, noción de desplazamiento, vivienda y acceso desigual a recursos.',
    empathy: 'Reconocimiento de la alteridad y superación del prejuicio hacia quien es percibido como diferente.',
    canariasBridge: 'Convivencia intercultural en barrios canarios, respeto a minorías y consumo responsable de recursos limitados en un territorio insular.',
    emocreaAxes: 'Superación del miedo a lo desconocido; construcción de confianza entre personas de mundos distintos.',
    caution: 'Reforzar con rutinas de toma de perspectiva y fuentes locales al contar con menos guías didácticas publicadas.',
    officialStillsUrl: 'https://www.ghibli.jp/works/karigurashi/',
    officialStills: [
      'https://www.ghibli.jp/gallery/karigurashi017.jpg',
      'https://www.ghibli.jp/gallery/karigurashi005.jpg',
      'https://www.ghibli.jp/gallery/karigurashi029.jpg',
      'https://www.ghibli.jp/gallery/karigurashi042.jpg',
    ],
    rubricPreset: [4, 4, 5, 4, 4, 4],
  },
  {
    id: 'chihiro',
    title: 'El viaje de Chihiro',
    originalTitleJa: '千と千尋の神隠し',
    directorYear: 'Hayao Miyazaki (2001)',
    duration: '125 min',
    cycles: ['c3'],
    cycleLabel: '3.er Ciclo (10–12 años)',
    ageBadge: 'Apta todos los públicos · Aviso escenas intensas <8 años',
    ageGate: 'apto',
    severity: 'safe',
    axes: 'Migración y cuestión laboral, pérdida del nombre e identidad, derechos de la infancia y ética del consumo.',
    empathy: 'Amistad igualitaria (Chihiro y Haku), empatía hacia personas vulnerables y resiliencia ante la adversidad.',
    canariasBridge: 'Memoria de la emigración canaria y Canarias como tierra de acogida; derechos laborales y protección frente al trabajo infantil (EVCE CE3); consumo responsable.',
    emocreaAxes: 'Regulación del miedo en entornos hostiles; conservación de la identidad personal y empatía hacia quien sufre exclusión.',
    caution: 'Exige visionado fragmentado en 3–4 bloques (>2 h) y contextualización cultural japonesa sin exotismo ni orientalismo.',
    officialStillsUrl: 'https://www.ghibli.jp/works/chihiro/',
    officialStills: [
      'https://www.ghibli.jp/gallery/chihiro043.jpg',
      'https://www.ghibli.jp/gallery/chihiro014.jpg',
      'https://www.ghibli.jp/gallery/chihiro025.jpg',
      'https://www.ghibli.jp/gallery/chihiro035.jpg',
    ],
    rubricPreset: [5, 4, 5, 5, 4, 5],
  },
  {
    id: 'castillo',
    title: 'El castillo ambulante',
    originalTitleJa: 'ハウルの動く城',
    directorYear: 'Hayao Miyazaki (2004)',
    duration: '119 min',
    cycles: ['c3'],
    cycleLabel: '3.er Ciclo (10–12 años)',
    ageBadge: 'No recomendada menores de 7 años (ICAA)',
    ageGate: 'apto',
    severity: 'safe',
    axes: 'Conflicto bélico, cultura de paz y no violencia, envejecimiento y dignidad, impacto de la guerra sobre civiles.',
    empathy: 'Empatía en escenarios de guerra, ruptura de prejuicios etarios (Sophie) y rechazo crítico de la violencia.',
    canariasBridge: 'Cultura de paz y convivencia democrática (CMNSC CE9 / EVCE CE2); diálogo intergeneracional con personas mayores en Canarias.',
    emocreaAxes: 'Aceptación corporal y envejecimiento; manejo de la ansiedad ante conflictos externos y cooperación familiar elegida.',
    caution: 'Acompañar con mapa visual de personajes (DUA) y contextualización sobre el mensaje antibélico de Studio Ghibli.',
    officialStillsUrl: 'https://www.ghibli.jp/works/howl/',
    officialStills: [
      'https://www.ghibli.jp/gallery/howl018.jpg',
      'https://www.ghibli.jp/gallery/howl007.jpg',
      'https://www.ghibli.jp/gallery/howl029.jpg',
      'https://www.ghibli.jp/gallery/howl044.jpg',
    ],
    rubricPreset: [5, 4, 5, 5, 3, 5],
  },
  {
    id: 'pompoko',
    title: 'Pompoko',
    originalTitleJa: '平成狸合戦ぽんぽこ',
    directorYear: 'Isao Takahata (1994)',
    duration: '119 min',
    cycles: ['c3'],
    cycleLabel: '3.er Ciclo (10–12 años)',
    ageBadge: 'Recomendada 3.er ciclo con alta mediación cultural',
    ageGate: 'apto',
    severity: 'mediated',
    axes: 'Transformación del territorio, conflictos de intereses urbanos, sostenibilidad, identidad cultural y folclore.',
    empathy: 'Empatía ante el desplazamiento de comunidades y análisis complejo de intereses contrapuestos sin maniqueísmo.',
    canariasBridge: 'Transformación territorial en Canarias: expansión urbanística y turística frente a barrancos, agricultura tradicional y paisajes protegidos (Agenda Canaria 2030).',
    emocreaAxes: 'Elaboración de la pérdida territorial y canalización constructiva de la preocupación ecosocial sin caer en ecoansiedad.',
    caution: 'Explicar previamente el folclore japonés del tanuki (grabados ukiyo-e) y evitar el sesgo estrictamente ecologista (Sánchez Domínguez, 2020).',
    officialStillsUrl: 'https://www.ghibli.jp/works/tanuki/',
    officialStills: [
      'https://www.ghibli.jp/gallery/tanuki018.jpg',
      'https://www.ghibli.jp/gallery/tanuki004.jpg',
      'https://www.ghibli.jp/gallery/tanuki033.jpg',
      'https://www.ghibli.jp/gallery/tanuki046.jpg',
    ],
    rubricPreset: [4, 3, 4, 4, 5, 5],
  },
  {
    id: 'porco',
    title: 'Porco Rosso',
    originalTitleJa: '紅の豚',
    directorYear: 'Hayao Miyazaki (1992)',
    duration: '94 min',
    cycles: ['c3'],
    cycleLabel: '3.er Ciclo (11–12 años · 6.º con mediación)',
    ageBadge: 'Apta todos los públicos (ICAA) · Alta mediación histórica',
    ageGate: 'apto',
    severity: 'mediated',
    axes: 'Memoria democrática y antifascismo (Europa de 1929), consecuencias de la guerra, crisis económica y protagonismo laboral femenino (taller Piccolo).',
    empathy: 'Empatía histórica contra el presentismo, dignidad personal frente al totalitarismo y reconocimiento del liderazgo femenino (Fio).',
    canariasBridge: 'Memoria democrática y papel histórico de las mujeres en Canarias sosteniendo familias y oficios durante los ciclos de emigración masculina a América (CMNSC CE7–CE8 · EVCE CE2).',
    emocreaAxes: 'Elaboración de la culpa del superviviente, autoimagen y confianza intergeneracional sin maniqueísmo.',
    caution: 'Recomendada solo en 6.º de Primaria (o ESO) con contextualización de la Europa de entreguerras (1929) y lectura crítica del consumo de tabaco y alcohol de época.',
    officialStillsUrl: 'https://www.ghibli.jp/works/porco/',
    officialStills: [
      'https://www.ghibli.jp/gallery/porco014.jpg',
      'https://www.ghibli.jp/gallery/porco005.jpg',
      'https://www.ghibli.jp/gallery/porco026.jpg',
      'https://www.ghibli.jp/gallery/porco041.jpg',
    ],
    rubricPreset: [4, 3, 4, 4, 2, 5],
  },
  {
    id: 'mononoke',
    title: 'La princesa Mononoke',
    originalTitleJa: 'もののけ姫',
    directorYear: 'Hayao Miyazaki (1997)',
    duration: '134 min',
    cycles: ['cautela'],
    cycleLabel: 'Frontera +12 · Solo fragmentos en 6.º o ESO',
    ageBadge: 'ICAA: No recomendada menores de 12 años',
    ageGate: 'frontera',
    severity: 'restricted',
    axes: 'Ética ambiental, conflicto bélico, comunidad industrial (Lady Eboshi) frente a preservación ecológica.',
    empathy: 'Superación del maniqueísmo al analizar conflictos históricos y territoriales sin villanos puros.',
    canariasBridge: 'Solo mediante fragmentos breves acotados en 6.º (con permiso familiar): debate sobre uso de recursos vs. protección de espacios naturales canarios.',
    emocreaAxes: 'Análisis de dilemas morales intensos y control de la ira o resentimiento.',
    caution: 'NO proyectar íntegramente en Primaria por calificación ICAA +12 y violencia gráfica; usar solo secuencias breves autorizadas o reservar para ESO.',
    officialStillsUrl: 'https://www.ghibli.jp/works/mononoke/',
    officialStills: [
      'https://www.ghibli.jp/gallery/mononoke019.jpg',
      'https://www.ghibli.jp/gallery/mononoke006.jpg',
      'https://www.ghibli.jp/gallery/mononoke031.jpg',
      'https://www.ghibli.jp/gallery/mononoke045.jpg',
    ],
    rubricPreset: [5, 1, 5, 4, 5, 5],
  },
  {
    id: 'luciernagas',
    title: 'La tumba de las luciérnagas',
    originalTitleJa: '火垂るの墓',
    directorYear: 'Isao Takahata (1988)',
    duration: '89 min',
    cycles: ['cautela'],
    cycleLabel: 'Excluida en Primaria · Reservar para ESO',
    ageBadge: 'No recomendada menores de 12 años · Riesgo traumático',
    ageGate: 'noapto',
    severity: 'restricted',
    axes: 'Posguerra japonesa, vulnerabilidad extrema, duelo y consecuencias devastadoras de la guerra sobre la infancia.',
    empathy: 'Empatía histórica y reconocimiento de las víctimas civiles de la violencia bélica.',
    canariasBridge: 'Reservar para Secundaria (memoria histórica y derechos humanos). En Primaria, trabajar cultura de paz mediante El castillo ambulante.',
    emocreaAxes: 'Exige madurez emocional de Secundaria; en <12 años puede desencadenar estrés empático traumático y bloqueo afectivo.',
    caution: 'Excluida de visionado en Educación Primaria por alto riesgo de estrés empático traumático; sustituir por El castillo ambulante.',
    rubricPreset: [5, 0, 4, 3, 2, 5],
  },
];

export const ABC_PHASES: AbcPhase[] = [
  {
    phase: 1,
    moment: 'Fase 1 · Antes',
    shortTitle: 'Preparación y contexto',
    title: 'Preparación docente, pre-visionado y contextualización canaria',
    subtitle: 'Fase de Introducción (Endacott y Brooks, 2013) · Prevención del orientalismo',
    summary: 'Pre-visionado docente, pregunta-reto social y anclaje territorial e intercultural.',
    points: [
      'Pre-visionado docente riguroso con ficha de objetivos, competencias específicas (CE5–CE9) y saberes del Decreto 211/2022 para seleccionar secuencias clave (Sánchez Domínguez, 2020).',
      'Formulación de una pregunta-reto social abierta vinculada a Sociedades y territorios y Contenidos Canarios.',
      'Activación de conocimientos previos, ubicación geográfica e histórica mediante mapas y fotografías reales, y mediación cultural sobre folclore o normas japonesas para evitar estereotipos exóticos.',
    ],
  },
  {
    phase: 2,
    moment: 'Fase 2 · Durante',
    shortTitle: 'Visionado fragmentado',
    title: 'Visionado activo fragmentado y lectura audiovisual (BFI + EMOCREA)',
    subtitle: 'Dimensiones Cultural y Crítica (British Film Institute) · Pausas ma (間)',
    summary: 'Bloques de 20–30 min, pausas contemplativas y lectura del lenguaje fílmico.',
    points: [
      'División del largometraje en bloques de 20 a 30 minutos (o análisis de secuencias nucleares bajo el art. 32 TRLPI) para impedir el consumo pasivo.',
      'Detención estratégica en las pausas contemplativas (ma) o dilemas morales clave para registrar emociones en un diario de visionado o panel EMOCREA.',
      'Lectura crítica audiovisual guiada: ¿cómo comunican la emoción del personaje el silencio, el encuadre, la paleta de color o la música?',
    ],
  },
  {
    phase: 3,
    moment: 'Fase 3 · Profundización',
    shortTitle: 'Fuentes y Rutinas Zero',
    title: 'Indagación dialógica, contraste con fuentes canarias y rutinas de perspectiva',
    subtitle: 'Neutralización del presentismo y la interferencia emocional',
    summary: 'Triangulación con fuentes reales de Canarias y rutinas del Project Zero.',
    points: [
      'Triangulación de la ficción animada con fuentes reales adaptadas al ciclo: historia oral familiar canaria, planos municipales, fotografías históricas del crecimiento urbano o datos demográficos.',
      'Tertulia dialógica o debate cooperativo aplicando Círculo de Puntos de Vista y Pensar en la Otra Cara (Project Zero de Harvard) para coordinar posturas sin maniqueísmo.',
    ],
  },
  {
    phase: 4,
    moment: 'Fase 4 · Cierre',
    shortTitle: 'Transferencia ciudadana',
    title: 'Transferencia comunitaria, creación expresiva y metacognición',
    subtitle: 'Demostración y Reflexión + Dimensión Creativa (BFI) + Agencia constructiva',
    summary: 'Producto transferible al centro o barrio y prevención de la ecoansiedad.',
    points: [
      'Elaboración de un producto final transferible a la comunidad educativa o local (mural de cuidados, mapa del barrio, pódcast, cartas en primera persona o storyboard alternativo).',
      'Canalización de la preocupación ecosocial o ética hacia acciones concretas en el entorno cercano para prevenir la parálisis de la ecoansiedad (Sobel).',
      'Cierre metacognitivo sobre cómo evolucionó el juicio inicial tras contrastar fuentes reales y escuchar otras perspectivas.',
    ],
  },
];

export const DUA_MEASURES_CATALOG = [
  'Subtítulos activos y apoyo visual (discapacidad auditiva, TEL o incorporación tardía)',
  'Audiodescripción guiada en escenas silenciosas y pausas contemplativas (ma)',
  'Mapa visual de personajes con nombres japoneses y relaciones principales',
  'Panel de 7 emociones / pictogramas y diarios orales o ilustrados como alternativa a la redacción extensa',
  'Anticipación visual de escenas emocionalmente intensas (apoyo a TEA y neurodiversidad)',
  'Comunicación informativa previa a las familias ante temáticas sensibles (enfermedad, guerra o migración)',
];

export const EVALUATION_TOOLS_CATALOG = [
  'Rúbrica formativa de empatía social e histórica (4 niveles de progresión)',
  'Diario de visionado / Ticket de salida con emociones (1.er ciclo y EMOCREA)',
  'Lista de cotejo de participación dialógica y rutinas Project Zero',
  'Coevaluación y autoevaluación metacognitiva del producto final',
  'RTT de Flavell (diagnóstico visual sin barrera lectoescritora, 6–10 años)',
  'TECA o EmQue-CA (pre/post en investigación-acción, 3.er ciclo)',
  'Escala EDI adaptada (identificación con personajes, 5.º–6.º Primaria)',
];

export const CANARY_SDA_TEMPLATES: Record<'sda1' | 'sda2' | 'sda3', SdaDraft> = {
  sda1: {
    id: 'sda1',
    title: 'Quién cuida a quién: redes familiares, medianías y monteverde con Totoro',
    authorGroup: 'Seminario de Didáctica de las Ciencias Sociales · Grupo 1.er Ciclo',
    subjectUniversity: 'Grado en Educación Primaria · Didáctica de las Ciencias Sociales (Canarias)',
    cycle: 'c1',
    course: '2.º de Primaria',
    sessionsCount: 6,
    filmId: 'totoro',
    legalMode: 'plataforma',
    cmnscCompetencies: ['CE5', 'CE7', 'CE8', 'CE9'],
    criteriosSelected: [
      'CMNSC 5.1 (1.er ciclo): Identificar características y relaciones básicas entre elementos del medio natural, social y cultural del entorno canario cercano.',
      'CMNSC 7.1 (1.er ciclo): Ordenar cronológicamente hechos de la historia personal y familiar mediante fuentes orales y objetos cotidianos.',
      'CMNSC 8.1 (1.er ciclo): Mostrar actitudes de respeto, empatía y corresponsabilidad ante la diversidad familiar y de género en el aula y el entorno.',
    ],
    emocreaAxis: EMOCREA_AXES[0],
    evceAxis: 'Trabajo transversal desde CMNSC, EMOCREA y Acción Tutorial (área EVCE específica en 3.er ciclo).',
    contenidosCanarios: [
      CONTENIDOS_CANARIOS_CATALOG[0],
      CONTENIDOS_CANARIOS_CATALOG[2],
    ],
    challengeQuestion: '¿Cómo nos cuidamos en nuestra familia, colegio y barrio cuando alguien atraviesa un momento difícil, y cómo cuidamos el entorno natural que compartimos?',
    canariasSources: 'Entrevistas orales breves a abuelas, abuelos y vecindario sobre redes de apoyo cotidiano; fotografías comparadas de paisajes de medianías y laurisilva/monteverde canario frente al entorno rural de Totoro.',
    projectZeroRoutine: 'circulo',
    phase1Notes: 'Pre-visionado docente y mapa sencillo de Japón y Canarias. Activación sobre mudanzas, miedos infantiles y cómo los bosques canarios (laurisilva) guardan vida y agua.',
    phase2Notes: 'Visionado en 3 bloques de 25–30 min a través de Aulafilm. Pausas en las escenas silenciosas (ma) de la parada del autobús y el bosque para identificar emociones con tarjetas visuales.',
    phase3Notes: 'Puesta en común de las entrevistas familiares recogidas en casa y Círculo de Puntos de Vista simplificado (Mei, Satsuki, la abuela vecina y el padre).',
    phase4Notes: 'Elaboración cooperativa del mural «Red de cuidados del colegio» y una guía ilustrada de bienvenida para alumnado nuevo; cierre metacognitivo con panel de 7 emojis.',
    sessionPlan: [
      {
        id: 'sda1-s1',
        sessionNumber: 1,
        phase: 'Fase 1 · Antes',
        duration: '50 min',
        grouping: 'Gran grupo',
        activity: 'Asamblea inicial con fotografías de medianías y laurisilva canaria; presentación de la pregunta-reto y mapa sencillo Japón–Canarias.',
        evidence: 'Lluvia de ideas inicial y diagnóstico oral de empatía (RTT visual).',
      },
      {
        id: 'sda1-s2',
        sessionNumber: 2,
        phase: 'Fase 2 · Durante',
        duration: '50 min',
        grouping: 'Gran grupo · Parejas',
        activity: 'Visionado fragmentado del bloque 1–2 de Mi vecino Totoro (Aulafilm) con pausa contemplativa (ma) en la mudanza y la parada del autobús.',
        evidence: 'Tarjetas emocionales ilustradas (EMOCREA) tras cada pausa ma.',
      },
      {
        id: 'sda1-s3',
        sessionNumber: 3,
        phase: 'Fase 2 · Durante',
        duration: '50 min',
        grouping: 'Gran grupo',
        activity: 'Visionado del bloque 3 (desenlace) y lectura guiada de gestos, música y paisajes de cuidado entre hermanas y vecindario.',
        evidence: 'Registro en el diario visual de escenas de cuidado.',
      },
      {
        id: 'sda1-s4',
        sessionNumber: 4,
        phase: 'Fase 3 · Profundización',
        duration: '50 min',
        grouping: 'Equipos cooperativos (4)',
        activity: 'Puesta en común de entrevistas breves a abuelas, abuelos y vecindario canario sobre redes de apoyo en el barrio y las medianías.',
        evidence: 'Ficha oral o grabada de historia familiar (fuente primaria).',
      },
      {
        id: 'sda1-s5',
        sessionNumber: 5,
        phase: 'Fase 3 · Profundización',
        duration: '50 min',
        grouping: 'Gran grupo · Equipos',
        activity: 'Círculo de Puntos de Vista simplificado adoptando el rol de Mei, Satsuki, la abuela vecina y el padre.',
        evidence: 'Rúbrica de observación de adopción de perspectivas (niveles 1–4).',
      },
      {
        id: 'sda1-s6',
        sessionNumber: 6,
        phase: 'Fase 4 · Cierre',
        duration: '50 min',
        grouping: 'Equipos cooperativos (4)',
        activity: 'Creación y exposición del mural «Red de cuidados del colegio» y guía ilustrada de bienvenida; cierre metacognitivo.',
        evidence: 'Mural transferible y ticket visual de autoevaluación (7 emojis).',
      },
    ],
    finalProduct: 'Mural «Red de cuidados del colegio» y guía ilustrada de bienvenida para alumnado recién incorporado con apoyo pictográfico.',
    duaMeasures: [
      DUA_MEASURES_CATALOG[0],
      DUA_MEASURES_CATALOG[2],
      DUA_MEASURES_CATALOG[3],
      DUA_MEASURES_CATALOG[5],
    ],
    evaluationTools: [
      EVALUATION_TOOLS_CATALOG[0],
      EVALUATION_TOOLS_CATALOG[1],
      EVALUATION_TOOLS_CATALOG[4],
    ],
  },
  sda2: {
    id: 'sda2',
    title: 'Espacios amables del barrio: autonomía, igualdad y litoral con Nicky y Ponyo',
    authorGroup: 'Seminario de Didáctica de las Ciencias Sociales · Grupo 2.º Ciclo',
    subjectUniversity: 'Grado en Educación Primaria · Didáctica de las Ciencias Sociales (Canarias)',
    cycle: 'c2',
    course: '4.º de Primaria',
    sessionsCount: 7,
    filmId: 'nicky',
    legalMode: 'fragmentos',
    cmnscCompetencies: ['CE5', 'CE6', 'CE8', 'CE9'],
    criteriosSelected: [
      'CMNSC 5.2 (2.º ciclo): Interpretar representaciones del espacio próximo (planos y recorridos) valorando el patrimonio local canario.',
      'CMNSC 8.1 (2.º ciclo): Analizar la diversidad cultural y desmontar roles o estereotipos de género en oficios y vida comunitaria.',
      'CMNSC 9.1 (2.º ciclo): Adoptar estrategias democráticas y dialogadas en la gestión de espacios comunes del colegio y el barrio.',
    ],
    emocreaAxis: EMOCREA_AXES[2],
    evceAxis: 'Integración transversal de igualdad de género y cultura de paz previa al 3.er ciclo.',
    contenidosCanarios: [
      CONTENIDOS_CANARIOS_CATALOG[1],
      CONTENIDOS_CANARIOS_CATALOG[5],
    ],
    challengeQuestion: '¿Qué hace que un barrio o localidad canaria sea un lugar acogedor e igualitario para quien llega por primera vez, independientemente de su género u origen?',
    canariasSources: 'Plano real del barrio o casco histórico del municipio del CEIP; listado de oficios y comercios locales; contraste con recorridos seguros e inclusivos para la infancia.',
    projectZeroRoutine: 'otra-cara',
    phase1Notes: 'Presentación del reto urbano y exploración de los oficios del barrio. Mediación cultural sobre la autonomía infantil y las normas de convivencia en la ciudad de Koriko.',
    phase2Notes: 'Análisis de 5 secuencias clave de Nicky, la aprendiz de bruja (amparado en el art. 32 TRLPI) fijándonos en encuadres de soledad, música y pausas ma cuando Nicky pierde su confianza.',
    phase3Notes: 'Contraste con el plano real del barrio del colegio y aplicación de la rutina Pensar en la Otra Cara sobre estereotipos de género en el trabajo y acogida vecinal.',
    phase4Notes: 'Diseño de un mapa participativo de «Espacios amables del barrio» y decálogo de convivencia igualitaria presentado al resto del ciclo.',
    sessionPlan: [
      {
        id: 'sda2-s1',
        sessionNumber: 1,
        phase: 'Fase 1 · Antes',
        duration: '50 min',
        grouping: 'Gran grupo',
        activity: 'Presentación del reto sobre acogida en el barrio; exploración del plano del municipio del CEIP y oficios locales sin estereotipos.',
        evidence: 'Mapa mental inicial de oficios y lugares de encuentro del barrio.',
      },
      {
        id: 'sda2-s2',
        sessionNumber: 2,
        phase: 'Fase 2 · Durante',
        duration: '50 min',
        grouping: 'Gran grupo · Parejas',
        activity: 'Visionado de secuencias 1–3 de Nicky, la aprendiz de bruja (art. 32 TRLPI): llegada a Koriko, soledad y acogida en la panadería.',
        evidence: 'Ficha de lectura fílmica (encuadre, color y emociones).',
      },
      {
        id: 'sda2-s3',
        sessionNumber: 3,
        phase: 'Fase 2 · Durante',
        duration: '50 min',
        grouping: 'Gran grupo',
        activity: 'Visionado de secuencias 4–5: bloqueo emocional de Nicky, diálogo con Ursula y pausa silenciosa (ma) en el bosque.',
        evidence: 'Diario de emociones (EMOCREA) y glosario de señales no verbales.',
      },
      {
        id: 'sda2-s4',
        sessionNumber: 4,
        phase: 'Fase 3 · Profundización',
        duration: '50 min',
        grouping: 'Equipos cooperativos (4)',
        activity: 'Contraste con ortofotos IDECanarias / plano del barrio y archivo fotográfico FEDAC: evolución de comercios y mujeres trabajadoras.',
        evidence: 'Tabla comparativa Koriko vs. barrio real del CEIP.',
      },
      {
        id: 'sda2-s5',
        sessionNumber: 5,
        phase: 'Fase 3 · Profundización',
        duration: '50 min',
        grouping: 'Equipos cooperativos (4)',
        activity: 'Rutina Pensar en la Otra Cara sobre estereotipos de género en oficios y experiencias de quien llega por primera vez a una isla.',
        evidence: 'Hoja argumentada de rutina Project Zero (lista de cotejo).',
      },
      {
        id: 'sda2-s6',
        sessionNumber: 6,
        phase: 'Fase 4 · Cierre',
        duration: '50 min',
        grouping: 'Equipos cooperativos (4)',
        activity: 'Elaboración cooperativa del mapa participativo de «Espacios amables del barrio» y decálogo de convivencia igualitaria.',
        evidence: 'Borrador revisado con diana de coevaluación entre pares.',
      },
      {
        id: 'sda2-s7',
        sessionNumber: 7,
        phase: 'Fase 4 · Cierre',
        duration: '50 min',
        grouping: 'Gran grupo · Claustro',
        activity: 'Presentación del mapa al resto del ciclo y reflexión metacognitiva sobre qué aprendimos al mirar desde la perspectiva ajena.',
        evidence: 'Producto final expuesto y rúbrica de progresión (niveles 1–4).',
      },
    ],
    finalProduct: 'Mapa participativo de «Espacios amables del barrio» y decálogo ilustrado de convivencia igualitaria compartido con el claustro y familias.',
    duaMeasures: [
      DUA_MEASURES_CATALOG[0],
      DUA_MEASURES_CATALOG[1],
      DUA_MEASURES_CATALOG[2],
      DUA_MEASURES_CATALOG[3],
    ],
    evaluationTools: [
      EVALUATION_TOOLS_CATALOG[0],
      EVALUATION_TOOLS_CATALOG[2],
      EVALUATION_TOOLS_CATALOG[3],
    ],
  },
  sda3: {
    id: 'sda3',
    title: 'Fronteras, trabajo y territorio insular: otras miradas desde Chihiro y Canarias',
    authorGroup: 'Seminario de Didáctica de las Ciencias Sociales · Grupo 3.er Ciclo',
    subjectUniversity: 'Grado en Educación Primaria · Didáctica de las Ciencias Sociales (Canarias)',
    cycle: 'c3',
    course: '6.º de Primaria',
    sessionsCount: 8,
    filmId: 'chihiro',
    legalMode: 'plataforma',
    cmnscCompetencies: ['CE6', 'CE7', 'CE8', 'CE9'],
    criteriosSelected: [
      'CMNSC 6.1–6.2 (3.er ciclo): Promover estilos de vida sostenibles y analizar conflictos socioambientales insulares y globales vinculados a la Agenda Canaria 2030.',
      'CMNSC 7.1–7.2 (3.er ciclo): Interpretar procesos históricos y transformaciones territoriales mediante fuentes primarias evitando el presentismo.',
      'CMNSC 8.1–8.2 (3.er ciclo): Valorar la diversidad cultural, los movimientos migratorios y la igualdad de género desde los derechos humanos.',
    ],
    emocreaAxis: EMOCREA_AXES[3],
    evceAxis: EVCE_AXES[1],
    contenidosCanarios: [
      CONTENIDOS_CANARIOS_CATALOG[3],
      CONTENIDOS_CANARIOS_CATALOG[4],
    ],
    challengeQuestion: '¿Cómo influyen el desplazamiento, el trabajo y el consumo en la identidad de las personas, y qué nos enseña la historia migratoria de Canarias para construir comunidades más justas?',
    canariasSources: 'Fotografías y testimonios de la emigración histórica canaria a América junto a relatos actuales de acogida intercultural en Canarias; textos adaptados de la Convención sobre los Derechos del Niño (trabajo infantil).',
    projectZeroRoutine: 'ambas',
    phase1Notes: 'Contextualización histórica y cultural (sin orientalismo): presentación de la pregunta-reto y vínculo entre la pérdida del nombre de Chihiro/Sen y los procesos de migración y derechos laborales.',
    phase2Notes: 'Visionado fragmentado en 4 bloques vía Aulafilm. Diario de visionado crítico analizando cómo el color, el silencio (ma) del tren sobre el agua y la escala espacial construyen empatía.',
    phase3Notes: 'Triangulación con fuentes migratorias canarias y derechos de la infancia (EVCE CE3). Aplicación completa del Círculo de Puntos de Vista (Chihiro, Haku, Yubaba, Sin Cara y padres) y debate Pensar en la Otra Cara.',
    phase4Notes: 'Producción del pódcast o exposición escolar «Otras miradas en Canarias» (cartas en primera persona, storyboard alternativo de una escena y propuestas cívicas de acogida para el centro).',
    sessionPlan: [
      {
        id: 'sda3-s1',
        sessionNumber: 1,
        phase: 'Fase 1 · Antes',
        duration: '50 min',
        grouping: 'Gran grupo · Individual',
        activity: 'Activación de la pregunta-reto y mediación cultural (sin orientalismo); pretest breve de empatía y perspectiva (TECA / EmQue-CA).',
        evidence: 'Cuestionario inicial y preguntas guía en el cuaderno de campo.',
      },
      {
        id: 'sda3-s2',
        sessionNumber: 2,
        phase: 'Fase 2 · Durante',
        duration: '55 min',
        grouping: 'Gran grupo',
        activity: 'Visionado fragmentado bloques 1–2 de El viaje de Chihiro (Aulafilm): pérdida del nombre, trabajo y primera aproximación a la casa de baños.',
        evidence: 'Diario de visionado crítico (análisis de planos, luz y emociones).',
      },
      {
        id: 'sda3-s3',
        sessionNumber: 3,
        phase: 'Fase 2 · Durante',
        duration: '55 min',
        grouping: 'Gran grupo · Parejas',
        activity: 'Visionado bloques 3–4 con pausa contemplativa (ma) en la secuencia del tren sobre el agua y análisis de la transformación de Sin Cara.',
        evidence: 'Ficha BFI (dimensión crítica) sobre el uso del silencio y el espacio.',
      },
      {
        id: 'sda3-s4',
        sessionNumber: 4,
        phase: 'Fase 3 · Profundización',
        duration: '50 min',
        grouping: 'Equipos cooperativos (4)',
        activity: 'Triangulación con fuentes de Memoria Digital de Canarias (mdC), datos del ISTAC sobre migraciones y artículos de la Convención de Derechos del Niño (EVCE).',
        evidence: 'Dossier de fuentes primarias comentadas (evitando presentismo).',
      },
      {
        id: 'sda3-s5',
        sessionNumber: 5,
        phase: 'Fase 3 · Profundización',
        duration: '50 min',
        grouping: 'Equipos cooperativos (4)',
        activity: 'Aplicación completa del Círculo de Puntos de Vista (Chihiro, Haku, Yubaba, Sin Cara y padres) en tercera persona (Selman Nivel 3).',
        evidence: 'Matriz de perspectivas múltiples evaluada con rúbrica de 4 niveles.',
      },
      {
        id: 'sda3-s6',
        sessionNumber: 6,
        phase: 'Fase 3 · Profundización',
        duration: '50 min',
        grouping: 'Gran grupo · Debate',
        activity: 'Debate estructurado Pensar en la Otra Cara: dignidad laboral, consumo responsable y acogida intercultural en los municipios canarios.',
        evidence: 'Acta de argumentos cívicos y acuerdos de convivencia.',
      },
      {
        id: 'sda3-s7',
        sessionNumber: 7,
        phase: 'Fase 4 · Cierre',
        duration: '55 min',
        grouping: 'Equipos cooperativos (4)',
        activity: 'Producción creativa (BFI Creativa): guion y grabación del pódcast escolar o storyboard alternativo + carta de acogida comunitaria.',
        evidence: 'Storyboard alternativo / guion de pódcast con revisión DUA.',
      },
      {
        id: 'sda3-s8',
        sessionNumber: 8,
        phase: 'Fase 4 · Cierre',
        duration: '50 min',
        grouping: 'Gran grupo · Comunidad',
        activity: 'Exposición «Otras miradas en Canarias», postest breve (TECA / EDI) y cierre metacognitivo sobre transferencia al centro.',
        evidence: 'Producto final difundido en el CEIP, postest y coevaluación.',
      },
    ],
    finalProduct: 'Exposición y pódcast escolar «Otras miradas en Canarias»: cartas en primera persona, storyboard alternativo (BFI Creativa) y carta de acogida comunitaria.',
    duaMeasures: [
      DUA_MEASURES_CATALOG[0],
      DUA_MEASURES_CATALOG[2],
      DUA_MEASURES_CATALOG[4],
      DUA_MEASURES_CATALOG[5],
    ],
    evaluationTools: [
      EVALUATION_TOOLS_CATALOG[0],
      EVALUATION_TOOLS_CATALOG[3],
      EVALUATION_TOOLS_CATALOG[5],
      EVALUATION_TOOLS_CATALOG[6],
    ],
  },
};

export const PROGRESSION_RUBRIC: ProgressionRow[] = [
  {
    level: 1,
    name: 'Nivel 1 · Inicial (Otro / Pasado «divi»)',
    context: 'Ignora el contexto del filme y de las fuentes; juzga conductas de otras épocas o culturas como irracionales.',
    perspective: 'Perspectiva egocéntrica única; se limita a relatar hechos literales del argumento.',
    affect: 'Implicación afectiva ausente, puramente lúdica o de rechazo estereotipado.',
    bfi: 'Concibe la película como entretenimiento transparente sin reparar en recursos expresivos.',
  },
  {
    level: 2,
    name: 'Nivel 2 · Estereotipado',
    context: 'Explica el conflicto mediante etiquetas dicotómicas genéricas («buenos y malos», clichés culturales).',
    perspective: 'Atribuye motivaciones convencionales o estereotipos de rol (género, edad, origen) sin matices.',
    affect: 'Simpatía parcial limitada a un único protagonista; dificultad para comprender a otros actores.',
    bfi: 'Identifica recursos aislados (música triste o alegre) sin vincularlos al sentido social.',
  },
  {
    level: 3,
    name: 'Nivel 3 · Empatía cotidiana (presentista)',
    context: 'Reconoce la dimensión humana del conflicto, pero interpreta acciones solo desde valores del presente.',
    perspective: 'Admite que el personaje piensa distinto, pero proyecta soluciones propias sin coordinar posturas.',
    affect: 'Conexión emocional genuina, aunque vulnerable a interferencia emocional o estrés empático.',
    bfi: 'Relaciona escenas clave o pausas silenciosas con los sentimientos de los personajes.',
  },
  {
    level: 4,
    name: 'Nivel 4 · Empatía contextualizada y crítica',
    context: 'Explica dilemas integrando condiciones materiales, culturales e históricas apoyadas en fuentes reales.',
    perspective: 'Coordina múltiples perspectivas en tercera persona (Selman Nivel 3) sin legitimar injusticias.',
    affect: 'Alterna sintonía afectiva y distancia crítica; formula propuestas de cuidado transferibles al presente.',
    bfi: 'Analiza cómo encuadres, pausas (ma), color y sonido construyen empatía y los aplica en su creación.',
  },
];

export const PSYCHOMETRIC_INSTRUMENTS: PsychometricInstrument[] = [
  {
    id: 'edi',
    name: 'Escala EDI · Empatía e Identificación con Personajes',
    authors: 'Igartua y Páez (1998)',
    age: '5.º–6.º Primaria (adaptación léxica guiada)',
    alphaLabel: 'α = 0,91 (original en español)',
    alphaValue: 0.91,
    desc: 'Mide la variable mediadora fílmica (empatía emocional, cognitiva, absorción y atracción) para comprobar si el cambio actitudinal depende de la identificación con los protagonistas.',
  },
  {
    id: 'emque-cog',
    name: 'EmQue-CA · Empathy Questionnaire (Children & Adolescents)',
    authors: 'Overgaauw et al. (2017)',
    age: '9–12 años (final 2.º ciclo y 3.er ciclo)',
    alphaLabel: 'α total = 0,75 (cognitiva 0,89; afectiva 0,65)',
    alphaValue: 0.89,
    desc: 'Evalúa Empatía afectiva, Empatía cognitiva e Intención de consolar (disposición prosocial conductual correlacionada negativamente con conductas externalizantes).',
  },
  {
    id: 'teca',
    name: 'TECA · Test de Empatía Cognitiva y Afectiva',
    authors: 'López-Pérez, Fernández-Pinto y Abad (2008)',
    age: 'Desde 10 años (5.º–6.º Primaria)',
    alphaLabel: 'α global = 0,86 (subescalas 0,70–0,78)',
    alphaValue: 0.86,
    desc: 'Creado y validado originalmente en español (33 ítems). Evalúa Adopción de perspectivas, Comprensión emocional, Estrés empático y Alegría empática. Opción más robusta para 3.er ciclo.',
  },
  {
    id: 'ieca',
    name: 'IECA · Index of Empathy for Children and Adolescents',
    authors: 'Bryant (1982) · Adapt. español Pérez-Delgado et al. (1999)',
    age: 'Toda la Primaria (6–12 años)',
    alphaLabel: 'α = 0,64 a 0,72 en muestras españolas',
    alphaValue: 0.72,
    desc: '22 ítems que integran vertiente emocional y cognitiva. Útil como línea base general en 2.º–3.er ciclo, recomendando triangularlo con rúbricas de aula por su fiabilidad moderada.',
  },
  {
    id: 'rtt',
    name: 'RTT · Role-Taking Task (Tarea de Toma de Perspectiva)',
    authors: 'Flavell (1968)',
    age: '6–10 años (1.er y 2.º ciclo de Primaria)',
    alphaLabel: 'Puntuación directa (niveles 1–3 Selman)',
    desc: 'Tarea visual y oral con secuencia de 7 tarjetas ilustradas aplicable sin barrera lectoescritora. Idónea como diagnóstico rápido en 1.º–3.º de Primaria.',
  },
];

export const PSYCHOMETRIC_CHART_DATA = [
  { label: 'Escala EDI (Identificación)', value: 0.91, tone: 'atlantic' as const, note: 'α = 0,91 · Variable mediadora fílmica' },
  { label: 'EmQue-CA (Subescala Cognitiva)', value: 0.89, tone: 'laurisilva' as const, note: 'α = 0,89 · 9–12 años' },
  { label: 'TECA Global (Español 10+ años)', value: 0.86, tone: 'laurisilva' as const, note: 'α = 0,86 · Referente en español' },
  { label: 'EmQue-CA Total (9–12 años)', value: 0.75, tone: 'atlantic' as const, note: 'α = 0,75 · Incluye intención prosocial' },
  { label: 'IECA España (6–12 años)', value: 0.72, tone: 'alert' as const, note: 'α = 0,64–0,72 · Triangular con rúbrica' },
];

export const LEGAL_SCENARIOS: Record<LegalModeId, LegalScenario> = {
  fragmentos: {
    id: 'fragmentos',
    buttonLabel: '1. Pequeños fragmentos en aula',
    statusTag: 'Autorizado',
    statusHeadline: 'Amparado sin autorización previa (Art. 32 TRLPI)',
    severity: 'safe',
    conditions: 'Cobertura bajo el límite de ilustración de la enseñanza siempre que se cumplan acumulativamente: finalidad estrictamente educativa y no comercial, aula cerrada (solo alumnado matriculado), cita de autoría/fuente y respeto al test de los tres pasos.',
    recommendation: 'Vía recomendada, ágil y sin coste para analizar secuencias clave en Ciencias Sociales (y única vía pertinente para extractos muy acotados de filmes frontera +12 en 6.º con permiso familiar).',
  },
  completa: {
    id: 'completa',
    buttonLabel: '2. Película completa (DVD / Archivo)',
    statusTag: 'Requiere licencia',
    statusHeadline: 'Excede el Art. 32 TRLPI · Exige licencia de comunicación pública',
    severity: 'warn',
    conditions: 'Según EGEDA y MPLC, adquirir un DVD doméstico o cuenta personal de streaming solo autoriza el visionado privado familiar; proyectar una película íntegra en aula o salón de actos exige licencia aunque no se cobre entrada.',
    recommendation: 'Tramitar la Licencia Educativa / Umbrella de EGEDA–MPLC (tarifada según tamaño del centro) o recurrir a plataformas escolares con derechos liquidados.',
  },
  plataforma: {
    id: 'plataforma',
    buttonLabel: '3. Plataformas escolares (Aulafilm)',
    statusTag: 'Autorizado',
    statusHeadline: 'Plena cobertura legal mediante plataforma educativa licenciada',
    severity: 'safe',
    conditions: 'Los derechos de comunicación pública educativa están liquidados por la plataforma o programa institucional adherido mediante suscripción de centro o programa municipal/autonómico.',
    recommendation: 'Aulafilm ofrece catálogo legal específico para aulas y salas de cine e incluye obras de Studio Ghibli (Mi vecino Totoro, El viaje de Chihiro) acompañadas de guías didácticas.',
  },
  redes: {
    id: 'redes',
    buttonLabel: '4. Difusión en web o redes sociales',
    statusTag: 'No autorizado',
    statusHeadline: 'Fuera del límite educativo (Art. 32 TRLPI) y riesgo de imagen de menores',
    severity: 'alert',
    conditions: 'El límite docente se restringe al entorno cerrado del aula. Publicar en abierto en web o redes sociales grabaciones de clase, festivales o montajes con secuencias o música protegida infringe derechos de autor y expone la imagen de menores.',
    recommendation: 'Restringir evidencias con material fílmico al aula virtual cerrada (EVAGD / Campus Virtual) y difundir en abierto únicamente creaciones 100 % originales del alumnado con permisos de imagen vigentes.',
  },
};

export const INSTITUTIONAL_ROADMAP = [
  {
    index: '01',
    title: 'Formación docente en análisis crítico',
    body: 'Seminarios interdisciplinares en Facultades de Educación y CEP de Canarias (Didáctica de CC. SS. + Educación Artística + EMOCREA) enfocados en lectura crítica y creación audiovisual, donde solo el 31,7 % del futuro profesorado se percibe plenamente competente.',
  },
  {
    index: '02',
    title: 'Itinerario vertical de centro',
    body: 'Coordinar una película o bloque de secuencias por ciclo dentro de la concreción curricular del CEIP, asegurando cobertura legal (Aulafilm o licencia EGEDA–MPLC), filtro ICAA y protocolo DUA.',
  },
  {
    index: '03',
    title: 'Validación empírica y psicométrica',
    body: 'Superar las intervenciones breves de centro único mediante estudios multicéntricos trimestrales, validando la rúbrica de 6 dimensiones y triangulando resultados con TECA, EmQue-CA y EDI.',
  },
  {
    index: '04',
    title: 'Redes abiertas con fuentes canarias',
    body: 'Construir bancos colaborativos de Situaciones de Aprendizaje que conecten cada obra de Studio Ghibli con archivos históricos, cartografía, patrimonio natural e historia oral de los municipios canarios.',
  },
];

export const ACADEMIC_REFERENCES: AcademicReference[] = [
  {
    id: 'ref-dec211',
    category: 'normativa',
    citation:
      'Decreto 211/2022, de 10 de noviembre, por el que se establece la ordenación y el currículo de la Educación Primaria en la Comunidad Autónoma de Canarias. Boletín Oficial de Canarias, núm. 231, de 23 de noviembre de 2022.',
    scope: 'Currículo autonómico (CMNSC, EMOCREA 1.º–6.º, EVCE 3.er ciclo, Contenidos Canarios y SdA).',
  },
  {
    id: 'ref-rd157',
    category: 'normativa',
    citation:
      'Real Decreto 157/2022, de 1 de marzo, por el que se establecen la ordenación y las enseñanzas mínimas de la Educación Primaria. Boletín Oficial del Estado, núm. 52, de 2 de marzo de 2022.',
    scope: 'Enseñanzas mínimas LOMLOE y Perfil de Salida (Descriptores Operativos).',
  },
  {
    id: 'ref-trlpi',
    category: 'normativa',
    citation:
      'Real Decreto Legislativo 1/1996, de 12 de abril, por el que se aprueba el texto refundido de la Ley de Propiedad Intelectual (art. 32: citas, reseñas e ilustración con fines educativos). Boletín Oficial del Estado, núm. 97.',
    scope: 'Límite de pequeños fragmentos en aula cerrada vs. licencias EGEDA–MPLC y Aulafilm.',
  },
  {
    id: 'ref-selman',
    category: 'psicologia',
    citation:
      'Selman, R. L. (1980). The growth of interpersonal understanding: Developmental and clinical analyses. Academic Press.',
    scope: 'Niveles evolutivos 1–3 de toma de perspectiva social entre los 6 y 12 años.',
  },
  {
    id: 'ref-hoffman',
    category: 'psicologia',
    citation:
      'Hoffman, M. L. (2000). Empathy and moral development: Implications for caring and justice. Cambridge University Press.',
    scope: 'Desarrollo moral, sobrecarga empática y generalización más allá del presente inmediato.',
  },
  {
    id: 'ref-sobel',
    category: 'psicologia',
    citation:
      'Sobel, D. (1996). Beyond ecophobia: Reclaiming the heart in nature education. The Orion Society.',
    scope: 'Secuencia ecofilia → exploración local → agencia constructiva para prevenir ecoansiedad.',
  },
  {
    id: 'ref-flavell',
    category: 'psicologia',
    citation:
      'Flavell, J. H., Botkin, P. T., Fry, C. L., Wright, J. W., & Jarvis, P. E. (1968). The development of role-taking and communication skills in children. Wiley.',
    scope: 'Tarea visual RTT de toma de perspectiva (6–10 años sin barrera lectoescritora).',
  },
  {
    id: 'ref-bryant',
    category: 'psicologia',
    citation:
      'Bryant, B. K. (1982). An index of empathy for children and adolescents. Child Development, 53(2), 413–425. (Adaptación española: Pérez-Delgado et al., 1999).',
    scope: 'Índice IECA (6–12 años, α = 0,64–0,72 en muestras españolas).',
  },
  {
    id: 'ref-teca',
    category: 'psicologia',
    citation:
      'López-Pérez, B., Fernández-Pinto, I., & Abad, F. J. (2008). TECA: Test de Empatía Cognitiva y Afectiva. TEA Ediciones.',
    scope: 'Escala validada en español desde 10 años (33 ítems, α global = 0,86).',
  },
  {
    id: 'ref-emque',
    category: 'psicologia',
    citation:
      'Overgaauw, S., Rieffe, C., Broekhof, E., Crone, E. A., & Güroğlu, B. (2017). Assessing empathy across childhood and adolescence: Validation of the Empathy Questionnaire for Children and Adolescents (EmQue-CA). Frontiers in Psychology, 8, 870.',
    scope: 'Empatía cognitiva, afectiva e intención prosocial de consolar (9–12 años).',
  },
  {
    id: 'ref-edi',
    category: 'psicologia',
    citation:
      'Igartua, J. J., & Páez, D. (1998). Validez y fiabilidad de una escala de empatía e identificación con los personajes. Psicothema, 10(2), 423–436.',
    scope: 'Escala EDI (α = 0,91): identificación fílmica como mediadora del cambio actitudinal.',
  },
  {
    id: 'ref-gallese',
    category: 'psicologia',
    citation:
      'Gallese, V., & Guerra, M. (2012). Embodying movies: Embodied simulation and film studies. Cinema: Journal of Philosophy and the Moving Image, 3, 183–210.',
    scope: 'Base neurocognitiva de la simulación encarnada ante el encuadre y el movimiento fílmico.',
  },
  {
    id: 'ref-nussbaum',
    category: 'psicologia',
    citation:
      'Nussbaum, M. C. (1997). Cultivating humanity: A classical defense of reform in liberal education. Harvard University Press.',
    scope: 'Imaginación narrativa y empatía cívica como pilares de la ciudadanía democrática.',
  },
  {
    id: 'ref-garcia2025',
    category: 'didactica',
    citation:
      'García Gómez, A., Bruno, F., & Iborra Cuéllar, A. (2025). El cine de Studio Ghibli en Educación Primaria: experiencia piloto de Aprendizaje Basado en el Cine. Pulso. Revista de Educación, Universidad de Alcalá.',
    scope: 'Piloto mixto en CEIP de Madrid (N = 117 escolares, 9 docentes; caída en 5.º curso).',
  },
  {
    id: 'ref-sanchez2020',
    category: 'didactica',
    citation:
      'Sánchez Domínguez, A. (2020). El cine de animación como recurso en la formación inicial del profesorado de Ciencias Sociales: el caso de Pompoko. Universidad de Córdoba / Nodos del Conocimiento.',
    scope: 'Identificación del sesgo ecologista en Magisterio (N = 57) y diseño en dos fases.',
  },
  {
    id: 'ref-huerta2021',
    category: 'didactica',
    citation:
      'Huerta, R., & Monleón Oliva, V. (2021). Animación, migración y cultura visual en la formación inicial docente: Disney frente a Studio Ghibli. Pulso. Revista de Educación.',
    scope: 'Estudio cualitativo en Grado en Maestro sobre cultura visual y alteridad.',
  },
  {
    id: 'ref-monleon2020',
    category: 'didactica',
    citation:
      'Monleón Oliva, V. (2020). Complejidad moral, diversidad y sesgo espiritual en el cine de animación de Studio Ghibli desde la educación artística y cultural. Universidad de València.',
    scope: 'Superación del maniqueísmo comercial y cautela ante el sustrato sintoísta.',
  },
  {
    id: 'ref-aguado2019',
    category: 'didactica',
    citation:
      'Aguado, T., & Martínez, M. (2019). Protagonismo femenino, coeducación y ética del cuidado en la filmografía de Hayao Miyazaki.',
    scope: 'Análisis coeducativo de personajes femeninos activos y sostenibilidad de la vida.',
  },
  {
    id: 'ref-diaz2021',
    category: 'didactica',
    citation:
      'Díaz Herrero, A. M., & Gértrudix Barrio, F. (2021). Aprendizaje Basado en el Cine: revisión sistemática de veinte años de investigación educativa. Contratexto.',
    scope: 'Revisión sistemática del ABC y crítica al uso pasivo del cine como mero pretexto.',
  },
  {
    id: 'ref-alfabetizacion2022',
    category: 'didactica',
    citation:
      'Encuesta nacional sobre alfabetización fílmica y competencia audiovisual en futuros docentes de Educación Primaria en España (2022). Education Sciences.',
    scope: 'Brecha en creación audiovisual (31,7 % plena competencia) y análisis crítico en Magisterio.',
  },
  {
    id: 'ref-endacott',
    category: 'didactica',
    citation:
      'Endacott, J., & Brooks, S. (2013). An updated theoretical and practical model for promoting historical empathy. Social Studies Research and Practice, 8(1), 41–58.',
    scope: 'Modelo en 4 fases y tríada de contextualización, perspectiva y conexión afectiva.',
  },
  {
    id: 'ref-ashby',
    category: 'didactica',
    citation:
      'Ashby, R., & Lee, P. (1987). Children’s concepts of empathy and understanding in history. En C. Portal (Ed.), The History Curriculum for Teachers (pp. 62–88). Falmer Press.',
    scope: 'Niveles de progresión de la empatía histórica contra el presentismo.',
  },
  {
    id: 'ref-foster2001',
    category: 'didactica',
    citation:
      'Foster, S. J. (2001). Historical empathy in theory and practice: Some final thoughts. En O. L. Davis, E. A. Yeager, & S. J. Foster (Eds.), Historical empathy and perspective taking in the social studies (pp. 167–181). Rowman & Littlefield.',
    scope: 'Prevención de la interferencia emocional y rigor en el uso de evidencias históricas.',
  },
  {
    id: 'ref-bfi',
    category: 'didactica',
    citation:
      'British Film Institute (2015). A framework for film education. BFI / Comisión Europea; UNESCO (2021), Media and Information Literacy; y Project Zero (Harvard), Thinking Routines Toolbox.',
    scope: 'Dimensiones Cultural, Crítica y Creativa (3 Cs), alfabetización mediática y rutinas de pensamiento visible.',
  },
];

export const AUDIT_PILLARS = [
  {
    pillar: 'Auditoría científica',
    badge: 'Psicometría y evidencia',
    items: [
      'Contraste explícito de límites muestrales (N = 117 en piloto de centro único, escala ordinal con mediana, sin grupo control).',
      'Validación automática de coherencia entre tramo evolutivo (6–12 años) e instrumentos psicométricos (RTT, IECA, EmQue-CA, TECA y EDI).',
      'Repertorio bibliográfico completo en formato APA 7.ª ed. separando normativa, psicología evolutiva y didáctica específica.',
    ],
  },
  {
    pillar: 'Auditoría didáctica',
    badge: 'Decreto 211/2022 Canarias',
    items: [
      'Cálculo automático de Descriptores Operativos del Perfil de Salida (LOMLOE) a partir de CE5–CE9, EMOCREA y EVCE.',
      'Control en tiempo real de 8 salvaguardas: filtro ICAA, art. 32 TRLPI, sesgo ecologista, Contenidos Canarios, DUA y 4 fases ABC completas.',
      'Alerta empírica automática al diseñar para 5.º de Primaria (descenso motivacional documentado en García Gómez et al., 2025).',
    ],
  },
  {
    pillar: 'Auditoría técnica',
    badge: 'Accesibilidad y rendimiento',
    items: [
      'Ilustraciones unificadas en gouache estilo Studio Ghibli a sangre completa (sin texto incrustado ni bordes) y mesa local de fotogramas ghibli.jp sin transferencia a servidores.',
      'Gestión segura de memoria en cargas locales (liberación automática de ObjectURL) y soporte de teclado (Escape) y atributos ARIA (aria-current, role="dialog").',
      'Persistencia automática en navegador (localStorage), salida estructurada en texto y ficha oficial A4 lista para imprimir o guardar en PDF.',
    ],
  },
];

export const LOMLOE_GLOSSARY: GlossaryTerm[] = [
  {
    id: 'sda',
    term: 'Situación de Aprendizaje',
    acronym: 'SdA',
    category: 'elementos',
    legalRef: 'Decreto 211/2022, art. 2 y Anexo de orientaciones (BOC n.º 231)',
    definition:
      'Situaciones y actividades que implican el despliegue por parte del alumnado de actuaciones asociadas a competencias clave y competencias específicas, partiendo de un reto contextualizado y cercano que culmina en un producto o desempeño transferible a su entorno.',
    ghibliCanariasExample:
      'Una secuencia de 6–8 sesiones que parte de El viaje de Chihiro y fuentes migratorias de Canarias para producir un pódcast o carta comunitaria de acogida.',
    relatedTerms: ['Competencias Específicas', 'Saberes Básicos', 'DUA'],
  },
  {
    id: 'competencias-especificas',
    term: 'Competencias Específicas',
    acronym: 'CE',
    category: 'elementos',
    legalRef: 'Decreto 211/2022, art. 2 y Anexo II (CMNSC: CE1–CE9)',
    definition:
      'Desempeños que el alumnado debe poder desplegar en actividades o en situaciones cuyo abordaje requiere de los saberes básicos de cada área. Actúan como elemento de conexión entre el Perfil de Salida, los saberes básicos y los criterios de evaluación.',
    ghibliCanariasExample:
      'En Ciencias Sociales (CMNSC) destacamos CE5 (patrimonio), CE6 (sostenibilidad), CE7 (tiempo histórico), CE8 (diversidad e igualdad) y CE9 (participación democrática).',
    relatedTerms: ['Criterios de Evaluación', 'Perfil de Salida', 'Saberes Básicos'],
  },
  {
    id: 'saberes-basicos',
    term: 'Saberes Básicos',
    acronym: 'SB',
    category: 'elementos',
    legalRef: 'Decreto 211/2022, art. 2 y Anexo II (Bloque C: Sociedades y territorios)',
    definition:
      'Conocimientos, destrezas y actitudes que constituyen los contenidos propios de un área y cuyo aprendizaje es necesario para la adquisición de las competencias específicas. Se organizan por ciclos en Educación Primaria.',
    ghibliCanariasExample:
      'Retos demográficos, contraste urbano-rural, memoria democrática, igualdad de género y patrimonio cultural dentro del bloque Sociedades y territorios.',
    relatedTerms: ['Competencias Específicas', 'Contenidos Canarios'],
  },
  {
    id: 'criterios-evaluacion',
    term: 'Criterios de Evaluación',
    acronym: 'CEv',
    category: 'evaluacion',
    legalRef: 'Decreto 211/2022, art. 2 y Anexo II (24 criterios en CMNSC)',
    definition:
      'Referentes que indican los niveles de desempeño esperados en el alumnado en las situaciones o actividades a las que se refieren las competencias específicas de cada área en un momento determinado de su proceso de aprendizaje.',
    ghibliCanariasExample:
      'CMNSC 8.1 (2.º ciclo): analizar la diversidad cultural y desmontar estereotipos de género en oficios y vida comunitaria a partir de Nicky, la aprendiz de bruja y el barrio del CEIP.',
    relatedTerms: ['Competencias Específicas', 'Evaluación Formativa'],
  },
  {
    id: 'perfil-salida',
    term: 'Perfil de Salida y Descriptores Operativos',
    acronym: 'PS / DO',
    category: 'elementos',
    legalRef: 'RD 157/2022, Anexo I · Decreto 211/2022, art. 9',
    definition:
      'Herramienta que concreta los principios y fines del sistema educativo en ocho competencias clave, fijando los niveles de desempeño esperados al término de la Educación Primaria (CCL, STEM, CD, CPSAA, CC, CE, CCEC) para orientar las decisiones curriculares.',
    ghibliCanariasExample:
      'Seleccionar CE6 + CE8 + EMOCREA en una SdA activa automáticamente descriptores como CCL5, STEM5, CPSAA1, CPSAA3, CC1–CC4 y CCEC1.',
    relatedTerms: ['Competencias Específicas', 'Situación de Aprendizaje'],
  },
  {
    id: 'emocrea',
    term: 'EMOCREA (Educación Emocional y para la Creatividad)',
    acronym: 'EMOCREA',
    category: 'canarias',
    legalRef: 'Decreto 211/2022, art. 10 y Anexo II (Canarias · 1.º a 6.º)',
    definition:
      'Área específica del currículo de Canarias que se imparte en todos los cursos de Educación Primaria para desarrollar la conciencia emocional, la regulación afectiva, la empatía y el pensamiento creativo.',
    ghibliCanariasExample:
      'Aprovechar las pausas contemplativas (ma) de Totoro o Chihiro para identificar emociones sin diálogo explícito y prevenir la sobrecarga empática.',
    relatedTerms: ['DUA', 'EVCE', 'Situación de Aprendizaje'],
  },
  {
    id: 'contenidos-canarios',
    term: 'Contenidos Canarios y Agenda Canaria 2030',
    acronym: 'CCAN',
    category: 'canarias',
    legalRef: 'Decreto 211/2022, art. 5, 11 y Anexo II (BOC n.º 231)',
    definition:
      'Principio y referente curricular obligatorio en Canarias que integra el conocimiento, respeto y valoración del patrimonio natural, histórico, geográfico, etnográfico, artístico y lingüístico del archipiélago, junto con los objetivos de sostenibilidad insular.',
    ghibliCanariasExample:
      'Triangular Pompoko con la transformación de barrancos, bancales y suelo urbano en Canarias, evitando un análisis puramente abstracto o exótico.',
    relatedTerms: ['Saberes Básicos', 'Situación de Aprendizaje'],
  },
  {
    id: 'evce',
    term: 'Educación en Valores Cívicos y Éticos',
    acronym: 'EVCE',
    category: 'canarias',
    legalRef: 'Decreto 211/2022, art. 10 y Anexo II (obligatoria en 3.er ciclo)',
    definition:
      'Área obligatoria en el tercer ciclo de Primaria (5.º y 6.º) dedicada al autoconocimiento, la autonomía moral, los derechos humanos y de la infancia, la ética ecosocial y la participación democrática.',
    ghibliCanariasExample:
      'Conectar El castillo ambulante con cultura de paz (EVCE CE2) o El viaje de Chihiro con derechos laborales e infancia (EVCE CE3) en 5.º–6.º.',
    relatedTerms: ['EMOCREA', 'Competencias Específicas'],
  },
  {
    id: 'dua',
    term: 'Diseño Universal para el Aprendizaje',
    acronym: 'DUA',
    category: 'evaluacion',
    legalRef: 'Decreto 211/2022, art. 16 y Orientaciones metodológicas',
    definition:
      'Marco pedagógico de atención a la diversidad que elimina barreras desde el diseño inicial ofreciendo múltiples formas de implicación, representación de la información y expresión del aprendizaje para todo el alumnado.',
    ghibliCanariasExample:
      'Activar subtítulos, mapas visuales de personajes japoneses, anticipación de escenas intensas (TEA) y alternativas orales o ilustradas a la redacción.',
    relatedTerms: ['Situación de Aprendizaje', 'EMOCREA'],
  },
  {
    id: 'evaluacion-formativa',
    term: 'Evaluación Formativa, Criteral y Competencial',
    acronym: 'EvF',
    category: 'evaluacion',
    legalRef: 'Decreto 211/2022, art. 13–15 (continua, global y criterial)',
    definition:
      'Proceso continuo y cualitativo centrado en los criterios de evaluación y orientado a mejorar el aprendizaje durante el desarrollo de la SdA mediante instrumentos variados (rúbricas, diarios, listas de cotejo, autoevaluación y coevaluación).',
    ghibliCanariasExample:
      'Combinar la rúbrica de 4 niveles de empatía histórica con tickets emocionales en 1.er ciclo o escalas validadas (TECA / EmQue-CA) en 3.er ciclo.',
    relatedTerms: ['Criterios de Evaluación', 'DUA'],
  },
];

export const CANARY_PRIMARY_SOURCES: CanaryPrimarySource[] = [
  {
    id: 'mdc-ulpgc',
    name: 'Memoria Digital de Canarias (mdC)',
    institution: 'Universidad de Las Palmas de Gran Canaria (ULPGC)',
    url: 'https://mdc.ulpgc.es/',
    topic: 'historia',
    recommendedFilms: ['chihiro', 'porco', 'castillo', 'luciernagas'],
    didacticUse:
      'Prensa histórica, libros facsímiles y testimonios sobre emigración canaria, memoria democrática y papel social de las mujeres.',
    insertSnippet:
      'Memoria Digital de Canarias (mdC · ULPGC): prensa y documentos históricos sobre emigración canaria y memoria social (mdc.ulpgc.es).',
  },
  {
    id: 'grafcan-ide',
    name: 'Visor IDECanarias · Ortofotos históricas (1951–actualidad)',
    institution: 'GRAFCAN · Gobierno de Canarias',
    url: 'https://visor.grafcan.es/',
    topic: 'territorio',
    recommendedFilms: ['pompoko', 'nicky', 'arrietty', 'totoro'],
    didacticUse:
      'Comparador de vuelos aéreos históricos y callejero para analizar transformación de barrancos, agricultura tradicional y expansión urbana/turística.',
    insertSnippet:
      'Visor IDECanarias / GRAFCAN: comparación de ortofotos históricas (vuelos años 50 vs. actualidad) del municipio del CEIP (visor.grafcan.es).',
  },
  {
    id: 'fedac-fotos',
    name: 'Archivo de Fotografía Histórica de Canarias (FEDAC)',
    institution: 'Cabildo de Gran Canaria · FEDAC',
    url: 'https://www.fotosantiguascanarias.info/',
    topic: 'etnografia',
    recommendedFilms: ['totoro', 'nicky', 'porco', 'chihiro'],
    didacticUse:
      'Fotografía etnográfica de medianías, barrios tradicionales, oficios locales y mujeres sosteniendo economías familiares en Canarias.',
    insertSnippet:
      'Archivo Fotográfico Histórico FEDAC: fotografías etnográficas de medianías, oficios tradicionales y vida cotidiana en Canarias (fotosantiguascanarias.info).',
  },
  {
    id: 'istac',
    name: 'ISTAC · Estadística demográfica y territorial de Canarias',
    institution: 'Instituto Canario de Estadística · Gobierno de Canarias',
    url: 'https://www.gobiernodecanarias.org/istac/',
    topic: 'historia',
    recommendedFilms: ['chihiro', 'castillo', 'arrietty', 'pompoko'],
    didacticUse:
      'Datos municipales sobre población, saldos migratorios y envejecimiento adaptables a gráficas y tablas sencillas en 2.º y 3.er ciclo.',
    insertSnippet:
      'ISTAC (Instituto Canario de Estadística): tablas sencillas de población, envejecimiento y movimientos migratorios en Canarias (gobiernodecanarias.org/istac).',
  },
  {
    id: 'biodiversidad-canarias',
    name: 'Portal de Biodiversidad y Espacios Naturales de Canarias',
    institution: 'Consejería de Transición Ecológica · Gobierno de Canarias',
    url: 'https://www.gobiernodecanarias.org/medioambiente/materias/biodiversidad/',
    topic: 'ecosocial',
    recommendedFilms: ['totoro', 'ponyo', 'pompoko', 'mononoke'],
    didacticUse:
      'Fichas y mapas de monteverde/laurisilva, charcos intermareales, especies endémicas y costas volcánicas para vincular ecofilia y territorio.',
    insertSnippet:
      'Portal de Biodiversidad de Canarias: fichas de monteverde/laurisilva, charcos intermareales y espacios naturales protegidos insulares.',
  },
  {
    id: 'agenda-canaria-2030',
    name: 'Agenda Canaria 2030 y Repositorio EcoEscuela',
    institution: 'Gobierno de Canarias · Consejería de Educación',
    url: 'https://www.gobiernodecanarias.org/agendacanaria2030/',
    topic: 'ecosocial',
    recommendedFilms: ['ponyo', 'arrietty', 'chihiro', 'pompoko', 'castillo', 'porco'],
    didacticUse:
      'Metas insulares de sostenibilidad, agua, convivencia e igualdad junto con Recursos Educativos Abiertos de Contenidos Canarios.',
    insertSnippet:
      'Agenda Canaria 2030 y Repositorio EcoEscuela: retos ecosociales insulares, convivencia e igualdad vinculados al Decreto 211/2022.',
  },
];

export function getFilmById(id: string): GhibliFilm {
  return GHIBLI_FILMS.find((f) => f.id === id) ?? GHIBLI_FILMS[0];
}

export function buildDefaultSessionPlan(filmTitle: string, cycle: CycleId): SessionPlanItem[] {
  const uid = `${Date.now().toString(36)}`;
  const ageEvidence =
    cycle === 'c1'
      ? 'Tarjetas emocionales ilustradas y puesta en común oral (EMOCREA).'
      : cycle === 'c2'
        ? 'Ficha de lectura fílmica y tabla comparativa con el barrio.'
        : 'Diario de visionado crítico y análisis documental sin presentismo.';

  const closingTool =
    cycle === 'c1'
      ? 'Mural o guía ilustrada y ticket visual de 7 emojis.'
      : cycle === 'c2'
        ? 'Producto cooperativo expuesto y diana de coevaluación.'
        : 'Producto transferible (pódcast/storyboard), rúbrica 1–4 y postest TECA/EDI.';

  return [
    {
      id: `${uid}-s1`,
      sessionNumber: 1,
      phase: 'Fase 1 · Antes',
      duration: '50 min',
      grouping: 'Gran grupo',
      activity: `Presentación de la pregunta-reto, contextualización cultural sin estereotipos y activación de conocimientos previos sobre ${filmTitle} y Canarias.`,
      evidence: 'Lluvia de ideas inicial y registro diagnóstico de conocimientos previos.',
    },
    {
      id: `${uid}-s2`,
      sessionNumber: 2,
      phase: 'Fase 2 · Durante',
      duration: '50 min',
      grouping: 'Gran grupo · Parejas',
      activity: `Visionado activo del primer bloque de secuencias de ${filmTitle} con pausa contemplativa (ma) para lectura de gestos, encuadres y emociones.`,
      evidence: ageEvidence,
    },
    {
      id: `${uid}-s3`,
      sessionNumber: 3,
      phase: 'Fase 2 · Durante',
      duration: '50 min',
      grouping: 'Gran grupo',
      activity: `Visionado del segundo bloque de secuencias y puesta en común guiada sobre los dilemas sociales y ambientales planteados.`,
      evidence: 'Registro de observaciones de lenguaje audiovisual (BFI Crítica).',
    },
    {
      id: `${uid}-s4`,
      sessionNumber: 4,
      phase: 'Fase 3 · Profundización',
      duration: '50 min',
      grouping: 'Equipos cooperativos (4)',
      activity: 'Triangulación del conflicto fílmico con fuentes reales de Canarias (archivos digitales, cartografía o testimonios locales).',
      evidence: 'Ficha de contraste entre la ficción y fuentes primarias canarias.',
    },
    {
      id: `${uid}-s5`,
      sessionNumber: 5,
      phase: 'Fase 3 · Profundización',
      duration: '50 min',
      grouping: 'Equipos cooperativos (4)',
      activity: 'Desarrollo de la rutina de pensamiento visible (Project Zero) adoptando múltiples perspectivas y debatiendo dilemas éticos.',
      evidence: 'Hoja de rutina Project Zero valorada con rúbrica de empatía (niveles 1–4).',
    },
    {
      id: `${uid}-s6`,
      sessionNumber: 6,
      phase: 'Fase 4 · Cierre',
      duration: '50 min',
      grouping: 'Equipos · Gran grupo',
      activity: 'Elaboración y socialización del producto final transferible al centro o comunidad y cierre metacognitivo.',
      evidence: closingTool,
    },
  ];
}

export const UNIVERSITY_SDA_RUBRIC: UniversityRubricCriterion[] = [
  {
    id: 'curriculo',
    label: '1. Alineación curricular (Decreto 211/2022 y Perfil de Salida)',
    maxPoints: 2,
    levels: [
      'Cita genérica de LOMLOE sin concretar ciclo, criterios de evaluación CMNSC ni Contenidos Canarios.',
      'Vincula competencias y criterios del ciclo, pero con conexión superficial con EMOCREA/EVCE o Descriptores Operativos.',
      'Articulación rigurosa entre competencias CMNSC, criterios del ciclo, EMOCREA/EVCE, Contenidos Canarios y Perfil de Salida.',
    ],
  },
  {
    id: 'rigor-social',
    label: '2. Superación del sesgo ecologista y rigor histórico',
    maxPoints: 2,
    levels: [
      'Reduce el filme a un mensaje ambiental genérico o moralizante sin abordar perspectiva histórica ni diversidad social.',
      'Incorpora una dimensión social o histórica, pero con riesgo de presentismo o estereotipos culturales (orientalismo).',
      'Equilibra dimensión socioambiental con CE7/CE8/CE9, mediación cultural rigurosa y comprensión contextualizada sin presentismo.',
    ],
  },
  {
    id: 'triangulacion',
    label: '3. Fuentes primarias de Canarias y secuencia ABC',
    maxPoints: 2,
    levels: [
      'Uso pasivo de la película como entretenimiento o pretexto; ausencia de fuentes reales del entorno insular.',
      'Menciona fuentes locales o fases ABC de forma declarativa, pero con secuencia incompleta o desconectada de las sesiones.',
      'Triangula el filme con fuentes reales canarias (archivos, mapas, historia oral) en 4 fases ABC y sesiones bien secuenciadas.',
    ],
  },
  {
    id: 'mediacion-dua',
    label: '4. Mediación emocional (EMOCREA), accesibilidad DUA y filtro ICAA',
    maxPoints: 2,
    levels: [
      'Omitido el filtro de edad/ICAA, sin pausas contemplativas ni medidas reales de atención a la diversidad.',
      'Incluye medidas DUA genéricas o filtro de edad adecuado, pero sin protocolos específicos (TEA, sobrecarga empática o lectura).',
      'Respeta filtro ICAA, integra pausas ma (EMOCREA) y concreta apoyos DUA multimodales ajustados al grupo-clase.',
    ],
  },
  {
    id: 'evaluacion-legal',
    label: '5. Evaluación criterial/evolutiva, transferencia y legalidad TRLPI',
    maxPoints: 2,
    levels: [
      'Evaluación memorística o desajustada a la edad; modalidad de proyección ilegal o sin producto transferible.',
      'Propone producto final y rúbrica, pero con instrumentos psicométricos desajustados al ciclo o dudas de licencia TRLPI.',
      'Evaluación continua, criterial y evolutivamente válida, producto transferible a la comunidad y plena cobertura TRLPI (art. 32 / Aulafilm).',
    ],
  },
];

export const DEFAULT_PEER_REVIEW: UniversityPeerReview = {
  evaluatorName: '',
  scores: {
    curriculo: 2,
    'rigor-social': 2,
    triangulacion: 2,
    'mediacion-dua': 2,
    'evaluacion-legal': 2,
  },
  feedback: '',
  includeInPrint: false,
};

export function computePeerReviewScore(review?: UniversityPeerReview): number {
  if (!review) return 0;
  return UNIVERSITY_SDA_RUBRIC.reduce((sum, crit) => {
    const val = review.scores[crit.id];
    return sum + (typeof val === 'number' ? Math.max(0, Math.min(2, val)) : 0);
  }, 0);
}

export const SEMINAR_CASE_STUDIES: SeminarCaseStudy[] = [
  {
    id: 'case-trlpi-dvd',
    title: 'Proyección íntegra de DVD doméstico en 4.º sin licencia',
    context:
      'En un CEIP de Tenerife preparas una SdA de 4.º de Primaria con Nicky, la aprendiz de bruja. Una compañera te ofrece su DVD original comprado en tienda y sugiere proyectar la película entera el viernes por la tarde en el salón de actos con los dos grupos de 4.º.',
    dilemma:
      'El centro no dispone actualmente de licencia EGEDA–MPLC ni suscripción activa a Aulafilm para este título. ¿Cómo actúas para mantener el rigor didáctico y la seguridad jurídica?',
    legalRef: 'Art. 32 TRLPI · EGEDA–MPLC · Aprendizaje Basado en el Cine',
    options: [
      {
        id: 'c1-a',
        label:
          'Aceptar el DVD porque es original, el colegio es público sin ánimo de lucro y la actividad es estrictamente educativa.',
        verdict: 'incorrect',
        feedback:
          'Infracción inconsciente (CEDRO/EGEDA): un DVD doméstico solo autoriza el ámbito privado familiar. Proyectar una obra audiovisual íntegra en aula o salón de actos excede el límite de ilustración de la enseñanza (art. 32 TRLPI), incluso en centros públicos gratuitos.',
      },
      {
        id: 'c1-b',
        label:
          'Rediseñar la Fase 2 trabajando 4 o 5 fragmentos clave dentro del aula cerrada citando autoría y fuente (art. 32 TRLPI), o tramitar licencia EGEDA–MPLC / plataforma escolar antes de proyectar el filme completo.',
        verdict: 'correct',
        feedback:
          'Actuación plenamente conforme a derecho y pedagógicamente superior: el art. 32 TRLPI ampara el análisis de pequeños fragmentos en aula cerrada con finalidad docente y cita de fuente, evitando además el visionado pasivo de salón de actos.',
      },
      {
        id: 'c1-c',
        label:
          'Proyectar la película entera en clase usando tu cuenta personal de Netflix, pero pidiendo al alumnado que no suba fotos a redes.',
        verdict: 'incorrect',
        feedback:
          'Las cuentas personales de streaming prohíben contractualmente la comunicación pública escolar y tampoco quedan cubiertas por el art. 32 TRLPI cuando se reproduce la obra completa.',
      },
    ],
  },
  {
    id: 'case-ecologist-bias',
    title: 'SdA con Pompoko reducida al reciclaje (sesgo ecologista)',
    context:
      'En el seminario universitario de 3.er ciclo, tu equipo ha diseñado una SdA sobre Pompoko (Isao Takahata) centrada únicamente en la CE6 (sostenibilidad) con un producto final consistente en diseñar carteles de reciclaje de plásticos para el patio.',
    dilemma:
      'Al revisar la propuesta antes de entregarla, adviertes que la literatura española (Sánchez Domínguez, 2020) alerta del sesgo ecologista al trabajar Studio Ghibli en Ciencias Sociales. ¿Cómo reorientas la SdA?',
    legalRef: 'Decreto 211/2022 (CMNSC CE5–CE9) · Sánchez Domínguez (2020)',
    options: [
      {
        id: 'c2-a',
        label:
          'Mantener solo la CE6 y añadir más fichas sobre reciclaje de residuos, ya que Pompoko es principalmente una película ecologista.',
        verdict: 'incorrect',
        feedback:
          'Reproduce exactamente el sesgo ecologista documentado en Primaria: reduce una obra compleja sobre transformación urbana, desplazamiento y decisiones colectivas a una campaña genérica de reciclaje desconectada de las Ciencias Sociales.',
      },
      {
        id: 'c2-b',
        label:
          'Integrar CE7 y CE9 triangulando fragmentos de Pompoko con ortofotos históricas de Canarias (GRAFCAN / IDECanarias) para analizar la evolución de barrancos, agricultura y expansión urbana, culminando en un pleno escolar de propuestas territoriales.',
        verdict: 'correct',
        feedback:
          'Equilibra la dimensión ecosocial (CE6) con el tiempo histórico y cambio territorial (CE7) y la participación democrática (CE9), anclando el análisis en fuentes primarias reales de Canarias (Contenidos Canarios y Agenda Canaria 2030).',
      },
      {
        id: 'c2-c',
        label:
          'Cambiar Pompoko por Ponyo y repetir exactamente la misma actividad de carteles de reciclaje sobre el mar.',
        verdict: 'partial',
        feedback:
          'Cambiar el título sin incorporar CE7, CE8 o CE9 ni fuentes reales del territorio insular mantiene el mismo enfoque reduccionista y no supera el sesgo ecologista.',
      },
    ],
  },
  {
    id: 'case-family-objection',
    title: 'Objeción familiar ante escenas bélicas en El castillo ambulante (6.º)',
    context:
      'Vas a iniciar en 6.º de Primaria (Gran Canaria) una SdA de CMNSC + EVCE + EMOCREA con fragmentos de El castillo ambulante (ICAA Apta todos los públicos). Dos días antes, una familia escribe preocupada porque su hija es muy sensible a imágenes de bombardeos y teme que la actividad le genere ansiedad.',
    dilemma:
      'La película es legalmente apta para la edad y muy valiosa para trabajar cultura de paz (EVCE CE2), pero debes garantizar el bienestar emocional y el DUA. ¿Qué respuesta profesional ofreces?',
    legalRef: 'Decreto 211/2022 (DUA · EMOCREA · EVCE) · Hoffman (2000)',
    options: [
      {
        id: 'c3-a',
        label:
          'Responder que la calificación ICAA es «Apta para todos los públicos» y que la alumna debe ver exactamente las mismas secuencias que el resto para no ser discriminada.',
        verdict: 'incorrect',
        feedback:
          'Ignora los principios del Diseño Universal para el Aprendizaje (art. 16 Decreto 211/2022) y el riesgo de sobrecarga empática (Hoffman, 2000). La equidad DUA no consiste en exigir exposición idéntica ante un malestar emocional prevenible.',
      },
      {
        id: 'c3-b',
        label:
          'Compartir con la familia los fragmentos concretos y objetivos didácticos, anticipar visualmente las escenas intensas (DUA), activar pausas de regulación emocional (EMOCREA) y ofrecer una alternativa equivalente basada en fotogramas fijos y textos históricos de paz si la alumna lo prefiere.',
        verdict: 'correct',
        feedback:
          'Integra comunicación transparente con las familias, anticipación DUA, regulación emocional EMOCREA y equivalencia curricular sin excluir a la alumna del reto de cultura de paz ni del diálogo de aula.',
      },
      {
        id: 'c3-c',
        label:
          'Dejar a la alumna en la biblioteca haciendo fichas de lengua mientras el resto del grupo trabaja la película y el debate.',
        verdict: 'partial',
        feedback:
          'Evita el malestar inmediato, pero segrega a la alumna y la priva del aprendizaje competencial de CMNSC y EVCE cuando existen vías DUA inclusivas dentro del propio grupo.',
      },
    ],
  },
  {
    id: 'case-grade5-fireflies',
    title: 'Desgaste en 5.º de Primaria y propuesta de La tumba de las luciérnagas',
    context:
      'En 5.º de Primaria observas desmotivación hacia actividades audiovisuales previas —patrón similar al descenso detectado en 5.º en el estudio piloto de Madrid (García Gómez et al., 2025)—. Un docente propone «subir el nivel emocional» proyectando La tumba de las luciérnagas para impactar al grupo.',
    dilemma:
      'Necesitas recuperar la implicación cognitiva del grupo de 5.º (10–11 años) sin vulnerar el filtro ICAA ni provocar trauma vicario. ¿Cuál es la decisión didáctica adecuada?',
    legalRef: 'Filtro ICAA (+12) · García Gómez et al. (2025) · Endacott & Brooks (2013)',
    options: [
      {
        id: 'c4-a',
        label:
          'Aceptar La tumba de las luciérnagas porque su realismo histórico sobre la II Guerra Mundial garantizará silencio y alta empatía en el aula.',
        verdict: 'incorrect',
        feedback:
          'Riesgo grave de trauma vicario e incumplimiento del filtro ICAA (+12): La tumba de las luciérnagas está expresamente desaconsejada en Educación Primaria por la crudeza del hambre y la muerte infantil. El impacto traumático bloquea la empatía histórica contextualizada (Foster, 2001).',
      },
      {
        id: 'c4-b',
        label:
          'Descartar La tumba de las luciérnagas en Primaria; recuperar la motivación en 5.º con un reto cognitivo alto usando El viaje de Chihiro o El castillo ambulante, debate estructurado (Pensar en la Otra Cara) y creación de pódcast o storyboard alternativo.',
        verdict: 'correct',
        feedback:
          'Respeta la protección emocional e ICAA mientras ataca la causa real del descenso en 5.º: el alumnado preadolescente rechaza fichas infantilizadas, no el cine; elevar el reto documental, el debate en tercera persona (Selman Nivel 3) y la creación BFI reactiva su implicación.',
      },
      {
        id: 'c4-c',
        label:
          'Proyectar únicamente los primeros 30 minutos de La tumba de las luciérnagas y cortar antes del desenlace para evitar llantos.',
        verdict: 'incorrect',
        feedback:
          'Incluso el inicio de La tumba de las luciérnagas incluye el bombardeo incendiario de Kobe y escenas de extrema dureza inadecuadas para 10–11 años. Existen alternativas Ghibli aptas y rigurosas para Primaria.',
      },
    ],
  },
];


