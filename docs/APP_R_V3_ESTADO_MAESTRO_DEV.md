# APP R v3 — Anexo maestro DEV
**Última actualización:** 14/12/2026 (España)
**Rama exclusiva:** `dev/v1.0` · **Estado:** cambios visuales, Riego > Abono, Hojas de riego REGANTE (2 días), Tareas desde Riego (ENTERO), botones Hojas marcadas Salas 3-5, cierre de fumigación del peón y mezclas de Plaguicidas (Normal y Preinjerto) y selector de invernaderos de Riego en Plaguicidas y Específicos (validado en la vista local el 20/11/2026) , «Primer día» opcional con «Guardar e imprimir» y «Eliminar tratamiento completo» en Plaguicidas (validados en la vista local el 14/12/2026), todos pendientes de despliegue en Vercel, validados por el usuario

> Anexo de continuidad de `docs/APP_R_V3_ESTADO_MAESTRO.md` para los cambios realizados exclusivamente en DEV. Leer ambos: la memoria maestra general conserva todo el histórico, y este anexo añade los hitos exclusivos de DEV sin reescribir ni recortar ese histórico.

## DEV — Identidad visual diferenciada — VALIDADO 02/11/2026

**Objetivo:** diferenciar inmediatamente DEV de TEST/PRD mediante un rojo teja/granate suave, legible y no estridente, sin cambios de lógica, estado, modelos ni datos.

- `assets/dev-theme.css` creado como hoja de estilos exclusiva de DEV con variables `--dev-rojo: #985458`, `--dev-rojo-oscuro: #87454a`, `--dev-rojo-claro: #f4e7e7` y degradado suave.
- Login: fondo rojo teja desaturado, botón y detalles de formulario; tarjeta blanca y texto legible.
- Cabeceras principales de aplicación, QC, Backoffice y páginas offline: mismo tema con texto blanco donde corresponda.
- Corrección posterior solicitada por el usuario: cabeceras dinámicas de **Partidas** (selector inicial, mapa, ficha) y **Control de Riego** no se habían teñido porque estaban generadas con CSS inline. Se añadieron reglas CSS de mayor prioridad y selectores acotados a los overlays, sin modificar JavaScript ni funcionamiento de sus controles.
- La ficha de Partidas y su cabecera de acciones se incluyen en la corrección; no se recolorean las celdas del grid ni los estados funcionales.
- **Aceptación del usuario:** «ok» tras comprobar el último despliegue (02/11/2026).
- Código: commit inicial `51ab905b1b85fff8c0bcb97f2b7bc7f12764eef2`; corrección final `eb136888c44b2b44c6ac86e69261358a1b800a76`.
- Vercel DEV: `https://la-sala-app-dev.vercel.app`, último commit visual verificado como `READY`.
- `test/v1.0` y `main` **no modificados**.

## DEV — Riego > Abono: categorías y productos nuevos — VALIDADO 09/11/2026

**Objetivo:** traer a DEV las categorías y productos de Abono de la versión más actualizada (`main`, 05/11/2026), adaptados a la arquitectura de DEV (catálogo de opciones del Backoffice y almacenamiento de Riego por tramos).

