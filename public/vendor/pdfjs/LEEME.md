# pdf.js (Mozilla) — copia sin modificar

- Paquete: `pdfjs-dist@6.5.438`, compilación `legacy/build` (para navegadores más antiguos).
- Licencia: Apache-2.0 (fichero `LICENSE`).
- Origen: registro npm. Integridad del paquete (sha512, coincide con la del registro):
  `sha512-vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA==`
- Solo se incluyen los dos ficheros que el navegador necesita. No se incorpora `@napi-rs/canvas`
  (dependencia opcional solo para Node) ni ningún script de instalación.
- Uso: se carga bajo demanda, solo cuando la persona elige un PDF en «Calendario».
  Todo ocurre en el navegador: el PDF no se envía a ningún servidor.
- Las huellas SHA-256 están en `SHA256SUMS` y las comprueba la suite de pruebas.
- Para actualizar: descargar el paquete nuevo, auditarlo, sustituir los dos ficheros y las huellas.
