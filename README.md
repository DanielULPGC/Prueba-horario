# Gestor Horario eDUC

Aplicación web para preparar los horarios de las titulaciones de la Facultad de Ciencias de la Educación (ULPGC): generación de propuestas, control de solapamientos y aforos, incidencias y reservas, e intercambio con Excel.

Publicada en <https://danielulpgc.github.io/Prueba-horario/>.

> Las propuestas que genera son borradores. Deben revisarse antes de difundirlas.

## Uso básico

1. En **Inicio**, elija semestre y grupo y pulse **Ver horario**.
2. Para modificarlo con Excel, vaya a **Excel y respaldo**: elija el grupo, descargue su cuadrante, edítelo y súbalo.
3. Antes de difundir, revise **Conflictos** y genere el **Documento PDF**.

## Dónde se guardan los datos

Los datos se guardan en el navegador de cada equipo, no en un servidor. No se comparten entre equipos y pueden perderse si se borran los datos de navegación. Descargue copias de respaldo desde **Excel y respaldo**.

La página carga tipografías desde Google Fonts.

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