- Solo `index.html`: `RIEGO_ABONO_TIPOS` (+ PIMIENTO, SANDÍA PREINJERTO, LECHUGA, ESCAROLA, APIO), `RIEGO_ABONO_CATEGORIAS` (etiquetas `TINJ: TOMATE`, `MINJ: MELÓN`, `SINJ: INJERTO DE SANDÍA`; el valor guardado no cambia), desplegables de Abono y de abono foliar, y valores por defecto en `opcionesRiegoSelectHTML` cuando el catálogo del Backoffice no contiene el grupo.
- Código: `10ced17`; registro en la tabla de control: `6f64f5f`. Backup previo recuperable: `backup/dev-v1.0-before-abono-categorias-2026-11-07` (`d5870e6`).
- Comprobaciones técnicas previas: sintaxis de los 5 scripts inline correcta; simulación aislada 13/13 con el código real extraído; DEV servía un `index.html` idéntico al del commit.
- **Aceptación del usuario:** «Validado» (09/11/2026), tras la prueba manual en DEV indicada en la entrega.
- **Límite conocido:** el Backoffice (`api/admin-riego-options.js`) no gestiona las categorías nuevas; sus productos son valores por defecto del código, como en `main`. Si se añaden esos grupos al Backoffice, desplegar antes el frontend (`validGroups` descartaría todo el catálogo si encuentra un grupo desconocido).
- La aceptación no cubre escritura de datos reales, sincronización offline, impresión ni fotografías SharePoint. No hay verificación del estado READY de Vercel para este SHA.
- `test/v1.0` y `main` **no modificados**; no promovido a TEST.

## DEV — Hojas de riego (REGANTE): ver 2 días, hoy y mañana — VALIDADO 09/11/2026

**Objetivo:** traer a DEV el cambio de `main` (`ab26f02`, 05/11/2026): el REGANTE ve el día actual y el siguiente, en lugar de solo el de mañana.

- Solo `index.html`, función `renderRiegoGrid`: `diasQ = [diaRegante - 1, diaRegante]`, construido aparte de la quincena. Los datos no dependen de la quincena porque cada shard Riego v2 contiene todos los días de un invernadero.
- Corrige además que el REGANTE se quedaba sin ningún día cuando mañana caía en otra quincena (último día de la quincena).
- Código: `14195e7`; registro en la tabla de control: `bef3091`. Backup previo recuperable: `backup/dev-v1.0-before-regante-2dias-2026-11-09` (`3e63f05`).
- Comprobaciones técnicas previas: sintaxis de los 5 scripts inline correcta; simulación aislada 11/11 con el `renderRiegoGrid` real (el control con el código anterior falla como se espera); DEV servía un `index.html` idéntico al del commit.
- **Aceptación del usuario:** «Validado» (09/11/2026), tras la prueba manual en DEV indicada en la entrega.
- **Límite conocido:** si el día guardado del REGANTE en el navegador está adelantado, la ventana se desplaza con él y no muestra hoy (igual que en `main`); en DEV ningún botón lo adelanta (`avanzarRiegoReganteDia` sin llamadas).
- La aceptación no cubre escritura de datos, sincronización offline, impresión ni fotografías SharePoint. No hay verificación del estado READY de Vercel para este SHA.
- `test/v1.0` y `main` **no modificados**; no promovido a TEST.

## DEV — Tareas de peón desde Riego: calles en blanco no cuentan para ENTERO — VALIDADO 09/11/2026

**Objetivo:** traer a DEV el cambio de `main` (`ce26bdf`, 01/10/2026): al decidir ENTERO / ENTERO MENOS en las tareas de peón, las calles sin ningún texto ese día no cuentan como «falta». Caso real: INV 18 con calles 1-3 y 31-36 marcadas decía «ENTERO MENOS C/1804-1818 / C/1819-1830» en vez de «ENTERO».

