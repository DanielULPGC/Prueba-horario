import {readXls} from './xlsLegacy';
import {sessionInvolves,teacherLabel,teamOf} from '../engine/teachingTeam';
import {sessionTeachingRange} from '../engine/academicCalendar';
import { resolveUlpgcSubjectCode } from '../data/ulpgcSubjectCodes';
import {assessPublication} from '../engine/publicationPolicy';
import {sanitizeSpreadsheetText,escapeCsvField,escapeHtml,escapeIcsText,foldIcsLine} from './exportSafety';
import {validateScheduleIndependently} from '../engine/independentValidator';
import { validateState } from '../engine/stateValidation';
import readXlsxFile from 'read-excel-file/browser';
import writeXlsxFile, { Row } from 'write-excel-file/browser';
import {buildExamDocument,type ExamDocFilter} from '../engine/examDocument';
import {
  AppState,
  ExamEntry,
  DAY_LABELS,
  DayId,
  Professor,
  ROOM_TYPE_LABELS,
  Room,
  RoomType,
  ScheduledSession,
  SemesterId,
  SessionKind,
  SUBJECT_COLORS,
  Subject,
  SubjectColorKey,
  SubjectDateChange,
} from '../types/schedule';
import {
  computeScheduleMetrics,
  deduplicateSharedSessions,
  detectConflicts,
  getProfessorSemesterHoursMap,
  getRoomSemesterHoursMap,
} from '../engine/conflictDetector';
import { buildCalendar, parseSpanishDateRange } from '../engine/teachingDates';
import { semesterContext, sessionOccurrence } from '../engine/occurrences';
import { changeAppliesTo, dateText } from '../engine/subjectDateChanges';
import { EXAM_CALL_LABEL } from '../engine/examCalendar';
import { examInvolvesProfessor, examSemester, examSubjects } from '../engine/examPlan';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

