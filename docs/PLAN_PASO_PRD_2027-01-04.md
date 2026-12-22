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

## Cierre de revisión 21/12/2026

- Se corrigió el CAS administrativo: usuarios y roles siguen en raíz, mientras
  catálogos y opciones de riego se leen y escriben en `/prd`. Antes la función
  compartida de escritura apuntaba a raíz para todos los nodos.
- Nuevas pruebas de CAS con fetch simulado y de emisión de token de login con
  RSA y OAuth simulados. El login rechaza configuración ausente o TEST.
- Node aplicación/lib 64/64, migración sintética 73/73 y Python 6/6. Ninguna
  prueba necesita Firebase real. El preview del nuevo SHA se comprueba en PR #11.
- Vercel confirma el dominio asignado `la-sala-app-prd.vercel.app`. La rama
  efectiva de producción y la asignación del dominio al SHA aprobado deben
  confirmarse en la ventana. Variables por nombre revisadas de nuevo, sin
  consultar valores. Siguen sin figurar las tres `GRAPH_QC_*` de credenciales
  y `CRON_SECRET` indicadas arriba.

### Revisión del importador y copias

El código TEST del repositorio usa transacciones por nodo y puede borrar el
shard anterior al cambiar la fecha. Una interrupción entre operaciones puede
dejar índices o copias inconsistentes. La prueba en memoria cubre repetición
y conservación de QC, pero no sustituye la revisión del importador PRD del PC.

En Windows, antes de habilitar tareas, comprobar la ruta del ZIP y su versión,
el destino `/prd` de cada lectura y escritura, la cuenta GS de solo lectura y
el usuario de ejecución. Comprobar que la tarea esté deshabilitada y que no
haya otra instancia activa. El instalador TEST descarga desde una rama mutable,
sobrescribe `.bak` y registra una tarea habilitada. Evitar ejecutarlo en PRD.
Preparar copias con fecha única, permisos restringidos y restauración probada.
Revisar el tipo de inicio de sesión, disponibilidad sin sesión abierta, política
de instancias simultáneas y registro de errores. Revisar además el cron de
Vercel antes de promover, porque `vercel.json` lo declara.

La aceptación final requiere reglas efectivas verificadas, pruebas por rol
y entorno en un entorno aislado, permisos Graph y validación del importador
local. Se mantiene el candidato sin promover hasta la ventana autorizada.

### Escrituras restantes PRD — 21/12/2026

- Candidata `release/viguerapp-prd-2027-01-04`: presencia, índice de abonos, asignaciones de injerto/carga, sala en vivo, comprobaciones, partidas y eventos de riego pasan por API autenticada.
- Avisos mediante API con buzón propio para usuarios y lectura administrativa. Suscripciones push limitadas al usuario. Se retiró el envío al worker compartido y se preparó envío PRD con VAPID independiente.
- Fotografías nuevas de partidas en la biblioteca PRD mediante Graph, con referencias en RTDB. Se conservan las fotos históricas. Las nuevas fotos QC siguen su circuito SharePoint.
- PDF de Control e índice pasan por API autenticada. El guardado admite hasta 2,9 millones de caracteres base64 por PDF. Los documentos mayores requieren otro circuito de carga.
- Pruebas locales correctas, 30 pruebas JavaScript, 14 Python y sintaxis de los scripts inline. Emulador RTDB con el borrador final correcto, incluidos permisos de PDF, partidas, sincronización y buzones. Sesión temporal detenida.
- Pendiente validar en un despliegue aislado los flujos completos por rol, la subida y lectura real de fotos de partidas, la fecha técnico del cargador sobre partidas aún no existentes en RTDB y las cargas de PDF. El push requiere configurar VAPID_PRD_PUBLIC_KEY, VAPID_PRD_PRIVATE_KEY y VAPID_PRD_SUBJECT propios de PRD.
- Revisar tamaños de los nodos de partidas y límites de cuerpo de las API antes de migrar. Reglas en borrador. TEST intacto. PRD sigue sin activar, sin reglas publicadas y sin datos migrados.

### Corrección del destino SharePoint — 21/12/2026

La biblioteca existente «ViguerAPP Fotos QC.» de Tecnología pertenece a TEST. Graph confirma carpetas 10–50 y autoría ViguerAPP QC TEST. La configuración Production de Vercel apuntaba a ese mismo drive/list. La comprobación anterior de aislamiento contra «Documentos» no verificó esta biblioteca QC.

Se bloquean el drive y la lista QC de TEST en `lib/sharepoint-prd.js`. Las variables actuales quedan inválidas hasta disponer de una biblioteca PRD independiente. No se ha modificado TEST ni subido fotos.

Flujo previsto para PRD. Biblioteca exclusiva, columnas QC, permisos Selected exclusivos para su lista, configuración de IDs en Vercel y comprobación Graph de acceso PRD y denegación TEST. Las fotos QC se organizan por tipo, año y mes y se enlazan al registro QC. Las fotos de partidas irían en una carpeta Partidas dentro de la biblioteca PRD.