- Solo `index.html`: `callesConRiegoMarcadoDia`, parámetro `universo` en `formatCallesConEnteroParaTareaPeon` y su uso en **los dos caminos** que calculan la etiqueta en DEV: `generarTareasDesdeRiego` (botón) y `planTareasRiegoParaDias` (conciliación automática al guardar Riego). `main` solo tenía el primero; ambos deben dar la misma etiqueta para que la conciliación no reescriba las tareas.
- Del commit `170be4f` de `main` no se traslada nada a este bloque: «Generar tareas conserva manuales e iniciadas» ya existe en DEV con otra implementación (categoría `riego`, anular y archivar, ETag). Siguen fuera: reajuste de tareas al borrar un tratamiento (DEV usa «anular y archivar»; requiere rediseño), `normalizarBandejasPdf` (Control > Túnel) y botones «Hojas marcadas» de Salas 3-5.
- Código: `8f6f17c`; registro en la tabla de control: `b3d8ada`. Backup previo recuperable: `backup/dev-v1.0-before-tareas-entero-2026-11-09` (`4108a52`).
- Comprobaciones técnicas previas: sintaxis de los 5 scripts inline correcta; simulación aislada 12/12 con el código real (el control con el código anterior reproduce el caso real de INV 18); DEV servía un `index.html` idéntico al del commit.
- **Aceptación del usuario:** «Validado» (09/11/2026), tras la prueba manual en DEV indicada en la entrega.
- **Efectos conocidos:** si ese día solo hay marcado un tramo y el resto está en blanco, la tarea dice «ENTERO» (criterio de `main`). Las tareas pendientes con la etiqueta antigua se reescriben al guardar Riego de ese invernadero/día o al pulsar «Generar tareas». Una tarea iniciada con la etiqueta antigua y Riego editado después da conflicto de conciliación (revisión ADMIN).
- La aceptación no cubre escritura masiva de datos, sincronización offline, impresión ni fotografías SharePoint. No hay verificación del estado READY de Vercel para este SHA.
- `test/v1.0` y `main` **no modificados**; no promovido a TEST.

## DEV — Avisos: botones «Hojas marcadas» de Sala 3, 4 y 5 — VALIDADO 10/11/2026

**Objetivo:** traer a DEV los botones «Hojas marcadas» de las Salas 3, 4 y 5 que existen en `main`. DEV solo tenía Sala 1 y Sala 2 en el módulo Avisos.

- Solo `index.html`: tres botones nuevos en el bloque «Comunicar hojas marcadas» del módulo Avisos (vista TÉCNICO), con el mismo formato que los de Sala 1 y 2. `marcarHojasMarcadas(sala)` ya era genérica y no se modifica.
- Código: `ca92f6f` (12 líneas añadidas). Backup previo recuperable: `backup/dev-v1.0-before-hojas-marcadas-2026-11-10` (`d1bc84f`).
- Comprobaciones técnicas previas: sintaxis de los 5 scripts inline correcta; simulación aislada con el código real (5 botones con su sala y etiqueta; Salas 3, 4 y 5 avisan a VIGUERAS con «✅ Hojas marcadas Sala N»; el control con el código anterior falla como se espera); DEV servía un `index.html` idéntico al del commit.
- **Aceptación del usuario:** «Validado» (10/11/2026), tras la prueba manual en DEV indicada en la entrega.
- La aceptación no cubre sincronización offline, impresión ni fotografías SharePoint. No hay verificación del estado READY de Vercel para este SHA.
- `test/v1.0` y `main` **no modificados**; no promovido a TEST.

## DEV — Peón: cierre de fumigación de 3 casillas desde la tarjeta grande — VALIDADO 10/11/2026

**Objetivo:** traer a DEV el cambio de `main` (`decffb5`, 30/10/2026): al completar una fumigación, el peón ve el cierre de 3 casillas (caldo sobrante, firma de quien preparó y firma de quien aplicó) en lugar de la firma simple.

- Solo `index.html`: en `buildTareaCardPeonFactorial` el botón «Completar» abre `showCompletarFumigacionDialog` si la categoría es `fumigacion` (y `showCompletarTareaDialog` en el resto). Los 3 campos del diálogo pasan a 16 px para móvil.
- Corrige que, desde esa tarjeta, las fumigaciones a Pistola vinculadas se rechazaban («Usa el cierre Pistola con las dos firmas») y las demás guardaban solo una firma, sin caldo sobrante ni firma del preparador.
- Código: `e91e998`. Backup previo recuperable: `backup/dev-v1.0-before-cierre-fumigacion-peon-2026-11-10` (`4f59fcb`). No se traslada la parte de Partidas (botón de intercambio) de `decffb5`.
- Comprobaciones técnicas previas: sintaxis de los 5 scripts inline correcta; simulación aislada 6/6 con el código real (el control con el código anterior reproduce el fallo).
- **Incidencia de despliegue:** el primer despliegue de `e91e998` falló en Vercel (`la-sala-app-dev`: «Deployment rate limited — retry in 24 hours»). Se entregó con el despliegue del commit siguiente, `094fb5b`, que lo incluye; DEV sirvió un `index.html` idéntico al de `094fb5b`.
- **Aceptación del usuario:** «Validado» (10/11/2026), tras la prueba manual en DEV.
- La aceptación no cubre sincronización offline, impresión de la hoja ni fotografías SharePoint.
- `test/v1.0` y `main` **no modificados**; no promovido a TEST.

