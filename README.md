# Gestor Horario eDUC

Aplicación web para preparar los horarios de las titulaciones de la Facultad de Ciencias de la Educación (ULPGC): generación de propuestas, control de solapamientos, incidencias y reservas, e intercambio con Excel.

Publicada en <https://danielulpgc.github.io/Prueba-horario/>.

> Las propuestas que genera son borradores. Deben revisarse antes de difundirlas.

No gestiona matrículas. La capacidad de cada aula es un dato opcional que solo se muestra y se comprueba en las reservas si alguien lo anota en **Aulas**.

## Uso básico

1. En **Inicio**, elija semestre y grupo y pulse **Ver horario**.
2. Para modificarlo con Excel, vaya a **Excel y respaldo**: elija el grupo, descargue su cuadrante, edítelo y súbalo.
3. Antes de difundir, revise **Conflictos** y genere el **Documento PDF**.

## Dónde se guardan los datos

Los datos se guardan en el navegador de cada equipo, no en un servidor. No se comparten entre equipos y pueden perderse si se borran los datos de navegación. Descargue una **copia completa** (horario, incidencias, reservas, versiones y escenarios) desde Inicio o desde **Excel y respaldo**, donde también se restaura.

## Curso nuevo

En Inicio, **Preparar un curso nuevo** guarda el horario actual como versión, cambia el año y las fechas de los semestres y elimina incidencias, reservas y festivos del curso anterior. Las fechas propuestas son orientativas: confírmelas con el calendario oficial.

## Calendario

En **Calendario** se indican el inicio y el fin de cada semestre y los festivos. Con eso se numeran las 15 semanas lectivas (una semana entera sin clase no cuenta), se calculan las fechas de los periodos y se genera el archivo .ics. Las notas libres que citan fechas no se recalculan: la pantalla las enumera para revisarlas a mano.

El inicio indica la semana lectiva en curso y el próximo día sin clase; las semanas muestran sus fechas en Incidencias, Reservas e Indicadores. En el móvil, el Cuadrante enseña un día cada vez.

La tipografía (Plus Jakarta Sans, licencia OFL) está en `public/vendor/plus-jakarta-sans`: la página no pide nada a servidores de terceros.

## Desarrollo

Requiere Node 22 y Bun 1.4.4.

```bash
bun install --frozen-lockfile
bun run dev      # servidor local en el puerto 3000
bun run lint     # comprobación de tipos
bun run test     # pruebas de regresión
bun run build    # compilación en dist/
```

## Publicación

Cada cambio en la rama `main` se comprueba, se compila y se publica en GitHub Pages mediante GitHub Actions.
