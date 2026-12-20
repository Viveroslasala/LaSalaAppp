# ViguerAPP · Puesta en marcha PRD · 04/01/2027

## Estado de revisión 20/12/2026

Candidato `release/viguerapp-prd-2027-01-04`, PR borrador #11. Base `prd/v1.0`.
Firebase compartido `la-sala-app-test`. Identidad y roles permanecen en
`/lasala-users-v1` y `/lasala-roles-v1`. Datos operativos en `/prd`.
La rama TEST es `test/v1.0`.

### Comprobaciones y cambios

- Comparación con TEST y PRD anterior. Se revisaron las referencias al host RTDB
  y las lecturas y escrituras construidas a partir de ellas. Se corrigieron la
  consulta de registros de riego y la galería QC, que todavía leían la raíz.
- El login del candidato exige `VIGUERAPP_ENV=prd` explícito antes de emitir
  un token. El verificador de API exige el claim `viguerappEnv=prd`, firma,
  proyecto y correspondencia del UID. La autorización consulta los roles vigentes.
- Se actualizaron pruebas antiguas de tareas para reflejar asignación nominal y
  las restricciones del gestor de tareas. Se mantuvieron las denegaciones para
  borrado y asignaciones incompatibles.
- Se corrigió la conservación del valor GS numérico cero de calle sin asignar.
  La prueba de sincronización usa una base en memoria y credenciales ficticias.
- Node, pruebas de aplicación y lib, 62 correctas. Pruebas sintéticas de
  migración de docs/firebase, 73 correctas. Python, 6 correctas. Sintaxis de
  scripts Python comprobada.
- Vercel, el preview del SHA b7b0265 estaba READY. La portada respondió 200,
  admin-catalog sin sesión 401, y las consultas QC sin parámetros 400. La
  comprobación del nuevo SHA queda registrada en el PR cuando termine su build.
- Variables presentes por nombre en preview y producción
  `FIREBASE_SERVICE_ACCOUNT_JSON`, `VIGUERAPP_ENV`. No figuran
  `GRAPH_QC_TENANT_ID`, `GRAPH_QC_CLIENT_ID`,
  `GRAPH_QC_CLIENT_SECRET` ni `CRON_SECRET`. Revisar también los
  interruptores `GRAPH_QC_UPLOAD_ENABLED`, `GRAPH_QC_NEW_LIBRARY_ENABLED`
  y `GRAPH_QC_PROBE_ENABLED`. No se inspeccionaron valores secretos.
  Los interruptores requieren decisión expresa según el circuito autorizado.

### Riesgos y pendientes

- No se han leído datos operativos reales. Falta validar sesiones y permisos
  efectivos de cada rol y revocación en un entorno de prueba autorizado.
- Las reglas RTDB desplegadas no se han verificado. Una regla permisiva en
  un ancestro se hereda en RTDB y puede anular el aislamiento de `/prd`.
  La configuración `database.rules.test.json` del repo es de TEST y contiene
  un comodín permisivo. Bloquear la puesta en marcha hasta disponer de una
  revisión de reglas efectivas y pruebas de denegación entre entornos, roles
  y acceso directo desde navegador. No se cambiaron reglas.
- Falta validar permisos Graph sobre ambas bibliotecas y la entrega de fotos
  con una muestra autorizada. Verificar el secreto del cron antes de habilitarlo.
- El importador PRD y su ZIP están en el equipo Windows indicado. No hay acceso
  a esa máquina desde este entorno. Los scripts del repo son TEST y se revisaron
  solo con mocks. El prototipo de migración de docs/firebase es sintético y no
  constituye un migrador operativo aprobado.
- La tarea PowerShell TEST descarga código de una rama mutable, usa copias
  .bak sobrescribibles y sesión interactiva. Revisar el instalador PRD local
  antes de ejecutarlo. No ejecutar el instalador TEST en PRD.
- La configuración vercel.json incluye cron de poda de auditoría. Verificar
  `CRON_SECRET`, política de retención y que la activación del cron quede
  incluida en la autorización de puesta en marcha.

## Secuencia de puesta en marcha

1. Revisar PR #11 y SHA exacto, build del preview y pruebas. Confirmar la rama
   de producción y el dominio de Vercel. Mantener el candidato sin promover
   hasta aceptación explícita en la ventana del 04/01.
2. En entorno aislado probar usuarios ADMIN, TECNICO, TECNICO_TAREAS, REGANTE,
   PEON y CARGADOR, incluida denegación de tokens TEST, escritura cruzada,
   roles revocados, rutas raíz y operaciones QC y riego. Revisar reglas efectivas.
3. En Windows inspeccionar importador PRD, configuración, dependencias, destino
   `/prd`, cuenta GS de lectura y cuenta de ejecución. Verificar que todas las
   tareas estén deshabilitadas. Probar con mocks y cotejar filas, claves y
   conservación de QC antes de habilitar escrituras.
4. En ventana autorizada congelar escrituras, inventariar nodos operativos,
   hacer respaldo cifrado con fecha y permisos restrictivos y verificar su
   restauración en entorno aislado. Respaldar identidad por separado si procede.
   Simular migración, revisar conteos, hashes, conflictos y alcance. No copiar
   usuarios ni roles a `/prd`. Migrar únicamente nodos aprobados tras aceptación.
5. Validar conteos y acceso por rol, fotos y consultas de solo lectura. Promover
   el SHA aprobado y verificar dominio. Ejecutar una sincronización GS supervisada
   y habilitar la tarea Windows únicamente tras aceptación.
6. Si falla, detener tarea y escrituras, volver al despliegue anterior y
   reconciliar cambios posteriores al respaldo antes de restaurar. Conservar
   evidencias y registrar el resultado.

No se ha promovido ningún despliegue, modificado reglas o secretos, migrado
información real ni activado tareas del servidor.