## DEV — Plaguicidas: mezclas predeterminadas de Normal y Preinjerto — VALIDADO 10/11/2026

**Objetivo:** traer a DEV las mezclas reales de Normal (13) y Preinjerto (21) que Vigueras dio y que `main` incorporó el 10/11/2026 (commits `35934f3` a `1679138`).

- Solo `index.html`: `FITO_MEZCLAS_PREDETERMINADAS`, arrays `normal` y `preinjerto` (antes vacíos). 34 líneas añadidas, ninguna borrada; Postinjerto sin cambios. Copiadas por script desde `main` (`1679138`).
- Efecto visible: con listas en más de un tipo, el formulario «Añadir tratamiento» muestra el selector «Tipo de mezcla» (antes oculto), con Postinjerto por defecto.
- Código: `094fb5b`. Backup previo recuperable: `backup/dev-v1.0-before-mezclas-plaguicidas-2026-11-10` (`e91e998`).
- Comprobaciones técnicas previas: sintaxis de los 5 scripts inline correcta; simulación aislada 7/7 con el código real (listas idénticas a `main`, formato correcto, sin duplicados, desplegables de 13 y 21 opciones; el control con el código anterior falla); `la-sala-app-dev` desplegado correctamente y DEV sirviendo un `index.html` idéntico al del commit.
- **Aceptación del usuario:** «Validado» (10/11/2026), tras la prueba manual en DEV.
- Las mezclas son valores por defecto del código, no del Backoffice. TEST no las tiene; no promovido.
- `test/v1.0` y `main` **no modificados**.

## DEV — Plaguicidas y Específicos: selector de invernaderos y calles de Riego — VALIDADO 20/11/2026 (vista local)

**Objetivo:** que «Añadir tratamiento» (Plaguicidas) y «Añadir específico» (Específicos) marquen invernaderos y calles con el mismo selector que Riego: Entero, Entero menos y Tramo de calles. Ambos formularios ya tenían los tres modos; lo que cambia es el selector (antes acordeones o casillas con botones de radio).

