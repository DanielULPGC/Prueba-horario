/** Manual de uso dentro de la aplicación. **Texto** marca negrita; «texto» cita un rótulo de la pantalla y una prueba comprueba que existe. */
export type HelpTarget = 'home' | 'pending' | 'timetable' | 'professors' | 'calendar' | 'exams' | 'pdf' | 'data' | 'incidents' | 'subjects';
export type HelpBlock =
  | { p: string }
  | { h: string }
  | { ul: string[] }
  | { ol: string[] }
  | { head: string[]; rows: string[][] };
export interface HelpSection { id: string; title: string; go?: { target: HelpTarget; label: string }; blocks: HelpBlock[] }

export const HELP: HelpSection[] = [
  {
    id: 'empezar', title: 'Antes de empezar', go: { target: 'data', label: 'Abrir Excel y respaldo' },
    blocks: [
      { p: '**Los datos se guardan solo en este navegador.** No hay servidor ni cuenta. De ahí salen tres reglas:' },
      { ul: [
        '**Descargue una copia completa al terminar cada sesión importante.** Si se borran los datos de navegación, se pierde lo que no esté en una copia.',
        '**Trabaje en una sola pestaña.** Si abre dos, la segunda no guarda y el pie del menú indica «Cambios sin guardar».',
        '**Para pasar el trabajo a otra persona, envíele la copia.** Ella la abre con «Restaurar una copia». Dos personas no pueden editar a la vez el mismo horario.',
      ] },
      { p: 'Todo lo que genera la aplicación es un **borrador de trabajo**: no sustituye a la aprobación de la Facultad.' },
    ],
  },
  {
    id: 'curso', title: 'Preparar un curso, paso a paso', go: { target: 'pending', label: 'Abrir Pendientes' },
    blocks: [
      { p: '«Pendientes» calcula sola qué falta. Este es el orden recomendado:' },
      { ol: [
        '**Curso nuevo.** En Inicio, pulse «Preparar un curso nuevo» y escriba el año y las fechas. El horario actual se guarda como versión y sirve de punto de partida. Se quitan incidencias, reservas, festivos y exámenes.',
        '**Fechas.** En Calendario, suba el PDF oficial de la ULPGC y añada a mano los festivos.',
        '**Horario.** Ajuste el del curso anterior en Cuadrante, con Excel o con «Generar horario».',
        '**Profesorado.** En Docentes, suba los listados oficiales o los Word de equipo docente.',
        '**Conflictos.** Revise la sección hasta que no queden errores.',
        '**Exámenes.** Impórtelos de los PDF o créelos en la aplicación.',
        '**Copia y documentos.** Descargue la copia completa y, después, los PDF.',
      ] },
      { p: 'Ningún paso pendiente impide exportar.' },
    ],
  },
  {
    id: 'horario', title: 'Horario de clases', go: { target: 'timetable', label: 'Abrir Cuadrante' },
    blocks: [
      { h: 'Ver un horario' },
      { p: 'En Inicio, elija semestre y grupo y pulse «Ver horario». En Cuadrante puede cambiar la vista a «Por curso», «Por aula» o «Por docente». Con Ctrl+K se abre el buscador.' },
      { h: 'Cambiar una clase' },
      { ul: [
        '**Añadir:** pulse una celda vacía, elija asignatura, franja y aula, y guarde. Se sugiere el mejor hueco libre.',
        '**Modificar o eliminar:** pulse la clase para abrir su ficha.',
        '**Mover:** arrástrela a otra celda, o use «Asistente de reubicación» para cambiar aula, franja o intercambiar dos clases.',
        '**Fijar:** pulse el candado de la clase. Así no se mueve al generar propuestas.',
      ] },
      { p: 'Las clases compartidas entre grupos se cambian juntas. Al eliminar una, la ficha indica en cuántos grupos se borra.' },
      { h: 'Cambiarlo con Excel' },
      { ol: [
        'En «Excel y respaldo», elija grupo y semestre.',
        'Pulse «Descargar cuadrante del grupo» y edite el archivo.',
        'Súbalo con «Subir archivo Excel o CSV».',
        'Revise qué entra, qué sale y qué conflictos aparecen antes de aplicarlo.',
      ] },
      { h: 'Generar una propuesta' },
      { p: 'Pulse «Generar horario», elija el ámbito, el semestre y la prioridad, y después «Calcular propuesta». **Nada cambia hasta que la acepte.**' },
      { h: 'Cambios de una sola semana' },
      { p: 'Use «Incidencias» para suspensiones, sustituciones, cambios puntuales y recuperaciones: el horario ordinario no se modifica. En «Reservas» se anotan reuniones, tribunales o mantenimiento, y el generador respeta esos espacios. No sustituye al sistema de reservas de la Universidad.' },
    ],
  },
  {
    id: 'profesorado', title: 'Profesorado', go: { target: 'professors', label: 'Abrir Docentes' },
    blocks: [
      { p: 'En Docentes, pulse «Subir listado de profesorado». Puede elegir varios archivos a la vez. Verá una vista previa y **nada cambia hasta pulsar Importar**.' },
      { head: ['Archivo', 'Cuándo usarlo', 'Qué debe llevar'], rows: [
        ['Listado oficial (.xls)', 'Hay listado por grupo y asignatura', 'El archivo tal como se descarga'],
        ['Word de equipo docente (.docx)', 'Cada curso tiene su documento', 'Plan, grupo y la tabla Asignatura, Créditos, Semestre y Profesorado'],
        ['Word con otra tabla (.docx)', 'Se ha preparado a mano', 'Encabezado con código, asignatura, grupo, semestre y docente'],
        ['Plantilla (.xlsx)', 'No hay ningún listado', 'Se descarga en «Sin listado oficial: rellenar la plantilla»'],
      ] },
      { ul: [
        '**En los Word,** conserve el nombre del archivo y escriba el grupo con su letra, por ejemplo 2.º C. El texto fuera de las tablas no se lee.',
        '**Si falta un nombre,** la fila se omite sin error y no borra a quien ya estuviera asignado.',
        '**Asignatura compartida:** en la plantilla, repita la fila o separe los nombres con una barra (/).',
        '**Corregir un docente:** en Asignaturas, abra la asignatura y use «Corregir quién la imparte».',
        '**Lote equivocado:** pulse «Deshacer». Si ya recargó la página, «Quitar todo el profesorado» permite empezar de nuevo sin tocar el horario.',
      ] },
    ],
  },
  {
    id: 'calendario', title: 'Calendario académico', go: { target: 'calendar', label: 'Abrir Calendario' },
    blocks: [
      { ol: [
        'Pulse «Subir el calendario oficial (PDF)». Se leen las fechas de cada semestre y las vacaciones.',
        'Revise los cambios y aplíquelos. También puede escribir las fechas a mano y pulsar «Guardar fechas».',
        '**Añada a mano los festivos del BOE y del BOC:** no vienen en el PDF de la ULPGC.',
        'Si aparece «Actualizar fechas», pulse antes «Ver los cambios antes de aplicarlos». Ajusta los periodos de las clases al calendario nuevo.',
      ] },
      { p: 'Una semana entera sin clase no cuenta como lectiva.' },
      { p: '**Cambiar un solo día.** En «Cambios puntuales de una asignatura» puede cancelar o trasladar una fecha. El cambio sale en el archivo .ics, pero el horario semanal no varía, y no se comprueba si el día nuevo coincide con otras clases.' },
    ],
  },
  {
    id: 'examenes', title: 'Exámenes', go: { target: 'exams', label: 'Abrir Exámenes' },
    blocks: [
      { h: 'Importar los PDF de la Facultad' },
      { ol: [
        'Pulse «Subir calendarios de exámenes (PDF)» y elija uno por titulación.',
        'Abra «Revisar los exámenes dudosos o sin asignatura». Los dudosos no se importan si no los marca.',
        'Pulse el botón de importar.',
      ] },
      { p: '**Volver a importar una titulación sustituye todos sus exámenes,** también los creados a mano. Se avisa antes de cuántos son.' },
      { h: 'Crear y mover exámenes' },
      { ol: [
        'Elija titulación y convocatoria, y escriba sus fechas en «Desde» y «Hasta».',
        'Pulse el signo + del día que quiera y complete asignatura, hora y aula.',
        'Para cambiar un examen, púlselo en el calendario.',
      ] },
      { p: 'Las casillas del formulario deciden si se crea un aula por grupo y si el cambio alcanza a los demás grupos y a la titulación que comparte la clase. Eliminar un examen no borra el de los demás.' },
      { h: 'Proponer fechas' },
      { p: 'Abra «Proponer fechas automáticamente», indique horas, duración y días libres, y pulse «Calcular propuesta». Solo coloca las asignaturas que aún no tienen examen. Si dos titulaciones comparten clase, reciben el mismo examen, salvo que elija «Examen aparte».' },
      { p: '**Compruebe siempre las aulas.** La aplicación no conoce el aforo ni las matrículas.' },
    ],
  },
  {
    id: 'exportar', title: 'Exportar y compartir', go: { target: 'pdf', label: 'Abrir Documento PDF' },
    blocks: [
      { head: ['Quiero…', 'Dónde', 'Formato'], rows: [
        ['Publicar el horario de una titulación', 'Documento PDF, «Por titulación / curso»', 'PDF'],
        ['El cartel de un aula', 'Documento PDF, «Por aula (cartelería)»', 'PDF'],
        ['El horario en el calendario del móvil', 'Excel y respaldo, «Exportar calendario semanal (.ics)»', '.ics'],
        ['Trabajar los datos en una hoja de cálculo', 'Excel y respaldo, «Exportar Excel (.xlsx)»', '.xlsx o .csv'],
        ['El calendario de exámenes', 'Exámenes, «Documento de exámenes (PDF y Excel)»', 'PDF, .xlsx o .ics'],
      ] },
      { p: 'Para obtener un PDF, pulse el botón de imprimir y elija guardar como PDF en la ventana del navegador. Antes de difundir un horario, decida si marca «Incluir nombre de docente».' },
    ],
  },
  {
    id: 'copias', title: 'Deshacer, versiones y copias', go: { target: 'data', label: 'Abrir Excel y respaldo' },
    blocks: [
      { head: ['Herramienta', 'Qué recupera', 'Límite'], rows: [
        ['Deshacer (Ctrl+Z)', 'Los últimos cambios', '25 cambios, hasta recargar la página'],
        ['Versiones', 'Un horario anterior completo, con nombre', '12 versiones, en este navegador'],
        ['Copia completa', 'Horario, exámenes, incidencias, reservas, versiones y escenarios', 'Ninguno: es un archivo suyo'],
      ] },
      { p: 'Haga la copia con «Descargar copia completa» y recupérela con «Restaurar una copia». Si pasan 7 días con cambios sin copiar, la aplicación lo recuerda.' },
      { p: 'La copia puede contener nombres de docentes: guárdela en una ubicación institucional y no la publique.' },
    ],
  },
  {
    id: 'problemas', title: 'Problemas frecuentes',
    blocks: [
      { head: ['Qué ocurre', 'Qué hacer'], rows: [
        ['No se ve un cambio reciente o la página sale en blanco', 'Recargue con Ctrl+F5'],
        ['El pie indica «Cambios sin guardar»', 'Descargue una copia, cierre las otras pestañas, recargue y, si falta algo, restaure esa copia'],
        ['Un Word no importa una asignatura', 'Compruebe que existe en Asignaturas para ese grupo y con el mismo código'],
        ['No se reconoce el grupo', 'Escríbalo con su letra: 2.º C'],
        ['Un examen no está en el calendario', 'Compruebe titulación, convocatoria y filtro de curso'],
        ['Los datos no están en otro ordenador', 'Descargue la copia en el primero y restáurela en el segundo'],
      ] },
    ],
  },
  {
    id: 'limites', title: 'Lo que la aplicación no hace',
    blocks: [
      { ul: [
        'No gestiona matrículas ni calcula cuántos estudiantes hay por aula.',
        'No permite que varias personas editen a la vez.',
        'No reserva espacios en el sistema de la Universidad.',
        'No aprueba ni publica horarios: todos los documentos salen como borrador.',
      ] },
    ],
  },
];

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Texto completo de una sección, para buscar y para comprobar los rótulos citados. */
export const helpText = (s: HelpSection): string =>
  [s.title, ...s.blocks.flatMap((b) => ('p' in b ? [b.p] : 'h' in b ? [b.h] : 'ul' in b ? b.ul : 'ol' in b ? b.ol : [...b.head, ...b.rows.flat()]))].join('\n').replace(/\*\*/g, '');
/** Secciones que contienen todas las palabras buscadas, sin distinguir tildes ni mayúsculas. */
export function searchHelp(query: string): HelpSection[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return words.length ? HELP.filter((s) => { const t = plain(helpText(s)); return words.every((w) => t.includes(w)); }) : HELP;
}