function normalizeStr(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parseSlotId(raw:unknown,slots:AppState['config']['timeSlots']):string {
  const s=String(raw??'').trim();
  if(slots.some(t=>t.id===s))return s;
  const labels=slots.filter(t=>normalizeStr(t.label)===normalizeStr(s));
  if(labels.length===1)return labels[0].id;
  const m=/^(\d{1,2})(?::(\d{2}))?\s*(?:-|–|—|a|hasta|to)\s*(\d{1,2})(?::(\d{2}))?$/i.exec(s);
  if(!m)return '';
  const h1=Number(m[1]),m1=Number(m[2]??0),h2=Number(m[3]),m2=Number(m[4]??0);
  if(m1>=60||m2>=60||h1>=24||h2>24||(h2===24&&m2!==0))return '';
  const matches=slots.filter(t=>Math.round(t.startHour*60)===h1*60+m1&&Math.round(t.endHour*60)===h2*60+m2);
  return matches.length===1?matches[0].id:'';
}

const AUTO_COLORS: SubjectColorKey[] = [
  'ice',
  'mint',
  'cream',
  'peach',
  'lavender',
  'sky',
  'olive',
  'rose',
  'amber',
  'apricot',
];

// Neutralize potential spreadsheet formula execution in exported text cells
const sanitizeCellText = sanitizeSpreadsheetText;

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function makeHeaderRow(labels: string[]): Row {
  return labels.map((label) => ({
    value: label,
    fontWeight: 'bold' as const,
    color: '#FFFFFF',
    backgroundColor: '#005A8C',
  }));
}

function strCell(val: unknown) {
  return { type: String, value: sanitizeCellText(val) };
}

function numCell(val: number) {
  return { type: Number, value: Number.isFinite(val) ? val : 0 };
}

export function buildFullExcelWorkbook(state: AppState) {
  const publication=assessPublication(state,['S1','S2']);
  if(!publication.canExportDraft)throw new Error(publication.reason);
  const degMap = new Map(state.degrees.map((d) => [d.id, d]));
  const crsMap = new Map(state.courses.map((c) => [c.id, c]));
  const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const subMap = new Map(state.subjects.map((s) => [s.id, s]));

  // Sheet 1: Horarios. Tabular view, not a lossless backup.
  const horariosData: Row[] = [
    makeHeaderRow([
      'Titulacion',
      'Curso',
      'Semestre',
      'Dia',
      'Franja',
      'Codigo_Asignatura',
      'Asignatura',
      'Aula',
      'Edificio',
      'Docente',
      'Modalidad',
      'Fijado',
      'Tramo_ID',
      'Clave_Compartida',
      'Aula_Paralela',
      'Sesion_ID','Oferta_ID','Grupo_ID','Aula_ID','Docente_ID','Semana_Inicial','Semana_Final','Inicio_min','Fin_min','Estado_Documental',
    ]),
    ...state.sessions.map((ses) => {
      const deg = degMap.get(ses.degreeId);
      const crs = crsMap.get(ses.courseId);
      const sub = subMap.get(ses.subjectId);
      const rm = roomMap.get(ses.roomId);
      const pr = profMap.get(ses.professorId);
      const pRm = ses.parallelRoomId ? roomMap.get(ses.parallelRoomId) : undefined;
      return [
        strCell(deg?.shortName ?? ses.degreeId),
        strCell(crs?.fullTitle ?? ses.courseId),
        strCell(ses.semesterId),
        strCell(DAY_LABELS[ses.day]),
        strCell(ses.slotId),
        strCell(sub?.code ?? ''),
        strCell(sub?.name ?? ses.subjectId),
        strCell(rm?.name ?? ses.roomId),
        strCell(rm?.building ?? ''),
        strCell(pr?.name ?? ''),
        strCell(
          ses.kind === 'gran_grupo'
            ? 'Gran grupo'
            : ses.kind === 'desdoblado'
            ? 'Grupo desdoblado'
            : 'Normal'
        ),
        strCell(ses.locked ? 'SI' : 'NO'),
        strCell(ses.periodId ?? ''),
        strCell(ses.sharedOfferKey ?? ''),
        strCell(pRm?.name ?? ses.parallelRoomId ?? ''),
        strCell(ses.id),strCell(ses.subjectId),strCell(ses.courseId),strCell(ses.roomId),strCell(ses.professorId),
        ...(sessionTeachingRange(state,ses)?.map(numCell)??[strCell(''),strCell('')]),numCell(Math.round(state.config.timeSlots.find(t=>t.id===ses.slotId)!.startHour*60)),numCell(Math.round(state.config.timeSlots.find(t=>t.id===ses.slotId)!.endHour*60)),strCell(publication.label),
      ];
    }),
  ];

  // Sheet 2: Asignaturas
  const subjectsData: Row[] = [
    makeHeaderRow([
      'ID',
      'Titulacion',
      'Curso',
      'Semestre',
      'Codigo_Asignatura',
      'Asignatura',
      'Color',
      'Bloques_Semana',
      'Tipo_Aula',
      'Docente',
      'Optativa',
      'Mencion',
      'Desdoble',
      'Gran_Grupo',
      'Desdoblado',
      'Clave_Compartida',
      'Aula_Preferente',
      'Aula_Desdoble',
      'Equipo_Docente',
    ]),
    ...state.subjects.map((sub) => {
      const deg = degMap.get(sub.degreeId);
      const crs = crsMap.get(sub.courseId);
      const pr = profMap.get(sub.professorId);
      const prefRm = sub.preferredRoomId ? roomMap.get(sub.preferredRoomId) : undefined;
      const desdRm = sub.desdobladoRoomId ? roomMap.get(sub.desdobladoRoomId) : undefined;
      return [
        strCell(sub.id),
        strCell(deg?.shortName ?? sub.degreeId),
        strCell(crs?.fullTitle ?? sub.courseId),
        strCell(sub.semesterId),
        strCell(sub.code ?? ''),
        strCell(sub.name),
        strCell(sub.color),
        numCell(sub.sessionsPerWeek),
        strCell(ROOM_TYPE_LABELS[sub.requiredRoomType]),
        strCell(pr?.name ?? ''),
        strCell(sub.isElective ? 'SI' : 'NO'),
        strCell(sub.isMention ? 'SI' : 'NO'),
        strCell(sub.hasDesdoble ? 'SI' : 'NO'),
        numCell(sub.granGrupoSessions ?? 0),
        numCell(sub.desdobladoSessions ?? 0),
        strCell(sub.sharedOfferKey ?? ''),
        strCell(prefRm?.name ?? ''),
        strCell(desdRm?.name ?? ''),
        strCell((sub.teamIds??[]).map((id)=>profMap.get(id)?.name??id).join(' / ')),
      ];
    }),
  ];

  // Sheet 3: Aulas
  const roomsData: Row[] = [
    makeHeaderRow(['ID', 'Nombre', 'Edificio', 'Tipo', 'Capacidad']),
    ...state.rooms.map((r) => [
      strCell(r.id),
      strCell(r.name),
      strCell(r.building),
      strCell(ROOM_TYPE_LABELS[r.type]),
      r.capacity ? numCell(r.capacity) : strCell(''),
    ]),
  ];

  // Sheet 4: Docentes
  const profsData: Row[] = [
    makeHeaderRow(['ID', 'Nombre', 'Departamento', 'Horas_Max']),
    ...state.professors.map((p) => [
      strCell(p.id),
      strCell(p.name),
      strCell(p.department),
      numCell(p.maxWeeklyHours),
    ]),
  ];

  return [
    {
      sheet: 'Horarios',
      data: horariosData,
      columns: [
        { width: 20 },
        { width: 32 },
        { width: 10 },
        { width: 12 },
        { width: 10 },
        { width: 16 },
        { width: 44 },
        { width: 18 },
        { width: 28 },
        { width: 26 },
        { width: 18 },
        { width: 9 },
        { width: 18 },
        { width: 28 },
        { width: 18 },
        ...Array.from({length:10},()=>({width:23})),
      ],
    },
    {
      sheet: 'Estado_documental',data:[makeHeaderRow(['Indicador','Valor']),[strCell('Estado'),strCell(publication.label)],[strCell('Controles'),strCell(publication.status)],[strCell('Detalle'),strCell(publication.reason)],[strCell('Alcance'),strCell('Vista tabular; JSON para respaldo completo')],...publication.details.map(d=>[strCell(d.semester),strCell(JSON.stringify(d))])],columns:[{width:24},{width:100}],
    },
    {
      sheet: 'Asignaturas',
      data: subjectsData,
      columns: [
        { width: 18 },
        { width: 20 },
        { width: 32 },
        { width: 10 },
        { width: 16 },
        { width: 44 },
        { width: 12 },
        { width: 14 },
        { width: 18 },
        { width: 26 },
        { width: 10 },
        { width: 10 },
        { width: 10 },
        { width: 11 },
        { width: 11 },
        { width: 28 },
        { width: 20 },
        { width: 20 },
      ],
    },
    {
      sheet: 'Aulas',
      data: roomsData,
      columns: [{ width: 16 }, { width: 20 }, { width: 32 }, { width: 18 }, { width: 12 }],
    },
    {
      sheet: 'Docentes',
      data: profsData,
      columns: [{ width: 16 }, { width: 28 }, { width: 36 }, { width: 12 }],
    },
  ];
}
export async function exportFullExcel(state:AppState):Promise<void>{
  const safeYear=state.config.academicYear.replace(/[^0-9a-zA-Z-_]/g,'_');
  const blob=await writeXlsxFile(buildFullExcelWorkbook(state)).toBlob();
  triggerDownload(blob,`borrador_horarios_facultad_${safeYear}.xlsx`);
}

export function buildScheduleCsvContent(state: AppState, semesterFilter?: SemesterId): string {
  const publication=assessPublication(state,semesterFilter?[semesterFilter]:['S1','S2']);
  if(!publication.canExportDraft)throw new Error(publication.reason);
  const degMap = new Map(state.degrees.map((d) => [d.id, d]));
  const crsMap = new Map(state.courses.map((c) => [c.id, c]));
  const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const subMap = new Map(state.subjects.map((s) => [s.id, s]));

  const rows = state.sessions
    .filter((s) => !semesterFilter || s.semesterId === semesterFilter)
    .map((ses) => [
      degMap.get(ses.degreeId)?.shortName ?? ses.degreeId,
      crsMap.get(ses.courseId)?.fullTitle ?? ses.courseId,
      ses.semesterId,
      DAY_LABELS[ses.day],
      ses.slotId,
      subMap.get(ses.subjectId)?.code ?? '',
      subMap.get(ses.subjectId)?.name ?? ses.subjectId,
      roomMap.get(ses.roomId)?.name ?? ses.roomId,
      roomMap.get(ses.roomId)?.building ?? '',
      profMap.get(ses.professorId)?.name ?? '',
      ses.kind === 'gran_grupo'
        ? 'Gran grupo'
        : ses.kind === 'desdoblado'
        ? 'Grupo desdoblado'
        : 'Normal',
      ses.locked?'SI':'NO',ses.periodId??'',ses.sharedOfferKey??'',roomMap.get(ses.parallelRoomId??'')?.name??ses.parallelRoomId??'',
      ses.id,ses.subjectId,ses.courseId,ses.roomId,ses.professorId,...(sessionTeachingRange(state,ses)??['','']),
      Math.round(state.config.timeSlots.find(t=>t.id===ses.slotId)!.startHour*60),Math.round(state.config.timeSlots.find(t=>t.id===ses.slotId)!.endHour*60),publication.label,publication.status,
    ]);

  const headers = [
    'Titulacion',
    'Curso',
    'Semestre',
    'Dia',
    'Franja',
    'Codigo_Asignatura',
    'Asignatura',
    'Aula',
    'Edificio',
    'Docente',
    'Modalidad','Fijado','Tramo_ID','Clave_Compartida','Aula_Paralela','Sesion_ID','Oferta_ID','Grupo_ID','Aula_ID','Docente_ID','Semana_Inicial','Semana_Final','Inicio_min','Fin_min','Estado_Documental','Estado_Controles',
  ];
  return [headers.join(';'),...rows.map(r=>r.map(escapeCsvField).join(';'))].join('\r\n')+'\r\n';
}
export function exportScheduleCsv(state:AppState,semesterFilter?:SemesterId):void {
  const csvBody=buildScheduleCsvContent(state,semesterFilter);
  const blob=new Blob(['\uFEFF'+csvBody],{type:'text/csv;charset=utf-8;'});
  triggerDownload(blob,`borrador_horarios_${semesterFilter??'completo'}_${state.config.academicYear}.csv`);
}

// Empty input templates: no fictitious institutional records can be imported accidentally.
export function buildImportTemplateWorkbook(){
  const sheets=[
    ['Aulas',['Nombre','Edificio','Tipo','Capacidad']],
    ['Docentes',['Nombre','Departamento','Horas_Max']],
    ['Asignaturas',['Curso','Semestre','Codigo_Asignatura','Asignatura','Color','Bloques_Semana','Tipo_Aula','Docente','Optativa','Desdoble','Gran_Grupo','Desdoblado','Equipo_Docente']],
    ['Horarios',['Curso','Semestre','Asignatura','Codigo_Asignatura','Dia','Franja','Aula','Docente','Modalidad','Tramo_ID','Aula_Paralela','Bloqueado']],
  ] as const;
  return sheets.map(([sheet,headers])=>({sheet,data:[makeHeaderRow([...headers])],columns:headers.map(h=>({width:Math.max(14,h.length+4)}))}));
}
export async function downloadImportTemplate(): Promise<void> {
  const blob=await writeXlsxFile(buildImportTemplateWorkbook()).toBlob();
  triggerDownload(blob,'plantilla_importacion_horarios_educ.xlsx');
}

// Strict, bounded delimited text. Reject malformed quoting and ambiguous headers.
function parseCsvText(text:string): string[][] {
  const clean=text.replace(/^\uFEFF/,'');
  const parse=(delim:string)=>{
    const rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false;
    const push=()=>{row.push(field.trim());field='';closed=false;};
    const finish=()=>{push();if(row.some(Boolean))rows.push(row);row=[];if(rows.length>10001)throw new Error('Demasiadas filas');};
    for(let i=0;i<clean.length;i++){
      const ch=clean[i];
      if(quoted){if(ch==='"'){if(clean[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=ch;continue;}
      if(ch===delim){push();continue;}
      if(ch==='\n'||ch==='\r'){if(ch==='\r'&&clean[i+1]==='\n')i++;finish();continue;}
      if(closed)throw new Error('CSV: caracteres después de comillas');
      if(ch==='"'){if(field.length)throw new Error('CSV: comillas en campo no delimitado');quoted=true;}else field+=ch;
    }
    if(quoted)throw new Error('CSV: comillas sin cerrar');finish();
    if(rows.length<2||rows[0].length<2||rows[0].length>100||rows.some(r=>r.length!==rows[0].length))throw new Error('CSV: anchura de filas inválida');
    return rows;
  };
  const candidates:string[][][]=[];for(const d of [';',','])try{candidates.push(parse(d));}catch{/* other delimiter may be valid */}
  if(candidates.length!==1)throw new Error('CSV mal formado o separador ambiguo');return candidates[0];
}
const headerKey=(v:unknown)=>normalizeStr(v).replace(/[^a-z0-9]/g,'');
function matrixToRecords(matrix:unknown[][]):Record<string,string>[] {
  if(matrix.length<2)return [];
  if(matrix.length>10001||matrix[0].length>100)throw new Error('Límite de filas o columnas excedido');
  const headers=matrix[0].map(headerKey);
  if(headers.some(h=>!h||['proto','constructor','prototype'].includes(h))||new Set(headers).size!==headers.length)throw new Error('Cabeceras vacías, duplicadas o no permitidas');
  return matrix.slice(1).filter(r=>r.some(v=>String(v??'').trim())).map((r,i)=>{
    if(r.slice(headers.length).some(v=>String(v??'').trim()))throw new Error(`Fila ${i+2}: celdas sin cabecera`);
    return Object.fromEntries(headers.map((h,j)=>[h,String(r[j]??'').trim()]));
  });
}

export interface ParsedImportPreview {
  fileName: string;
  detectedFormat: 'tabular' | 'matrix' | 'mixed';
  rooms: Room[];
  professors: Professor[];
  subjects: Subject[];
  sessions: ScheduledSession[];
  warnings: string[];
  /** Solo en cuadrantes: sesiones del grupo que dejan de figurar en la hoja. */
  removedSessionIds?: string[];
  keptSessions?: number;
  /** Grupos cuyo horario se sustituye, para confirmarlos antes de aplicar. */
  targets?: string[];
}

export interface SmartImportOptions {
  fallbackCourseId?: string;
  fallbackSemesterId?: SemesterId;
}

function isMatrixSheet(matrix: unknown[][]): {
  isMatrix: boolean;
  headerRowIdx: number;
  dayCols: { colIdx: number; day: DayId }[];
  slotColIdx: number;
} {
  for (let r = 0; r < Math.min(matrix.length, 10); r++) {
    const row = matrix[r] ?? [];
    const dayCols: { colIdx: number; day: DayId }[] = [];
    row.forEach((cell, cIdx) => {
      const d = Object.keys(DAY_LABELS).find(k=>normalizeStr(k)===normalizeStr(cell)||normalizeStr(DAY_LABELS[k as DayId])===normalizeStr(cell)) as DayId|undefined;
      if (d && !dayCols.some((x) => x.day === d)) {
        dayCols.push({ colIdx: cIdx, day: d });
      }
    });
    if (dayCols.length >= 3) {
      const firstDayCol = Math.min(...dayCols.map((d) => d.colIdx));
      const slotColIdx = Math.max(0, firstDayCol - 1);
      return { isMatrix: true, headerRowIdx: r, dayCols, slotColIdx };
    }
  }
  return { isMatrix: false, headerRowIdx: -1, dayCols: [], slotColIdx: 0 };
}

export async function parseSpreadsheetFile(file:File,currentState:AppState,options?:SmartImportOptions):Promise<ParsedImportPreview>{
  if(file.size>MAX_UPLOAD_BYTES)throw new Error('El archivo supera el límite de seguridad de 5 MB.');
  const name=file.name.toLowerCase();
  if(!/\.(csv|xlsx|xls)$/.test(name))throw new Error('Formato no admitido: use CSV, XLSX o XLS.');
  const sheets=name.endsWith('.csv')?[{sheet:'csv',data:parseCsvText(await file.text())}]:name.endsWith('.xls')?readXls(await file.arrayBuffer()):await readXlsxFile(file);
  return parseSpreadsheetSheets(file.name,sheets,currentState,options);
}

/** Pure parser for decoded sheets; never mutates the source state. */
export function parseSpreadsheetSheets(fileName:string,sheets:{sheet:string;data:unknown[][]}[],state:AppState,options?:SmartImportOptions):ParsedImportPreview{
  const rooms:Room[]=[],professors:Professor[]=[],subjects:Subject[]=[],sessions:ScheduledSession[]=[],warnings:string[]=[];
  const fail=(m:string):never=>{throw new Error(m);};
  if(!validateState(state).valid)fail('Estado de referencia inválido');
  if(sheets.length>30||sheets.reduce((n,x)=>n+x.data.length,0)>10001||sheets.some(x=>x.data.some(r=>r.length>100)))fail('Libro excede límites de hojas, filas o columnas');
  if(sheets.some(x=>headerKey(x.sheet)==='estadodocumental'||x.data[0]?.some(h=>headerKey(h)==='estadodocumental')))fail('El archivo exportado es una vista de borrador, no un respaldo importable. Use JSON.');
  const stamp=globalThis.crypto.randomUUID();
  const get=(r:Record<string,string>,...keys:string[])=>{const values=keys.map(k=>r[k]).filter(Boolean);if(new Set(values).size>1)fail(`Campos contradictorios: ${keys.join('/')}`);return values[0]??'';};
  const required=(v:string,label:string)=>v||fail(`Falta ${label}`);
  const number=(v:string,label:string,int=true)=>{if(!/^\d+(?:\.\d+)?$/.test(v)||!Number.isFinite(Number(v))||(int&&!Number.isSafeInteger(Number(v))))fail(`Número inválido: ${label}`);return Number(v);};
  const yesno=(v:string,label:string)=>{const n=normalizeStr(v);if(['si','true','1','yes'].includes(n))return true;if(['no','false','0'].includes(n))return false;return fail(`Booleano inválido: ${label}`);};
  const unique=<T,>(items:T[],matches:(x:T)=>boolean,label:string):T|undefined=>{const found=items.filter(matches);if(found.length>1)fail(`Identidad ambigua: ${label}`);return found[0];};
  const byName=<T extends {id:string;name:string}>(items:T[],v:string,label:string)=>unique(items,x=>x.id===v||normalizeStr(x.name)===normalizeStr(v),`${label} ${v}`);
  const room=(v:string)=>unique([...state.rooms,...rooms],r=>r.id===v||[r.name,r.shortName].some(n=>normalizeStr(n)===normalizeStr(v)),`aula ${v}`);
  const prof=(v:string)=>byName([...state.professors,...professors],v,'docente');
  const course=(v:string)=>{const val=v||options?.fallbackCourseId||'';return unique(state.courses,c=>c.id===val||normalizeStr(c.fullTitle)===normalizeStr(val)||normalizeStr(c.label)===normalizeStr(val),`curso ${val}`)??fail(`Curso no reconocido: ${val||'(sin especificar)'}`);};
  const semester=(v:string)=>{const n=normalizeStr(v);if(!n){if(options?.fallbackSemesterId)return options.fallbackSemesterId;return fail('Semestre no especificado');}if(['s1','1','primer semestre','1º semestre','1er semestre'].includes(n))return 'S1' as const;if(['s2','2','segundo semestre','2º semestre'].includes(n))return 'S2' as const;return fail(`Semestre no reconocido: ${v}`);};
  const kind=(v:string):SessionKind=>{const n=normalizeStr(v);if(!n||['normal','ordinaria'].includes(n))return 'normal';if(['gran grupo','gran_grupo','grangrupo'].includes(n))return 'gran_grupo';if(['desdoblado','desdoble','grupo desdoblado'].includes(n))return 'desdoblado';return fail(`Modalidad no reconocida: ${v}`);};
  const type=(v:string):RoomType=>{const n=normalizeStr(v);const found=(Object.keys(ROOM_TYPE_LABELS) as RoomType[]).filter(k=>normalizeStr(k)===n||normalizeStr(ROOM_TYPE_LABELS[k])===n);if(found.length===1)return found[0];if(n==='aula informatica')return 'informatica';return fail(`Tipo de aula no reconocido: ${v}`);};
  const offer=(cid:string,sem:SemesterId,n:string,code:string)=>{
    const list=[...state.subjects,...subjects].filter(x=>x.courseId===cid&&x.semesterId===sem);
    const byN=unique(list,x=>x.id===n||normalizeStr(x.name)===normalizeStr(n),`asignatura ${n}`);
    const byC=code?unique(list,x=>x.code===code,`código ${code}`):undefined;
    if(code&&byN&&byN.code!==code||byC&&byN!==byC)fail(`Código y nombre de asignatura contradictorios: ${n}/${code}`);
    return byN;
  };
  const newId=(prefix:string,n:number)=>`${prefix}-imp-${stamp}-${n}`;
  const tables:{kind:'rooms'|'professors'|'subjects'|'sessions';rows:Record<string,string>[]}[]=[], matrices:typeof sheets=[];
  const filled=sheets.filter(sh=>sh.data.some(r=>r.some(v=>String(v??'').trim())));
  const grids=filled.filter(sh=>isMatrixSheet(sh.data).isMatrix);
  if(grids.length){
    if(grids.length!==filled.length)fail('Sube los cuadrantes semanales y las listas (Aulas, Docentes, Asignaturas, Horarios) en archivos distintos.');
    return parseGridSheets(fileName,grids,state,options);
  }
  for(const sh of sheets){
    if(!sh.data.some(r=>r.some(v=>String(v??'').trim())))continue;
    if(isMatrixSheet(sh.data).isMatrix){matrices.push(sh);continue;}
    const h=sh.data[0].map(headerKey),sn=headerKey(sh.sheet);
    let k:typeof tables[number]['kind']|undefined;
    if(['aulas','rooms','espacios'].includes(sn))k='rooms';else if(['docentes','profesores','teachers'].includes(sn))k='professors';else if(['asignaturas','materias','subjects'].includes(sn))k='subjects';else if(['horarios','sesiones','schedule'].includes(sn))k='sessions';
    else if(sn==='csv'){if(h.some(x=>['dia','day','diasemana'].includes(x)))k='sessions';else if(h.some(x=>['bloquessemana','bloques','sesiones'].includes(x)))k='subjects';else if(h.includes('capacidad')||h.includes('aforo'))k='rooms';else if(h.includes('horasmax')||h.includes('maxhoras'))k='professors';}
    if(!k)fail(`Hoja no reconocida: ${sh.sheet}`);
    const fields:Record<typeof tables[number]['kind'],string>={
      rooms:'id nombre aula room espacio edificio building centro tipo type capacidad aforo capacity',
      professors:'id nombre docente profesor profesora teacher departamento area department horasmax maxhoras horas',
      subjects:'id curso grupo course semestre cuatrimestre sem asignatura materia nombre subject codigoasignatura codigo cod code docente profesor profesora teacher desdoble tipoaula tipo bloquessemana bloques sesiones color optativa electiva mencion mention aulapreferente preferredroom auladesdoble desdobladoroom clavecompartida sharedofferkey compartida grangrupo desdoblado equipodocente',
      sessions:'curso grupo course semestre cuatrimestre periodo sem asignatura materia subject codigoasignatura codigo cod code dia day diasemana franja hora horario tramo slot horas aula espacio room clase docente profesor profesora teacher tramoid periodid tramosemanas clavecompartida sharedofferkey compartida aulaparalela parallelroomid fijado bloqueado locked modalidad tipo',
    };
    const unsupported=h.filter(x=>!fields[k!].split(' ').includes(x));
    if(unsupported.length)fail(`Columnas no admitidas en ${sh.sheet}: ${unsupported.join(', ')}`);
    tables.push({kind:k!,rows:matrixToRecords(sh.data)});
  }
  const rows=(k:typeof tables[number]['kind'])=>tables.filter(t=>t.kind===k).flatMap(t=>t.rows);
  const seen=new Set<string>();const once=(key:string)=>{if(seen.has(key))fail(`Fila duplicada: ${key}`);seen.add(key);};
  for(const r of rows('rooms')){
    const n=required(get(r,'nombre','aula','room','espacio'),'nombre de aula');const old=room(n);const id=get(r,'id');if(id&&old?.id!==id&&state.rooms.some(x=>x.id===id))fail('ID de aula contradictorio');
    once('aula:'+normalizeStr(n));const cap=get(r,'capacidad','aforo','capacity'),building=get(r,'edificio','building','centro'),rt=get(r,'tipo','type');
    if(old){if(id&&id!==old.id||cap&&number(cap,'capacidad')!==old.capacity||building&&building!==old.building||rt&&type(rt)!==old.type)fail(`Modificación de aula no admitida por importación: ${n}`);continue;}
    rooms.push({id:id||newId('room',rooms.length),name:n,shortName:n,building:required(building,'edificio'),capacity:cap?number(cap,'capacidad'):0,type:type(rt)});
  }
  for(const r of rows('professors')){
    const n=required(get(r,'nombre','docente','profesor','profesora','teacher'),'nombre de docente');const old=prof(n),id=get(r,'id');once('docente:'+normalizeStr(n));const dept=get(r,'departamento','area','department'),hours=get(r,'horasmax','maxhoras','horas');
    if(old){if(id&&id!==old.id||dept&&dept!==old.department||hours&&number(hours,'horas',false)!==old.maxWeeklyHours)fail(`Modificación de docente no admitida por importación: ${n}`);continue;}
    professors.push({id:id||newId('prof',professors.length),name:n,department:required(dept,'departamento'),maxWeeklyHours:number(hours,'horas',false),availability:{}});
  }
  for(const r of rows('subjects')){
    const n=required(get(r,'asignatura','materia','nombre','subject'),'asignatura'),c=course(get(r,'curso','grupo','course')),sem=semester(get(r,'semestre','cuatrimestre','sem'));const code=get(r,'codigoasignatura','codigo','cod','code');
    const old=offer(c.id,sem,n,code),id=get(r,'id');once(JSON.stringify(['oferta',c.id,sem,normalizeStr(n)]));
    if(old)fail(`Oferta existente: edite su ficha sin sobrescribir evidencias (${n})`);
    const teacher=get(r,'docente','profesor','profesora','teacher'),pr=teacher?(prof(teacher)??fail(`Docente no reconocido: ${teacher}`)):undefined;
    const team=[...new Set(get(r,'equipodocente').split('/').map(x=>x.trim()).filter(Boolean).map(x=>(prof(x)??fail(`Docente no reconocido: ${x}`)).id))];
    const des=yesno(required(get(r,'desdoble'),'desdoble'),'desdoble');
    const preferred=get(r,'aulapreferente','preferredroom'),split=get(r,'auladesdoble','desdobladoroom');
    const color=get(r,'color');if(color&&!Object.keys(SUBJECT_COLORS).includes(color))fail('Color no reconocido');
    if(get(r,'clavecompartida','sharedofferkey','compartida'))fail('Configure vínculos compartidos mediante revisión académica');
    subjects.push({...(team.length?{teamIds:team}:{}),id:id||newId('sub',subjects.length),degreeId:c.degreeId,courseId:c.id,semesterId:sem,name:n,code:required(code,'código de asignatura'),color:(color||AUTO_COLORS[subjects.length%AUTO_COLORS.length]) as SubjectColorKey,sessionsPerWeek:number(get(r,'bloquessemana','bloques','sesiones'),'bloques'),requiredRoomType:type(get(r,'tipoaula','tipo')),professorId:pr?.id??'',isElective:yesno(required(get(r,'optativa','electiva'),'optativa'),'optativa'),hasDesdoble:des,isMention:get(r,'mencion','mention')?yesno(get(r,'mencion','mention'),'mención'):undefined,preferredRoomId:preferred?(room(preferred)??fail('Aula preferente desconocida')).id:undefined,desdobladoRoomId:split?(room(split)??fail('Aula de desdoblamiento desconocida')).id:undefined,granGrupoSessions:des?number(get(r,'grangrupo'),'gran grupo'):undefined,desdobladoSessions:des?number(get(r,'desdoblado'),'desdoblado'):undefined});
  }
  const addSession=(r:Record<string,string>)=>{
    const n=required(get(r,'asignatura','materia','subject'),'asignatura'),c=course(get(r,'curso','grupo','course')),sem=semester(get(r,'semestre','cuatrimestre','periodo','sem'));
    if(!c.semesters[sem].enabled)fail('Semestre deshabilitado');
    const sub=offer(c.id,sem,n,get(r,'codigoasignatura','codigo','cod','code'))??fail(`Asignatura no reconocida: ${n}`);
    const dayRaw=get(r,'dia','day','diasemana');const day=Object.keys(DAY_LABELS).find(d=>normalizeStr(d)===normalizeStr(dayRaw)||normalizeStr(DAY_LABELS[d as DayId])===normalizeStr(dayRaw)) as DayId|undefined;
    if(!day)fail(`Día no reconocido: ${dayRaw}`);
    const rawSlot=get(r,'franja','hora','horario','tramo','slot','horas'),slotId=parseSlotId(rawSlot,state.config.timeSlots);if(!slotId)fail(`Franja no reconocida o ambigua: ${rawSlot}`);
    const periodId=get(r,'tramoid','periodid','tramosemanas')||undefined;
    if(periodId&&!c.semesters[sem].weekPeriods?.some(p=>p.id===periodId))fail(`Periodo inexistente: ${periodId}`);
    if(!periodId&&c.semesters[sem].weekPeriods?.length)warnings.push(`Oferta ${sub.id}: falta periodo explícito; no se podrá aplicar.`);
    const rn=get(r,'aula','espacio','room','clase'),pn=get(r,'docente','profesor','profesora','teacher'),parallel=get(r,'aulaparalela','parallelroomid');
    const rm=rn?(room(rn)??fail(`Aula no reconocida: ${rn}`)):room(c.semesters[sem].defaultRoomId);
    if(!rm)fail('Aula no especificada');
    if(!rn)warnings.push(`Oferta ${sub.id}: se utiliza aula predeterminada del grupo (${rm!.id}).`);
    const pr=pn?(prof(pn)??fail(`Docente no reconocido: ${pn}`)):undefined;
    const shared=get(r,'clavecompartida','sharedofferkey','compartida');if(shared&&shared!==sub.sharedOfferKey)fail('Clave compartida incompatible');
    const locked=get(r,'fijado','bloqueado','locked');const k=kind(get(r,'modalidad','tipo'));
    const ses:ScheduledSession={id:newId('ses',sessions.length),degreeId:sub.degreeId,courseId:c.id,semesterId:sem,subjectId:sub.id,day:day!,slotId,roomId:rm!.id,professorId:pr?.id??sub.professorId,kind:k,periodId,sharedOfferKey:sub.sharedOfferKey,parallelRoomId:parallel?(room(parallel)??fail('Aula paralela desconocida')).id:undefined,locked:locked?yesno(locked,'bloqueado'):false};
    const key=JSON.stringify([ses.courseId,sem,sub.id,day,slotId,periodId??'',k,ses.parallelRoomId??'']);once('sesión:'+key);
    const existing=state.sessions.filter(x=>x.courseId===c.id&&x.semesterId===sem&&x.subjectId===sub.id&&x.day===day&&x.slotId===slotId&&x.periodId===periodId&&x.kind===k&&(x.parallelRoomId??'')===(ses.parallelRoomId??''));
    if(existing.length){if(existing.length!==1||existing[0].roomId!==ses.roomId||existing[0].professorId!==ses.professorId||existing[0].sharedOfferKey!==ses.sharedOfferKey||locked&&Boolean(existing[0].locked)!==ses.locked)fail('Sesión existente incompatible; edite manualmente');warnings.push(`Sesión ${existing[0].id}: ya existe, se conserva íntegra.`);return;}
    sessions.push(ses);
  };
  for(const r of rows('sessions'))addSession(r);
  const preview:ParsedImportPreview={fileName,detectedFormat:'tabular',rooms,professors,subjects,sessions,warnings:[...new Set(warnings)]};
  if(!rooms.length&&!professors.length&&!subjects.length&&!sessions.length)preview.warnings.push('No hay altas nuevas que aplicar.');
  return preview;
}

/** Cuadrante semanal (franjas en filas, días en columnas): representa el horario completo de un grupo y semestre. */
function parseGridSheets(fileName:string,sheets:{sheet:string;data:unknown[][]}[],state:AppState,options?:SmartImportOptions):ParsedImportPreview{
  const fail=(m:string):never=>{throw new Error(m);};
  const stamp=globalThis.crypto.randomUUID();
  const subjects:Subject[]=[],sessions:ScheduledSession[]=[],warnings:string[]=[],removed:string[]=[];
  const scopes=new Set<string>(),targets:string[]=[];let kept=0;
  const roomByName=(v:string)=>state.rooms.find(r=>[r.id,r.name,r.shortName].some(n=>normalizeStr(n)===normalizeStr(v)));
  for(const sh of sheets){
    const info=isMatrixSheet(sh.data),where=`Hoja «${sh.sheet}»`;
    const heading=sh.data.slice(0,info.headerRowIdx).flat().map(v=>String(v??'').trim()).filter(Boolean);
    const named=state.courses.filter(c=>[sh.sheet,...heading].some(t=>normalizeStr(t)===normalizeStr(c.fullTitle)));
    if(named.length>1)fail(`${where}: menciona varios grupos.`);
    const course=named[0]??state.courses.find(c=>c.id===options?.fallbackCourseId)??fail(`${where}: no reconozco el grupo. Elígelo en «Grupo» antes de subir el archivo.`);
    const semester=detectMatrixSemester(sh.sheet,heading.join(' '),options?.fallbackSemesterId??'S1');
    const cfg=course.semesters[semester];
    if(!cfg.enabled)fail(`${where}: el grupo no tiene docencia en ${semester}.`);
    if((cfg.parallelRoomIds?.length??0)>1)fail(`${where}: este grupo usa aulas paralelas; súbelo como lista de Horarios.`);
    let periodId:string|undefined;
    if(cfg.weekPeriods?.length){
      const m=/semanas?\s*(\d+)(?:\s*(?:-|–|a)\s*(\d+))?/i.exec([sh.sheet,...heading].join(' '));
      let found=m?cfg.weekPeriods.filter(p=>p.startWeek===Number(m[1])&&p.endWeek===Number(m[2]??m[1])):[];
      // Algunos grupos tienen dos horarios en las mismas semanas: los distingue el rótulo del periodo.
      if(found.length>1)found=found.filter(p=>p.title&&heading.some(t=>normalizeStr(t)===normalizeStr(p.title!)));
      if(found.length!==1)fail(`${where}: este grupo cambia de horario según las semanas. Escribe encima de la tabla cuál es (${cfg.weekPeriods.map(p=>`SEMANAS ${p.startWeek}-${p.endWeek}${p.title?` · ${p.title}`:''}`).join('; ')}) o descarga el cuadrante del grupo y edítalo.`);
      periodId=found[0].id;
    }
    const scope=JSON.stringify([course.id,semester,periodId??'']);
    if(scopes.has(scope))fail(`${where}: repite un grupo y semestre ya incluidos.`);scopes.add(scope);
    const previous=state.sessions.filter(s=>s.courseId===course.id&&s.semesterId===semester&&(!periodId||s.periodId===periodId));
    targets.push(`${course.fullTitle} (${semester}${periodId?`, semanas ${cfg.weekPeriods!.find(p=>p.id===periodId)!.startWeek}-${cfg.weekPeriods!.find(p=>p.id===periodId)!.endWeek}`:''})`);
    const used=new Set<string>(),counts=new Map<string,{normal:number;gran_grupo:number;desdoblado:number}>();let classes=0;
    for(let r=info.headerRowIdx+1;r<sh.data.length;r++){
      const row=sh.data[r]??[],rawSlot=String(row[info.slotColIdx]??'').trim();
      if(!info.dayCols.some(d=>String(row[d.colIdx]??'').trim()))continue;
      if(!rawSlot){warnings.push(`${where}, fila ${r+1}: sin franja, no se lee.`);continue;}
      const slotId=parseSlotId(rawSlot,state.config.timeSlots)||fail(`${where}, fila ${r+1}: franja no reconocida «${rawSlot}».`);
      for(const {colIdx,day} of info.dayCols){
        const entries:{line:string;roomId?:string}[]=[];
        for(const line of String(row[colIdx]??'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean)){
          const room=roomByName(line);
          if(room&&entries.length)entries[entries.length-1].roomId=room.id;
          else if(/^aula\b/i.test(line))fail(`${where}: aula no reconocida «${line}».`);
          else entries.push({line});
        }
        for(const entry of entries){
          const kind:SessionKind=/\([^)]*desdobl[^)]*\)/i.test(entry.line)?'desdoblado':/\(gran grupo\)/i.test(entry.line)?'gran_grupo':'normal';
          const computer=/\(aula inform[aá]tica\)/i.test(entry.line);
          const name=entry.line.replace(/\((grupo desdoblado|gran grupo|desdoble|aula inform[aá]tica)\)/gi,'').replace(/\s+/g,' ').trim();
          if(!name)continue;
          const candidates=[...state.subjects,...subjects].filter(x=>x.courseId===course.id&&x.semesterId===semester);
          let matches=candidates.filter(x=>normalizeStr(x.name)===normalizeStr(entry.line));
          if(!matches.length)matches=candidates.filter(x=>normalizeStr(x.name)===normalizeStr(name));
          const ids=new Set(matches.map(x=>x.id));
          // Una clase que ya está en ese día, franja y aula se conserva tal cual.
          const same=previous.find(s=>!used.has(s.id)&&ids.has(s.subjectId)&&s.day===day&&s.slotId===slotId&&s.kind===kind&&(!entry.roomId||s.roomId===entry.roomId));
          if(!same&&matches.length>1){const here=matches.filter(x=>previous.some(s=>s.subjectId===x.id));if(here.length===1)matches=here;else fail(`${where}: hay varias asignaturas llamadas «${name}».`);}
          let subject=same?candidates.find(x=>x.id===same.subjectId)!:matches[0];
          if(!subject){
            const code=resolveUlpgcSubjectCode(course.degreeId,name);
            subject={id:`sub-grid-${stamp}-${subjects.length}`,...(code&&!candidates.some(x=>x.code===code)?{code}:{}),degreeId:course.degreeId,courseId:course.id,semesterId:semester,name:name.toUpperCase(),color:AUTO_COLORS[subjects.length%AUTO_COLORS.length],sessionsPerWeek:0,requiredRoomType:computer?'informatica':'ordinaria',professorId:'',isElective:false,hasDesdoble:false};
            subjects.push(subject);
            warnings.push(`Asignatura nueva en ${course.fullTitle}: ${subject.name}. Revisa su ficha.`);
          }
          classes++;
          const count=counts.get(subject.id)??{normal:0,gran_grupo:0,desdoblado:0};count[kind]++;counts.set(subject.id,count);
          if(same){used.add(same.id);kept++;continue;}
          const usual=previous.find(s=>s.subjectId===subject.id&&s.kind===kind)?.roomId;
          const roomId=entry.roomId??usual??(computer?state.rooms.find(x=>x.type==='informatica')?.id:undefined)??cfg.defaultRoomId;
          if(!state.rooms.some(x=>x.id===roomId))fail(`${where}: el grupo no tiene aula habitual; indica el aula debajo de la asignatura.`);
          sessions.push({id:`ses-grid-${stamp}-${sessions.length}`,degreeId:course.degreeId,courseId:course.id,semesterId:semester,subjectId:subject.id,day,slotId,roomId,professorId:subject.professorId,kind,...(periodId?{periodId}:{}),...(subject.sharedOfferKey?{sharedOfferKey:subject.sharedOfferKey}:{}),locked:false});
        }
      }
    }
    if(!classes)fail(`${where}: no contiene ninguna clase. Para vaciar un horario usa «Generar horario».`);
    const gone=previous.filter(s=>!used.has(s.id));
    const locked=gone.filter(s=>s.locked).length;
    if(locked)warnings.push(`${course.fullTitle}: ${locked} clases fijadas que no figuran en la hoja se conservan.`);
    removed.push(...gone.filter(s=>!s.locked).map(s=>s.id));
    for(const subject of subjects){const c=counts.get(subject.id);if(!c)continue;subject.sessionsPerWeek=c.normal+c.gran_grupo+c.desdoblado;if(c.gran_grupo||c.desdoblado){subject.hasDesdoble=true;subject.granGrupoSessions=c.gran_grupo;subject.desdobladoSessions=c.desdoblado;}}
    const moved=[...sessions,...gone].filter(s=>s.courseId===course.id&&s.semesterId===semester&&s.sharedOfferKey).length;
    if(moved)warnings.push(`${course.fullTitle}: cambian ${moved} registros de docencia compartida con otros grupos; esos otros grupos no se modifican.`);
  }
  if(!sessions.length&&!removed.length)warnings.push('El cuadrante coincide con el horario actual: no hay cambios.');
  return {fileName,detectedFormat:'matrix',rooms:[],professors:[],subjects,sessions,warnings:[...new Set(warnings)],removedSessionIds:removed,keptSessions:kept,targets};
}

/** Cuadrante editable de un grupo, en el mismo formato que admite la subida. */
export function buildGridSheets(state:AppState,courseId:string,semester:SemesterId){
  const course=state.courses.find(c=>c.id===courseId);
  if(!course||!course.semesters[semester].enabled)throw new Error('El grupo no tiene docencia en ese semestre.');
  const days=state.config.activeDays;
  return (course.semesters[semester].weekPeriods?.length?course.semesters[semester].weekPeriods!:[undefined]).map((period,index)=>{
    const rows=state.sessions.filter(s=>s.courseId===courseId&&s.semesterId===semester&&(!period||s.periodId===period.id));
    const weeks=period?`SEMANAS ${period.startWeek}-${period.endWeek}`:'';
    const cell=(day:DayId,slotId:string)=>rows.filter(s=>s.day===day&&s.slotId===slotId).map(s=>{
      const mark=s.kind==='desdoblado'?' (desdoble)':s.kind==='gran_grupo'?' (gran grupo)':'';
      return `${state.subjects.find(x=>x.id===s.subjectId)?.name??s.subjectId}${mark}\n${state.rooms.find(r=>r.id===s.roomId)?.name??s.roomId}`;
    }).join('\n');
    return {sheet:period?`${semester} ${weeks.toLowerCase()} (${index+1})`:semester,data:[
      [course.fullTitle],
      [`${semester==='S1'?'PRIMER':'SEGUNDO'} SEMESTRE ${weeks}`.trim()],
      ...(period?.title?[[period.title]]:[]),
      ['Franja',...days.map(d=>DAY_LABELS[d])],
      ...state.config.timeSlots.map(t=>[t.label,...days.map(d=>cell(d,t.id))]),
    ] as string[][]};
  });
}
export async function downloadGrid(state:AppState,courseId:string,semester:SemesterId):Promise<void>{
  const sheets=buildGridSheets(state,courseId,semester).map(({sheet,data})=>({sheet,columns:data[data.length-1].map((_,i)=>({width:i?32:12})),data:data.map(row=>row[0]==='Franja'?makeHeaderRow(row):row.map(value=>({...strCell(value),wrap:true,alignVertical:'top' as const})))}));
  const blob=await writeXlsxFile(sheets).toBlob();
  triggerDownload(blob,`cuadrante_${semester}_${courseId}.xlsx`);
}

export function detectMatrixSemester(
  sheetName: string,
  headerContext: string,
  fallback: SemesterId
): SemesterId {
  const combined = `${normalizeStr(sheetName)} ${normalizeStr(headerContext)}`;
  if (
    /\bs2\b|segundo\s*semestre|2[oºa]?\s*semestre|2[oº]?\s*sem\b|cuatrimestre\s*2|semestre\s*2/.test(
      combined
    )
  ) {
    return 'S2';
  }
  if (
    /\bs1\b|primer\s*semestre|1[erºa]*\s*semestre|1[erº]?\s*sem\b|cuatrimestre\s*1|semestre\s*1/.test(
      combined
    )
  ) {
    return 'S1';
  }
  return fallback;
}

// Export valid RFC-5545 iCalendar (.ics) for Google Calendar / Outlook / Apple Calendar
// Deduplicates sharedOfferKey for professors, reads real ULPGC date bounds (weeksSubLabel / semester dateRange),
// and emits EXDATE for Prácticum weeks AND configured non-teaching holidays (Semana Santa, festivos).
export function buildIcsCalendarContent(
  state: AppState,
  semesterId: SemesterId,
  filter: { type: 'course' | 'professor'; id: string }
): string {
  const jsDayByDayId: Record<DayId, number> = {
    LUNES: 1,
    MARTES: 2,
    MIERCOLES: 3,
    JUEVES: 4,
    VIERNES: 5,
  };
  const icsDay: Record<DayId, string> = {
    LUNES: 'MO',
    MARTES: 'TU',
    MIERCOLES: 'WE',
    JUEVES: 'TH',
    VIERNES: 'FR',
  };

  const yearMatch=/^(\d{4})-(\d{4})$/.exec(state.config.academicYear);
  if(!yearMatch||Number(yearMatch[2])!==Number(yearMatch[1])+1)throw new Error('Curso académico inválido para calendario');
  // Misma regla de semanas y festivos que la pantalla «Calendario».
  const context=semesterContext(state,semesterId);
  const pad=(n:number)=>String(n).padStart(2,'0');
  const fmtDate=(d:Date,hour:number)=>{
    const minutes=Math.round(hour*60);if(!Number.isFinite(hour)||minutes<0||minutes>1440||Math.abs(hour*60-minutes)>1e-8)throw new Error('Hora inválida');
    const dt=new Date(d.getTime()+Math.floor(minutes/1440)*86400000),m=minutes%1440;
    return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth()+1)}${pad(dt.getUTCDate())}T${pad(Math.floor(m/60))}${pad(m%60)}00`;
  };
  const subMap = new Map(state.subjects.map((s) => [s.id, s]));
  const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const courseMap = new Map(state.courses.map((c) => [c.id, c]));
  const slotMap = new Map(state.config.timeSlots.map((t) => [t.id, t]));

  const rawFiltered = state.sessions.filter((s) => {
    if (s.semesterId !== semesterId) return false;
    return filter.type === 'course' ? s.courseId === filter.id : sessionInvolves(s, subMap.get(s.subjectId), filter.id);
  });

  if(filter.type==='course'?!courseMap.has(filter.id):!profMap.has(filter.id))throw new Error('Destino del calendario inexistente');
  const changes=(state.config.subjectDateChanges??[]).filter(c=>state.subjects.find(x=>x.id===c.subjectId)?.semesterId===semesterId);
  const filteredSessions=[...rawFiltered].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const seenPhysical=new Map<string,Set<string>>();
  const escapeIcs=escapeIcsText;
  const lines:string[]=[
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ULPGC eDUC//Gestor Horario//ES','CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcs(`BORRADOR Horario ${state.config.facultyAcronym} ${semesterId}`)}`,
    'X-WR-TIMEZONE:Atlantic/Canary','X-EDUC-STATUS:BORRADOR-SIN-APROBACION',
    'BEGIN:VTIMEZONE','TZID:Atlantic/Canary',
    'BEGIN:DAYLIGHT','DTSTART;VALUE=DATE-TIME:19960331T010000','TZOFFSETFROM:+0000','TZOFFSETTO:+0100','TZNAME:WEST','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','END:DAYLIGHT',
    'BEGIN:STANDARD','DTSTART;VALUE=DATE-TIME:19961027T020000','TZOFFSETFROM:+0100','TZOFFSETTO:+0000','TZNAME:WET','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','END:STANDARD','END:VTIMEZONE',
  ];
  const dtStamp = `${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;

  filteredSessions.forEach(ses => {
    const sub = subMap.get(ses.subjectId);
    const rm = roomMap.get(ses.roomId);
    const pr = profMap.get(ses.professorId);
    const crs = courseMap.get(ses.courseId);
    const slot = slotMap.get(ses.slotId);
    if (!sub || !slot || !rm || !crs || (ses.professorId&&!pr)) throw new Error(`Referencia de calendario inválida: ${ses.id}`);

    const occurrence=sessionOccurrence(state,context,ses);
    const {semCfg,startWeek,endWeek,first:evDate,count}=occurrence;
    const physicalKey=JSON.stringify([ses.sharedOfferKey,ses.roomId,slot.startHour,slot.endHour,ses.kind]);
    const sharedGroupsLabel=filter.type==='professor'&&ses.sharedOfferKey?[...new Set(rawFiltered.filter(r=>r.sharedOfferKey===ses.sharedOfferKey&&r.day===ses.day&&r.roomId===ses.roomId&&r.kind===ses.kind&&slotMap.get(r.slotId)?.startHour===slot.startHour&&slotMap.get(r.slotId)?.endHour===slot.endHour).map(r=>courseMap.get(r.courseId)?.fullTitle).filter(Boolean))].join(', '):crs.fullTitle;
    const summary =
      ses.kind === 'desdoblado'
        ? `${sub.name} (Desdoble)`
        : ses.kind === 'gran_grupo'
        ? `${sub.name} (Gran grupo)`
        : sub.name;
    const location = rm ? `${rm.name} (${rm.building})` : '';
    const desc = [
      sub.code ? `Código ULPGC: ${sub.code}` : '',
      sharedGroupsLabel ? `Grupo(s): ${sharedGroupsLabel}${filter.type==='professor'&&ses.sharedOfferKey?' (ofertas asociadas; la participación puede variar por fecha)':''}` : '',
      pr ? `Docente: ${pr.name}` : teamOf(sub).length ? `Equipo docente: ${teacherLabel(ses, sub, profMap)}` : '',
      `Semestre: ${state.config.semesters[semesterId].name} (Semanas ${startWeek}-${endWeek})`,
      'BORRADOR SIN APROBACIÓN INSTITUCIONAL',
    ]
      .filter(Boolean)
      .join(' | ');

    // EXDATE: festivos y Prácticum (ya calculados en la ocurrencia) y las coincidencias de una misma clase compartida.
    const exDateSet = new Set<string>();
    const moved:{change:SubjectDateChange;start:string;end:string}[]=[];
    const notices:{change:SubjectDateChange;start:string;end:string;text:string}[]=[];
    let active=0;
    for(let i=0;i<count;i++){
      const t=evDate.getTime()+i*7*86400000,d=new Date(t),stamp=fmtDate(d,slot.startHour);
      if(occurrence.blocked.has(t))exDateSet.add(stamp);
      if(exDateSet.has(stamp))continue;
      // Cambio puntual de la asignatura: esa clase se cancela o se traslada a otro día.
      const change=changes.find(c=>c.date===d.toISOString().slice(0,10)&&changeAppliesTo(state,c,ses));
      if(change){
        exDateSet.add(stamp);
        // En la exportación de un docente, una clase compartida entre grupos se anota una sola vez.
        const claim=(key:string)=>{
          const owners=seenPhysical.get(key)??new Set<string>();
          const first=!(filter.type==='professor'&&ses.sharedOfferKey&&owners.size&&!owners.has(ses.courseId));
          owners.add(ses.courseId);seenPhysical.set(key,owners);return first;
        };
        const target=change.kind==='moved'&&change.toDate?fmtDate(new Date(change.toDate+'T00:00:00Z'),change.toStartHour??slot.startHour):'';
        if(!claim(JSON.stringify([physicalKey,change.kind,stamp,target])))continue;
        // Aviso en la hora original: no ocupa el calendario (TRANSP) y explica qué ha pasado con esa clase.
        notices.push({change,start:stamp,end:fmtDate(d,slot.endHour),text:change.kind==='moved'&&change.toDate?`Se traslada al ${dateText(change.toDate)}: ${summary}`:`Sin clase: ${summary}`});
        if(change.kind==='moved'&&change.toDate){
          const to=new Date(change.toDate+'T00:00:00Z');
          moved.push({change,start:target,end:fmtDate(to,change.toEndHour??slot.endHour)});
        }
        continue;
      }
      if(filter.type==='professor'&&ses.sharedOfferKey){
        const key=JSON.stringify([physicalKey,stamp]);const owners=seenPhysical.get(key)??new Set<string>();
        if(owners.size&&!owners.has(ses.courseId)){exDateSet.add(stamp);owners.add(ses.courseId);seenPhysical.set(key,owners);continue;}
        owners.add(ses.courseId);seenPhysical.set(key,owners);
      }
      active++;
    }
    const emitMoved=()=>{notices.forEach(n=>{
      const noticeUid=Array.from(new TextEncoder().encode(JSON.stringify([state.config.academicYear,semesterId,ses.id,n.change.id,'aviso']))).map(b=>b.toString(16).padStart(2,'0')).join('');
      lines.push('BEGIN:VEVENT',`UID:${noticeUid}@educ.ulpgc.es`,`DTSTAMP:${dtStamp}`,
        `DTSTART;TZID=Atlantic/Canary:${n.start}`,`DTEND;TZID=Atlantic/Canary:${n.end}`,'TRANSP:TRANSPARENT',
        `SUMMARY:${escapeIcs(n.text)}`,`LOCATION:${escapeIcs(location)}`,
        `DESCRIPTION:${escapeIcs([n.change.note?`Cambio puntual: ${n.change.note}`:'Cambio puntual de fecha','BORRADOR SIN APROBACIÓN INSTITUCIONAL'].join(' | '))}`,'END:VEVENT');
    });moved.forEach(m=>{
      const movedUid=Array.from(new TextEncoder().encode(JSON.stringify([state.config.academicYear,semesterId,ses.id,m.change.id]))).map(b=>b.toString(16).padStart(2,'0')).join('');
      lines.push('BEGIN:VEVENT',`UID:${movedUid}@educ.ulpgc.es`,`DTSTAMP:${dtStamp}`,
        `DTSTART;TZID=Atlantic/Canary:${m.start}`,`DTEND;TZID=Atlantic/Canary:${m.end}`,'STATUS:TENTATIVE',
        `SUMMARY:${escapeIcs(`${summary} (trasladada)`)}`,`LOCATION:${escapeIcs(location)}`,
        `DESCRIPTION:${escapeIcs([desc,m.change.note?`Cambio puntual: ${m.change.note}`:'Cambio puntual de fecha'].join(' | '))}`,'END:VEVENT');
    });};
    if(active===0){emitMoved();return;}
    const exDates=Array.from(exDateSet).sort();
    const uid=Array.from(new TextEncoder().encode(JSON.stringify([state.config.academicYear,semesterId,ses.id]))).map(b=>b.toString(16).padStart(2,'0')).join('');
    lines.push('BEGIN:VEVENT',`UID:${uid}@educ.ulpgc.es`,`DTSTAMP:${dtStamp}`,
      `DTSTART;TZID=Atlantic/Canary:${fmtDate(evDate,slot.startHour)}`,
      `DTEND;TZID=Atlantic/Canary:${fmtDate(evDate,slot.endHour)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${icsDay[ses.day]};COUNT=${count}`,'STATUS:TENTATIVE');
    if (exDates.length > 0) {
      lines.push(`EXDATE;TZID=Atlantic/Canary:${exDates.join(',')}`);
    }
    lines.push(
      `SUMMARY:${escapeIcs(summary)}`,
      `LOCATION:${escapeIcs(location)}`,
      `DESCRIPTION:${escapeIcs(desc)}`,
      'END:VEVENT'
    );
    emitMoved();
  });

  // Exámenes importados del calendario de exámenes de la Facultad (sin exámenes, el resultado no cambia).
  lines.push(...examEventLines(state,(state.config.exams??[]).filter(e=>examSemester(state,e)===semesterId&&(filter.type==='course'?e.courseIds.includes(filter.id):examInvolvesProfessor(state,e,filter.id))),dtStamp));

  lines.push('END:VCALENDAR');
  return lines.map(foldIcsLine).join('\r\n')+'\r\n';
}

const icsDayStamp=(d:Date)=>`${d.getUTCFullYear()}${String(d.getUTCMonth()+1).padStart(2,'0')}${String(d.getUTCDate()).padStart(2,'0')}`;
const icsHourStamp=(d:Date,hour:number)=>{
  const minutes=Math.round(hour*60);if(!Number.isFinite(hour)||minutes<0||minutes>1440||Math.abs(hour*60-minutes)>1e-8)throw new Error('Hora inválida');
  const m=minutes%1440,dt=new Date(d.getTime()+Math.floor(minutes/1440)*86400000);
  return `${icsDayStamp(dt)}T${String(Math.floor(m/60)).padStart(2,'0')}${String(m%60).padStart(2,'0')}00`;
};
/** Eventos .ics de los exámenes importados. Con hora, evento con hora; sin ella, evento de día completo. */
function examEventLines(state:AppState,exams:ExamEntry[],dtStamp:string):string[]{
  const lines:string[]=[];
  [...exams].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)).forEach(e=>{
    const day=new Date(e.date+'T00:00:00Z');
    const timed=e.startHour!==undefined&&e.endHour!==undefined;
    const uid=Array.from(new TextEncoder().encode(JSON.stringify([state.config.academicYear,'examen',e.id]))).map(b=>b.toString(16).padStart(2,'0')).join('');
    const names=examSubjects(state,e).map(s=>s.name);
    const desc=[`Convocatoria: ${EXAM_CALL_LABEL[e.call]}`,e.groups?.length?`Grupo(s): ${e.groups.join(', ')}`:'',e.oral?'Examen oral':'',!timed&&e.hourText&&e.hourText!=='*'?`Hora: ${e.hourText}`:'',!timed?'Hora y aula por confirmar en el calendario de exámenes':'',names.length>1?`Asignaturas: ${names.join('; ')}`:'','BORRADOR SIN APROBACIÓN INSTITUCIONAL'].filter(Boolean).join(' | ');
    lines.push('BEGIN:VEVENT',`UID:${uid}@educ.ulpgc.es`,`DTSTAMP:${dtStamp}`,
      ...(timed?[`DTSTART;TZID=Atlantic/Canary:${icsHourStamp(day,e.startHour!)}`,`DTEND;TZID=Atlantic/Canary:${icsHourStamp(day,e.endHour!)}`]:[`DTSTART;VALUE=DATE:${icsDayStamp(day)}`,`DTEND;VALUE=DATE:${icsDayStamp(new Date(day.getTime()+86400000))}`]),
      'STATUS:TENTATIVE',`SUMMARY:${escapeIcsText(`EXAMEN${e.oral?' ORAL':''}: ${e.subjectName}`)}`,`LOCATION:${escapeIcsText(e.room??'')}`,`DESCRIPTION:${escapeIcsText(desc)}`,'END:VEVENT');
  });
  return lines;
}

/** Calendario solo de exámenes de un curso, de un docente o de una titulación entera. */
export function buildExamsIcsContent(state:AppState,filter:{type:'course'|'professor'|'degree';id:string}):string{
  const exams=(state.config.exams??[]).filter(e=>filter.type==='degree'?e.degreeId===filter.id:filter.type==='course'?e.courseIds.includes(filter.id):examInvolvesProfessor(state,e,filter.id));
  const stamp=`${new Date().toISOString().replace(/[-:]/g,'').split('.')[0]}Z`;
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ULPGC eDUC//Gestor Horario//ES','CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcsText(`BORRADOR Exámenes ${state.config.facultyAcronym} ${state.config.academicYear}`)}`,'X-WR-TIMEZONE:Atlantic/Canary','X-EDUC-STATUS:BORRADOR-SIN-APROBACION',
    'BEGIN:VTIMEZONE','TZID:Atlantic/Canary',
    'BEGIN:DAYLIGHT','DTSTART;VALUE=DATE-TIME:19960331T010000','TZOFFSETFROM:+0000','TZOFFSETTO:+0100','TZNAME:WEST','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','END:DAYLIGHT',
    'BEGIN:STANDARD','DTSTART;VALUE=DATE-TIME:19961027T020000','TZOFFSETFROM:+0100','TZOFFSETTO:+0000','TZNAME:WET','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','END:STANDARD','END:VTIMEZONE',
    ...examEventLines(state,exams,stamp),'END:VCALENDAR'];
  return lines.map(foldIcsLine).join('\r\n')+'\r\n';
}

/** Excel del calendario de exámenes: una hoja por convocatoria. */
export function buildExamsWorkbook(state:AppState,filter:ExamDocFilter){
  const doc=buildExamDocument(state,filter);
  if(!doc.total)throw new Error('No hay exámenes con esa selección.');
  const line=(text:string):Row=>[{...strCell(text),fontWeight:'bold' as const}];
  return doc.calls.map(c=>({
    sheet:c.title.replace(/[\\/?*[\]:]/g,' ').slice(0,31),
    data:[
      line(`Calendario de exámenes ${state.config.academicYear} · ${doc.degree}${doc.scope?` · ${doc.scope}`:''}`),
      line(`${c.title}${c.window?` · ${c.window}`:''}`),
      line('BORRADOR DE TRABAJO, SIN APROBACIÓN INSTITUCIONAL'),
      makeHeaderRow(['Curso','Fecha','Día','Hora','Código','Asignatura','Grupos','Aula','Oral']),
      ...c.years.flatMap(y=>y.rows.flatMap(r=>r.parts.map((x):Row=>[y.title,r.date,r.day,r.hour,r.code,r.subject,x.groups,x.room||'Por confirmar',r.oral?'Sí':'No'].map(strCell)))),
    ],
    columns:[{width:11},{width:12},{width:11},{width:18},{width:10},{width:58},{width:22},{width:18},{width:7}],
  }));
}
export async function exportExamsExcel(state:AppState,filter:ExamDocFilter):Promise<void>{
  const sheets=buildExamsWorkbook(state,filter);
  const label=filter.courseId?state.courses.find(c=>c.id===filter.courseId)?.fullTitle:state.degrees.find(d=>d.id===filter.degreeId)?.shortName;
  const safe=(label??filter.degreeId).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
  triggerDownload(await writeXlsxFile(sheets).toBlob(),`borrador_examenes_${safe}.xlsx`);
}

export function exportExamsIcs(state:AppState,filter:{type:'course'|'professor'|'degree';id:string}):void{
  if(!(state.config.exams??[]).length)throw new Error('No hay exámenes en el calendario.');
  const label=filter.type==='degree'?state.degrees.find(d=>d.id===filter.id)?.shortName:filter.type==='course'?state.courses.find(c=>c.id===filter.id)?.fullTitle:state.professors.find(p=>p.id===filter.id)?.name;
  const safe=(label??filter.id).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
  triggerDownload(new Blob([buildExamsIcsContent(state,filter)],{type:'text/calendar;charset=utf-8;'}),`borrador_examenes_${safe}.ics`);
}

export function exportIcsCalendar(
  state: AppState,
  semesterId: SemesterId,
  filter: { type: 'course' | 'professor'; id: string }
): void {
  const publication=assessPublication(state,[semesterId]);
  if(!publication.canDistributeSchedule)throw new Error(publication.reason);
  const courseMap = new Map(state.courses.map((c) => [c.id, c]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const icsContent = buildIcsCalendarContent(state, semesterId, filter);

  const label =
    filter.type === 'course'
      ? (courseMap.get(filter.id)?.fullTitle ?? filter.id)
      : (profMap.get(filter.id)?.name ?? filter.id);
  const safeName = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8;' });
  triggerDownload(blob, `borrador_horario_${safeName}_${semesterId}.ics`);
}

// =========================================================================
// EXPORTABLE TECHNICAL & ACADEMIC AUDIT REPORTS (EXCEL + PRINTABLE HTML)
// =========================================================================
export function buildAuditExcelWorkbook(state:AppState,semesterId:SemesterId) {
  const publication=assessPublication(state,[semesterId]);
  const independent=validateScheduleIndependently(state,semesterId);
  const conflicts = detectConflicts(state, semesterId);
  const metrics = computeScheduleMetrics(state, semesterId);
  const semSessions = state.sessions.filter((s) => s.semesterId === semesterId);
  const maxRoomHours = state.config.activeDays.length * state.config.timeSlots.reduce((n,t)=>n+t.endHour-t.startHour,0);
  const errors = conflicts.filter((c) => c.severity === 'error');
  const warnings = conflicts.filter((c) => c.severity === 'warning');

  const summarySheet: Row[] = [
    makeHeaderRow(['Indicador_CB_CTT', 'Valor']),
    [strCell('Estado documental'),strCell(publication.label)],[strCell('Controles'),strCell(publication.status)],[strCell('Detalle'),strCell(publication.reason)],
    [strCell('Incidencias'),numCell(independent.violations.length)],
    ...publication.details.flatMap(d=>[
      [strCell('Ofertas sin requisito de periodo vigente'),numCell(d.missingOffers)],
      [strCell('Combinaciones de oferta/periodo observadas sin requisito'),numCell(d.observedWithoutRequirements)],
      [strCell('Ocupación física teórica de aulas (minutos acumulados)'),numCell(d.roomOccupiedMinutes)],
      [strCell('Minutos acumulados de registros lógicos'),numCell(d.logicalSessionMinutes)],
      [strCell('Turnos grupo-semana evaluados / excluidos'),strCell(`${d.assessedGroupShifts} / ${d.excludedGroupShifts}`)],
      [strCell('Minutos de huecos (subconjunto evaluable)'),numCell(d.gapMinutes)],
      [strCell('Cambios de edificio (subconjunto evaluable)'),numCell(d.buildingSwitches)],
      [strCell('Cobertura y restricciones no evaluables'),strCell(JSON.stringify(d))],
    ]),
    [strCell('Facultad'), strCell(`${state.config.facultyName} (${state.config.facultyAcronym})`)],
    [strCell('Curso académico'), strCell(state.config.academicYear)],
    [strCell('Semestre auditado'), strCell(`${semesterId} — ${state.config.semesters[semesterId].name}`)],
    [strCell('Titulaciones'), numCell(state.degrees.length)],
    [strCell('Cursos / grupos'), numCell(state.courses.length)],
    [strCell('Aulas totales'), numCell(state.rooms.length)],
    [strCell('Docentes totales'), numCell(state.professors.length)],
    [strCell('Bloques físicos semanales'), numCell(deduplicateSharedSessions(semSessions).length)],
    [strCell('Errores críticos (solapamientos / restricciones duras)'), numCell(errors.length)],
    [strCell('Avisos (sobrecarga, pendientes)'), numCell(warnings.length)],
    [strCell('Huecos alumnado (Mañana, métrica heredada)'), numCell(metrics.morningStudentGaps ?? metrics.studentGaps)],
    [strCell('Huecos alumnado (Tarde, métrica heredada)'), numCell(metrics.afternoonStudentGaps ?? 0)],
    [strCell('Cambios edificio alumnado (Obelisco <-> FCEDU)'), numCell(metrics.studentBuildingSwitches)],
    [strCell('Cambios edificio docentes'), numCell(metrics.profBuildingSwitches)],
    [strCell('Asignaturas con aulas inestables'), numCell(metrics.roomInstabilityCount)],
    [strCell('Docentes con sobrecarga semanal'), numCell(metrics.overloadedProfessors ?? 0)],
    [strCell('Franjas preferentes docentes cumplidas'), numCell(metrics.preferredSlotsHit)],
    [strCell('Penalización compuesta CB-CTT'), numCell(metrics.objectivePenalty)],
  ];

  const conflictsSheet: Row[] = [
    makeHeaderRow(['Severidad', 'Tipo', 'Semestre', 'Dia', 'Franja', 'Titulo', 'Detalle']),
    ...(conflicts.length > 0
      ? conflicts.map((c) => [
          strCell(c.severity === 'error' ? 'ERROR' : 'AVISO'),
          strCell(c.type),
          strCell(c.semesterId),
          strCell(c.day ? DAY_LABELS[c.day] : ''),
          strCell(c.slotId ?? ''),
          strCell(c.title),
          strCell(c.detail),
        ])
      : [[strCell('OK'), strCell('none'), strCell(semesterId), strCell(''), strCell(''), strCell('Sin incidencias detectadas'), strCell('0 errores y 0 avisos en el semestre.')]]),
  ];

  const byRoom = new Map<string, ScheduledSession[]>();
  const byProf = new Map<string, ScheduledSession[]>();
  for (const s of semSessions) {
    const rl = byRoom.get(s.roomId) ?? [];
    rl.push(s);
    byRoom.set(s.roomId, rl);
    if (s.professorId) {
      const pl = byProf.get(s.professorId) ?? [];
      pl.push(s);
      byProf.set(s.professorId, pl);
    }
  }

  const roomHoursMap = getRoomSemesterHoursMap(state, semesterId);
  const roomsSheet: Row[] = [
    makeHeaderRow(['Aula', 'Edificio', 'Tipo', 'Capacidad', 'Horas_Semanales', 'Ocupacion_Pct']),
    ...state.rooms
      .map((r) => {
        const hrs = roomHoursMap.get(r.id) ?? 0;
        const pct = maxRoomHours > 0 ? Math.round((hrs / maxRoomHours) * 100) : 0;
        return { r, hrs, pct };
      })
      .sort((a, b) => b.hrs - a.hrs)
      .map(({ r, hrs, pct }) => [
        strCell(r.name),
        strCell(r.building),
        strCell(ROOM_TYPE_LABELS[r.type]),
        r.capacity ? numCell(r.capacity) : strCell(''),
        numCell(hrs),
        numCell(pct),
      ]),
  ];

  const profHoursMap = getProfessorSemesterHoursMap(state, semesterId);
  const profsSheet: Row[] = [
    makeHeaderRow(['Docente', 'Departamento', 'Horas_Asignadas', 'Max_Semanal', 'Uso_Pct', 'Estado']),
    ...state.professors
      .map((p) => {
        const hrs = profHoursMap.get(p.id) ?? 0;
        const pct = p.maxWeeklyHours > 0 ? Math.round((hrs / p.maxWeeklyHours) * 100) : 0;
        return { p, hrs, pct };
      })
      .sort((a, b) => b.pct - a.pct || b.hrs - a.hrs)
      .map(({ p, hrs, pct }) => [
        strCell(p.name),
        strCell(p.department),
        numCell(hrs),
        numCell(p.maxWeeklyHours),
        numCell(pct),
        strCell(pct > 100 ? 'SOBRECARGA' : pct >= 85 ? 'ALTA' : 'EQUILIBRADA'),
      ]),
  ];

  return [
    { sheet: 'Resumen_CB_CTT', data: summarySheet, columns: [{ width: 46 }, { width: 32 }] },
    {sheet:'Control_independiente',data:[makeHeaderRow(['Código','Sesiones','Detalle']),...independent.violations.map(v=>[strCell(v.code),strCell(v.sessionIds.join(', ')),strCell(v.detail)])],columns:[{width:26},{width:35},{width:80}]},
    {
      sheet: 'Incidencias',
      data: conflictsSheet,
      columns: [{ width: 10 }, { width: 22 }, { width: 10 }, { width: 12 }, { width: 10 }, { width: 34 }, { width: 60 }],
    },
    {
      sheet: 'Ocupacion_Aulas',
      data: roomsSheet,
      columns: [{ width: 24 }, { width: 28 }, { width: 18 }, { width: 12 }, { width: 16 }, { width: 15 }],
    },
    {
      sheet: 'Carga_Docente',
      data: profsSheet,
      columns: [{ width: 32 }, { width: 34 }, { width: 16 }, { width: 14 }, { width: 12 }, { width: 16 }],
    },
  ];
}
export async function exportAuditReportExcel(state:AppState,semesterId:SemesterId):Promise<void>{
  const safeYear=state.config.academicYear.replace(/[^0-9a-zA-Z-_]/g,'_');
  const blob=await writeXlsxFile(buildAuditExcelWorkbook(state,semesterId)).toBlob();
  triggerDownload(blob,`auditoria_horarios_educ_${semesterId}_${safeYear}.xlsx`);
}

export function exportAuditReportHtml(state: AppState, semesterId: SemesterId): void {
  const esc=escapeHtml;
  const publication=assessPublication(state,[semesterId]);

  const conflicts = detectConflicts(state, semesterId);
  const independent = validateScheduleIndependently(state,semesterId);
  const metrics = computeScheduleMetrics(state, semesterId);
  const semSessions = state.sessions.filter((s) => s.semesterId === semesterId);
  const errors = conflicts.filter((c) => c.severity === 'error');
  const warnings = conflicts.filter((c) => c.severity === 'warning');
  const maxRoomHours = state.config.activeDays.length * state.config.timeSlots.reduce((n,t)=>n+t.endHour-t.startHour,0);

  const byRoom = new Map<string, ScheduledSession[]>();
  const byProf = new Map<string, ScheduledSession[]>();
  for (const s of semSessions) {
    const rl = byRoom.get(s.roomId) ?? [];
    rl.push(s);
    byRoom.set(s.roomId, rl);
    if (s.professorId) {
      const pl = byProf.get(s.professorId) ?? [];
      pl.push(s);
      byProf.set(s.professorId, pl);
    }
  }

  const roomHoursMap = getRoomSemesterHoursMap(state, semesterId);
  const topRooms = state.rooms
    .map((r) => {
      const hrs = roomHoursMap.get(r.id) ?? 0;
      const pct = maxRoomHours > 0 ? Math.round((hrs / maxRoomHours) * 100) : 0;
      return { r, hrs, pct };
    })
    .sort((a, b) => b.hrs - a.hrs)
    .slice(0, 15);

  const profHoursMap = getProfessorSemesterHoursMap(state, semesterId);
  const topProfs = state.professors
    .map((p) => {
      const hrs = profHoursMap.get(p.id) ?? 0;
      const pct = p.maxWeeklyHours > 0 ? Math.round((hrs / p.maxWeeklyHours) * 100) : 0;
      return { p, hrs, pct };
    })
    .sort((a, b) => b.pct - a.pct || b.hrs - a.hrs)
    .slice(0, 15);

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" />
  <title>Informe de Auditoría Horaria · ${esc(state.config.facultyAcronym)} ${esc(semesterId)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 32px auto; max-width: 920px; padding: 0 20px; line-height: 1.5; }
    header { border-bottom: 2px solid #005A8C; padding-bottom: 14px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    h1 { font-size: 20px; margin: 0; color: #005A8C; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; margin: 28px 0 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .meta { font-size: 12px; color: #475569; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
    .kpi-label { font-size: 11px; color: #64748b; }
    .kpi-val { font-size: 20px; font-weight: 700; font-family: ui-monospace, SFMono-Regular, monospace; margin-top: 2px; }
    .ok { color: #15803d; } .err { color: #b91c1c; } .warn { color: #b45309; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
    th { background: #f8fafc; font-weight: 600; }
    .num { text-align: right; font-family: ui-monospace, SFMono-Regular, monospace; }
    @media print { body { margin: 12mm; } .no-print { display: none; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>INFORME DE AUDITORÍA ACADÉMICA Y TÉCNICA (CB-CTT)</h1>
      <div class="meta">${esc(state.config.universityName)} · ${esc(state.config.facultyName)}</div>
      <div class="meta">Curso ${esc(state.config.academicYear)} · ${esc(state.config.semesters[semesterId].name)} (${esc(state.config.semesters[semesterId].dateRange)})</div>
    </div>
    <div class="meta" style="text-align:right">
      Generado: ${esc(new Date().toLocaleString('es-ES'))}<br/>
      <span class="no-print">Para imprimir este informe diagnóstico, utilice el menú del navegador.</span>
    </div>
  </header>

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Errores críticos</div><div class="kpi-val ${errors.length === 0 ? 'ok' : 'err'}">${errors.length}</div></div>
    <div class="kpi"><div class="kpi-label">Avisos activos</div><div class="kpi-val ${warnings.length === 0 ? 'ok' : 'warn'}">${warnings.length}</div></div>
    <div class="kpi"><div class="kpi-label">Huecos Mañana / Tarde (métrica heredada)</div><div class="kpi-val">${metrics.morningStudentGaps ?? metrics.studentGaps} / ${metrics.afternoonStudentGaps ?? 0}</div></div>
    <div class="kpi"><div class="kpi-label">Penalización CB-CTT</div><div class="kpi-val">${metrics.objectivePenalty}</div></div>
  </div>

  <p><strong>BORRADOR — SIN APROBACIÓN INSTITUCIONAL.</strong> ${esc(publication.reason)} Incidencias: ${independent.violations.length}; clases sin docente asignado: ${independent.unassignedProfessorSessions}.</p>
  ${independent.violations.length?`<details open><summary>Incidencias</summary><ul>${independent.violations.map(v=>`<li>${esc(v.code)}: ${esc(v.detail)}</li>`).join('')}</ul></details>`:''}
  ${publication.details.map(d=>`<h2>Calidad semanal y cobertura documental (R07)</h2><p>Ocupación física teórica: ${esc(d.roomOccupiedMinutes)} minutos acumulados; registros lógicos: ${esc(d.logicalSessionMinutes)} minutos. Turnos evaluados: ${esc(d.assessedGroupShifts)}; excluidos: ${esc(d.excludedGroupShifts)}. Huecos del subconjunto evaluable: ${esc(d.gapMinutes)} minutos. Cambios de edificio del subconjunto: ${esc(d.buildingSwitches)}. Ofertas sin requisito de periodo vigente: ${esc(d.missingOffers)}; combinaciones observadas sin requisito: ${esc(d.observedWithoutRequirements)}. No descuenta festivos ni acredita asistencia real.</p>`).join('')}
  <h2>1. Resumen de calidad y restricciones (métricas heredadas)</h2>
  <table>
    <tbody>
      <tr><td>Titulaciones / Cursos / Aulas / Docentes</td><td class="num">${state.degrees.length} / ${state.courses.length} / ${state.rooms.length} / ${state.professors.length}</td></tr>
      <tr><td>Bloques físicos semanales programados</td><td class="num">${deduplicateSharedSessions(semSessions).length}</td></tr>
      <tr><td>Cambios de edificio consecutivos (Alumnado / Profesorado)</td><td class="num">${metrics.studentBuildingSwitches} / ${metrics.profBuildingSwitches}</td></tr>
      <tr><td>Asignaturas con aulas inestables</td><td class="num">${metrics.roomInstabilityCount}</td></tr>
      <tr><td>Docentes por encima del límite semanal</td><td class="num">${metrics.overloadedProfessors ?? 0}</td></tr>
      <tr><td>Franjas preferentes del profesorado respetadas</td><td class="num">${metrics.preferredSlotsHit}</td></tr>
    </tbody>
  </table>

  <h2>2. Incidencias detectadas (${conflicts.length})</h2>
  ${
    conflicts.length === 0
      ? '<p class="ok"><strong>0 errores y 0 avisos:</strong> No se han detectado incidencias en las comprobaciones ejecutadas; no equivale a aprobación institucional.</p>'
      : `<table><thead><tr><th>Severidad</th><th>Franja</th><th>Incidencia</th><th>Detalle</th></tr></thead><tbody>${conflicts
          .map(
            (c) =>
              `<tr><td><strong>${c.severity === 'error' ? 'ERROR' : 'AVISO'}</strong></td><td>${esc(c.day ? `${DAY_LABELS[c.day]} ${c.slotId ?? ''}` : c.semesterId)}</td><td>${esc(c.title)}</td><td>${esc(c.detail)}</td></tr>`
          )
          .join('')}</tbody></table>`
  }

  <h2>3. Ocupación de aulas (estimación heredada, Top 15)</h2>
  <table>
    <thead><tr><th>Aula</th><th>Edificio</th><th>Tipo</th><th class="num">Capacidad</th><th class="num">Horas/sem</th><th class="num">Ocupación</th></tr></thead>
    <tbody>
      ${topRooms
        .map(
          ({ r, hrs, pct }) =>
            `<tr><td>${esc(r.name)}</td><td>${esc(r.building)}</td><td>${esc(ROOM_TYPE_LABELS[r.type])}</td><td class="num">${esc(r.capacity||'')}</td><td class="num">${hrs} h</td><td class="num">${pct}%</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <h2>4. Carga docente más alta (Top 15)</h2>
  ${
    topProfs.length === 0
      ? '<p class="meta">No hay docentes registrados en el catálogo. Cuando se añadan docentes reales desde el catálogo o Excel aparecerán aquí sus horas semanales.</p>'
      : `<table>
    <thead><tr><th>Docente</th><th>Departamento</th><th class="num">Asignadas</th><th class="num">Máximo</th><th class="num">Uso</th></tr></thead>
    <tbody>
      ${topProfs
        .map(
          ({ p, hrs, pct }) =>
            `<tr><td>${esc(p.name)}</td><td>${esc(p.department)}</td><td class="num">${hrs} h</td><td class="num">${esc(p.maxWeeklyHours)} h</td><td class="num">${pct}%</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
  }
</body>
</html>`;

  const safeYear = state.config.academicYear.replace(/[^0-9a-zA-Z-_]/g, '_');
  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  triggerDownload(blob, `informe_auditoria_educ_${semesterId}_${safeYear}.html`);
}

export function exportJsonBackup(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerDownload(blob, `respaldo_horarios_educ_${state.config.academicYear}.json`);
}

export function validateImportedJsonState(raw: unknown): {
  valid: boolean;
  data?: AppState;
  error?: string;
} {
  return validateState(raw);
}