- Solo `index.html`. Pestañas de sala (con el número de invernaderos marcados), cuadrícula de invernaderos, «Seleccionar toda» y «Limpiar selección», y por cada invernadero marcado un desplegable Entero / Entero menos… / Tramo de calles… con ✕ para quitarlo. La selección vive en `fmBulkConfig` / `espBulkConfig` (como `rmBulkConfig` en Riego), no en casillas del DOM.
- Plaguicidas conserva en «4. Opciones por invernadero» sus extras (Primer día, Esperar a la carga, Orden). Específicos conserva el tipo y las observaciones por tramo. La lógica de cálculo de calles y de guardado no se ha modificado.
- Corrige un fallo previo de Específicos: al repintar el formulario se perdían los tramos de los demás invernaderos (faltaba la comprobación de existencia del DOM que ya tenía Plaguicidas).
- **Específicos, celda de la cuadrícula:** al pulsar una celda **vacía** en un día editable, el formulario se abre con el selector y el tramo pulsado marcado. Las celdas con un específico ya guardado (edición) y los días fuera de rango (consulta) mantienen la ubicación fija: Específicos no limpia las calles antiguas si se cambia el tramo de uno guardado (Plaguicidas y Riego sí), así que dar selector a la edición requiere añadir esa limpieza antes.
- Código: `3df5c50` (selector) y `53212b3` (celda vacía). Backups previos recuperables: `backup/dev-v1.0-before-selector-riego-fito-esp-2026-11-20` (`f7df3e4`) y `backup/dev-v1.0-before-especificos-celda-selector-2026-11-20` (`3df5c50`).
- Comprobaciones técnicas previas: sintaxis de los 5 scripts inline correcta; pruebas en la vista local sin guardar (marcar y quitar invernaderos de varias salas, los tres modos con 30, 29 y 27 de 30 calles, conservar tramos al cambiar de sala, abrir con configuración previa, celda vacía / con texto / día pasado, «Edición múltiple» y arrastrar un tramo).
- **Aceptación del usuario:** «ahora está bien» y «sí, regístralo» (20/11/2026), tras la prueba manual **en la vista local** (servidor local con proxy al backend de DEV).
- **Límite:** **DEV en Vercel todavía no sirve estos commits** (sigue sirviendo `f7f1c03`; Vercel cancela los commits posteriores con «Ignored Build Step»). La aceptación no cubre una comprobación en la URL de DEV, ni qué datos se guardaron, ni uso en móvil, sincronización offline o impresión.
- `test/v1.0` y `main` **no modificados**; no promovido a TEST.

## DEV — Plaguicidas: «Primer día» opcional y «Guardar e imprimir» — VALIDADO 14/12/2026 (vista local)

**Objetivo:** que «Primer día» deje de venir marcado siempre y sea una marca opcional, y poder imprimir la hoja de la jornada al guardarla.

- Solo `assets/fito-series-v3.js` y la versión de su enlace en `index.html`. **Causa:** el módulo de series calculaba solo el primer día (al guardar, la primera jornada de cada calle quedaba marcada, y se reasignaba al borrar una jornada). En producción (`main`) era una casilla manual desmarcada.
- **Primer día:** botón «Marcar como primer día» en la tarjeta «Seguimiento del tratamiento», desmarcado por defecto; solo si se pulsa, las calles de esa jornada se pintan de morado en la cuadrícula. Ya no se recalcula al guardar ni al borrar. Al editar, el botón refleja lo guardado y se conserva si no se toca. La casilla antigua por invernadero solo se mantiene en registros históricos sin vínculo. Los registros ya marcados no se modifican.
- **Guardar e imprimir:** el cuadro de confirmación ofrece Cancelar / Guardar e imprimir / Guardar cuando la jornada está vinculada y lleva caldo (siempre en altas nuevas). «Guardar e imprimir» guarda y abre la hoja oficial de esa jornada (la misma que ya se imprimía desde la consulta).
- El historial de series («Ver jornadas anteriores») no se ha tocado: sigue mostrando como «Primer día» la primera fecha de cada calle.
- Código: `b37f0a7`. Backup previo recuperable: `backup/dev-v1.0-before-fito-primer-dia-imprimir-2026-12-10` (`108eb81`).
- Comprobaciones técnicas previas: sintaxis de los 6 scripts inline y del módulo correcta; prueba en la vista local con guardado e impresión simulados: botón desmarcado por defecto; guardar sin marcar deja las 30 calles sin primer día y marcándolo las deja con primer día; «Guardar e imprimir» abre una hoja con producto, dosis, caldo, método, fecha y objetivos correctos; «Guardar» no imprime y «Cancelar» no guarda ni imprime; en una serie de 3 jornadas solo queda marcada la que se marcó.
- **Aceptación del usuario:** «sí, regístralo» (14/12/2026), tras la prueba manual **en la vista local** (servidor local con proxy al backend de DEV).
- **Límites:** **DEV en Vercel todavía no sirve este commit** (sigue sirviendo `f7f1c03`). La aceptación no cubre una comprobación en la URL de DEV, ni la impresión real en papel, ni móvil u offline.
- **Diferencia con TEST:** la copia de `fito-series-v3.js` de DEV está por detrás de la de TEST (1.117 frente a 1.210 líneas) y TEST conserva el cálculo automático de «Primer día»; una promoción exigirá reconciliarlas.
- `test/v1.0` y `main` **no modificados**; no promovido a TEST.

## DEV — Plaguicidas: «Eliminar tratamiento completo» — VALIDADO 14/12/2026 (vista local)

**Objetivo:** poder eliminar un tratamiento entero de Plaguicidas. Antes solo existía «Borrar tratamiento», que quita una jornada suelta, no dejaba borrar la primera jornada si había continuaciones y, en Pistola, solo anulaba la jornada.

- Solo `assets/fito-series-v3.js` (módulo de jornadas) y la versión de su enlace en `index.html` (`?v=20261214`). Botón rojo «Eliminar tratamiento completo» en «4. Opciones por invernadero», visible solo al editar una jornada vinculada a una serie (no en altas ni en registros históricos sin vínculo). Pide confirmación con producto, nº de jornadas, nº de calles y fechas, y elimina **todas** las jornadas de la serie (primer día y continuaciones). «Deshacer» queda registrado cuando no hay tareas anuladas.
- **Pistola** (decisión del usuario: «borrar también»): solo ADMIN/TECNICO. Las tareas vinculadas **pendientes** se **anulan y pasan a Archivo** (no se borran: es la política de Tareas). Si alguna tarea está iniciada, completada/firmada o con conciliación pendiente, **no se elimina nada** y hace falta rectificación de ADMIN. Primero se borra el tratamiento y después se anulan las tareas; si esto último falla, avisa para anularlas desde Tareas.
- Sin cambios en backend, Firebase, Vercel, el botón «Borrar tratamiento» existente ni el historial.
- Código: `5988ce9`. Backup previo recuperable: `backup/dev-v1.0-before-fito-eliminar-tratamiento-2026-12-14` (`b37f0a7`).
- Comprobaciones técnicas previas: sintaxis de los 6 scripts inline y del módulo correcta; prueba en la vista local con guardado y tareas simulados: botón visible al editar una serie y oculto en altas y registros históricos; cancelar no guarda; serie de 3 jornadas y 20 calles eliminada entera; Pistola con 2 tareas pendientes las deja anuladas y archivadas sin tocar otra tarea; Pistola con una tarea iniciada no elimina nada.
- **Aceptación del usuario:** «está bien, regístralo» (14/12/2026), tras la prueba manual **en la vista local** (servidor local con proxy al backend de DEV).
- **Límites:** **DEV en Vercel todavía no sirve este commit** (sigue sirviendo `f7f1c03`). La aceptación no cubre una comprobación en la URL de DEV, ni un borrado real de una tarea Pistola de un peón, ni móvil u offline. Este commit contiene también el código de `b37f0a7` (Plaguicidas: «Primer día» opcional y «Guardar e imprimir»), registrado en su propia sección (validado el 14/12/2026 en la vista local).
- `test/v1.0` y `main` **no modificados**; no promovido a TEST. La copia de `fito-series-v3.js` de DEV difiere de la de TEST: una promoción exigirá reconciliarlas.

## Guardarraíles

1. En adelante, modificar solo `dev/v1.0` salvo autorización explícita y separada para promoción DEV → TEST → PRD.
2. Mantener `index.html` como shell: tema visual en hoja externa, sin ampliar HTML con funcionalidades.
3. No convertir la aceptación visual en aceptación de edición de datos, sincronización offline, fotografías SharePoint o procesos automáticos. Esas validaciones permanecen pendientes.
4. Mantener las claves Firebase, los datos, permisos, y variables de entorno aislados de TEST.
5. Si aparecen cabeceras nuevas con estilos inline, adaptar los selectores en `assets/dev-theme.css` de forma precisa; evitar selectores genéricos que recoloreen mensajes de alerta y estados de negocio.
