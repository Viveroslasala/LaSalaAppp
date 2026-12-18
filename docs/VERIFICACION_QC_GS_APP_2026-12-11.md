# Verificación de los cinco QC contra GS — 11/12/2026

Rama de referencia: `test/v1.0`  
Aplicación: Firebase TEST / Vercel TEST  
Objetivo: comprobar, por cada QC, el rango temporal de búsqueda en GS, el resultado del importador y lo que muestra la aplicación.

## Reglas de fecha verificadas

| QC | Fecha GS que determina el día QC |
|---|---|
| Preinjerto Patrón | `PAR_FECE - 1 día` |
| Preinjerto Variedad | `PAR_FECE - 1 día` |
| Túnel | `PIN_FECP` |
| Carga Injerto | `PAR_FECE - 2 días` en la versión revisada del piloto |
| Carga normal | `PCA_FEC - 2 días` |

Los importadores buscan una ventana de siete días, del 11 al 17 de diciembre de 2026, salvo que se indique otra cosa. Para Carga normal, el piloto consulta GS por `PCA_FEC`; no debe sustituirse por `PAR_FECE`.

## Resultado del contraste

| QC | GS / importador | App TEST | Estado |
|---|---:|---:|---|
| Preinjerto Patrón | 67 en semana; 1 para hoy | 67 en semana; 1 para hoy (`26P03322`) | Cuadra |
| Preinjerto Variedad | 134 en semana; 1 para hoy (`26C03322`) | 134 en semana; 1 para hoy | Cuadra |
| Túnel | 31 en semana; 7 para hoy | 31 en semana; 7 para hoy | Cuadra |
| Carga Injerto | SQL: 34 en semana y 3 para hoy. Una lectura manual del piloto devolvió 8 filas para hoy | 38 en semana; 7 para hoy | Pendiente: SQL, lectura del piloto y app no coinciden |
| Carga normal | SQL tras excluir partidas de injerto: 78 en semana; 0 para hoy. Firebase: 78 en semana; 0 para hoy | 30 en semana; 0 para hoy | Pendiente: 48 filas están en Firebase pero no aparecen en la lista de la app |

### Detalle de Carga normal

La consulta SQL adjunta devolvió 109 líneas brutas para el periodo. De ellas, 31 tenían código de partida `X`, que el adaptador `gs_qc_import.py` asigna a Carga Injerto y omite en Carga normal. El total esperado para Carga normal es, por tanto, 78 líneas:

| Día QC | SQL normal | Firebase |
|---|---:|---:|
| 11/12 | 0 | 0 |
| 12/12 | 35 | 35 |
| 13/12 | 9 | 9 |
| 14/12 | 15 | 15 |
| 15/12 | 9 | 9 |
| 16/12 | 10 | 10 |
| 17/12 | 0 | 0 |
| **Total** | **78** | **78** |

Los logs del conector muestran importaciones correctas para los días con datos: 35, 9, 15, 9 y 10 líneas. Para los días 11 y 17 GS no devolvió líneas. El resultado leído desde Firebase con Admin SDK confirma esos mismos recuentos.

En la interfaz web TEST, con semana seleccionada `11–17 dic 2026` y estado `Todos`, se observaron 30 tarjetas y 0 inspeccionadas. Esto deja una diferencia de 48 frente a las 78 líneas presentes en Firebase. El código de la rama calcula las quincenas de la semana y carga los shards implicados; todavía no está aislada la causa concreta de la discrepancia en pantalla.

### Corrección de numeración interna `dia`

El conector usa `ANCHOR_DATE = 2026-06-15` y `ANCHOR_DAY = 15`:

```text
dia = 15 + (fecha QC - 2026-06-15).days
```

Por tanto, el QC del 11/12/2026 corresponde a `dia=194` y el del 17/12/2026 a `dia=200`. Para ese rango los registros se reparten entre los shards `lasala-control-items-v2-carga-q12` y `lasala-control-items-v2-carga-q13`. Una consulta anterior usó por error `dia=192..198`; sus etiquetas de fecha eran dos días anteriores. Los recuentos correctos se verificaron de nuevo con `dia=194..200`.

## Pendientes

1. **Carga normal:** identificar por qué la lista de la app muestra 30 tarjetas si Firebase contiene 78 registros para los siete días. Revisar la lectura de ambos shards, filtros activos por usuario/ubicación, estado de caché y los contadores de la lista.
2. **Carga Injerto:** repetir una comparación de la misma ventana con:
   - la consulta SQL usada para obtener las 34 líneas;
   - la lectura de solo lectura del piloto que informó 8 filas para el 11/12;
   - los 7 elementos de hoy y 38 semanales observados en la app.
   No dar por resuelto hasta cuadrar rango, criterio de fecha y registros exactos.
3. Continuar el barrido cuando se cierre el contraste de estos dos QC.

## Evidencias recibidas

- SQL de Preinjerto Patrón y Variedad, consulta de Túnel y consulta de Carga normal, pegadas por el usuario el 11/12/2026.
- Logs de sincronización automática del conector para Carga normal.
- Lectura del contenido de los shards de Carga normal mediante Firebase Admin SDK, facilitada por el usuario.
- Recuento visible de la vista semanal de QC en la app TEST.
- Para Carga Injerto, salida SQL y logs aportados por el usuario; discrepancia todavía abierta.



### Revisión del código desplegado — Carga normal

Se contrastó el HTML servido por `https://la-sala-app-test.vercel.app/` con `index.html` de la rama `test/v1.0`: ambos tienen 1.593.521 caracteres y coinciden en las funciones de carga semanal, lectura de shards, filtrado y renderizado de tarjetas. La respuesta del servidor era HTTP 200 y estaba modificada el 11/12/2026 a las 11:22 UTC. Por tanto, la discrepancia no se explica por una versión distinta del HTML desplegado.

La vista de Carga normal en ese código:

- carga los shards correspondientes a los siete días de la semana;
- incluye una fila cuando `tipo === 'carga'` y su `dia` pertenece a los días visibles;
- no agrupa ni elimina duplicados de Carga normal y no tiene un límite de 30 tarjetas;
- aplica un filtro opcional de invernadero. El módulo lo deja en “todos” al abrirse;
- conserva la selección de días de la semana al cambiar de QC o volver a abrir el módulo. En cambio, al avanzar o retroceder una semana, la función limpia esa selección.

Esto deja una posible causa de pantalla comprobable: que la vista conserve seleccionados solo algunos días. Los recuentos diarios de Firebase aportados (0, 35, 9, 15, 9, 10, 0) suman 78, así que 30 no corresponde a una combinación completa de esos días; siguen siendo posibles datos parciales en memoria, fechas seleccionadas distintas o una diferencia entre el shard leído por el navegador y la lectura Admin SDK.

**Prueba siguiente para Carga normal:** desde la semana 11–17 dic, avanzar una semana y volver con la flecha. El código borra la selección parcial de días al cambiar de semana. Comprobar si el contador “Todos” pasa de 30 a 78. Si permanece en 30, obtener del navegador el desglose de `controlChecksData` por `dia` y los días seleccionados para distinguir filtro de datos no cargados. Aún no se ha aplicado ningún cambio de código.


### Revisión del código desplegado — Carga Injerto

También se comparó el recurso servido `assets/qc-carga-injerto-bootstrap.js?v=7` con el de la rama `test/v1.0`: son idénticos (9.505 caracteres; HTTP 200; modificado el 11/12/2026 a las 11:24 UTC).

El filtro de la aplicación clasifica como Carga Injerto únicamente partidas cuyo código termina en un formato con `X` (por ejemplo `26X02550`). Los códigos solo numéricos se clasifican como Carga normal y los códigos con cualquier otro prefijo —incluida `F`— no se clasifican. La lista aplica este filtro antes de mostrar las tarjetas. Por ello, si el importador guarda una partida `F` como `tipo=carga_injerto` porque pertenece a un parte con injertos, la app la ocultará. Esto es un defecto verificable del criterio entre importador y vista; no explica por sí solo la diferencia de 34 SQL / 38 app, que requiere contrastar los IDs exactos.

La vista de Carga Injerto tampoco agrupa las tarjetas: renderiza cada fila que pasa el filtro. Para cerrar la discrepancia, hay que cotejar los IDs de las 34 filas SQL, los 38 registros semanales de la vista y las filas que tengan código `F` o código distinto de `X`. Mantener el tipo decidido por el importador para cada línea y permitir en el filtro de la vista las partidas `F` que estén correctamente marcadas como Carga Injerto sería el ajuste coherente; no se ha cambiado el código porque este barrido es de verificación y falta el cotejo de registros.


### Seguimiento de Carga normal tras la prueba de navegación

El usuario avanzó una semana y volvió a la semana 11–17/12; el contador siguió en 30. La selección parcial de días no queda confirmada como explicación y no debe darse por causa.

El siguiente punto concreto está en `loadControlChecksSlice`: descarta cada elemento sin campo `id` y consolida los recibidos en un `Map` indexado por `id`. El recuento Admin SDK anterior comprobó filas por `dia`, pero no contó campos `id` ausentes ni IDs repetidos. Por tanto, el diagnóstico pendiente es comparar, para `tipo=carga` y `dia=194..200`, el número de claves Firebase, filas con ID, IDs únicos y duplicados. Si los IDs únicos son 30, queda localizada la causa; si son 78, esta hipótesis se descarta y se seguirá con la respuesta real del navegador.


### Resultado de validación de IDs — Carga normal

El usuario consultó ambos shards con Admin SDK para `tipo=carga`, `dia=194..200`: **78 claves, 78 registros con ID, 78 IDs únicos, cero IDs ausentes y cero duplicados**. El desglose es 0, 35, 9, 15, 9, 10 y 0 por día QC. Queda descartado que la deduplicación del frontend o la ausencia del campo `id` explique las 30 tarjetas.

La prueba de avanzar una semana y volver tampoco actualiza forzosamente los datos ya cargados: `cargarSemanaQC` mantiene un conjunto en memoria de semanas cargadas y evita repetir la lectura de esa semana. Por eso el mismo contador tras navegar no demuestra por sí solo si la lectura del navegador trae 30 o 78. La siguiente comprobación debe reiniciar el estado JavaScript con recarga forzada y volver a abrir Carga normal. Si continúa en 30, habrá que capturar desde esa sesión el número de registros de `controlChecksData` por día y el filtro de invernadero activo.


### Resultado tras recarga forzada

El usuario hizo `Ctrl+F5` y la vista continuó mostrando 30. La caché en memoria del documento queda descartada como explicación suficiente. La siguiente lectura debe salir de la propia sesión del navegador: estado de la sección/semana, selección de días, filtro de invernadero, filas presentes en `controlChecksData` por día (comparando `dia` como número y como texto) y recuento por shard. Esto dirá si el navegador recibió 78 y luego el render los filtró, o si ya recibió solo 30.


### Contexto del diagnóstico en consola — Carga normal

El objeto devuelto por la consola fue `seccion: "carga_injerto"`, `semana: 194`, `diasSeleccionados: 1`, `diasVisibles: 1`, filtro de invernadero vacío y `porDia: {}`. Por tanto, esa consulta se ejecutó en QC Carga Injerto y solo con un día visible; no midió la lista de Carga normal. El cero anterior de `tipo=carga` es coherente con esa sección y no permite concluir nada sobre el importador normal. Hay que seleccionar explícitamente QC Carga normal y dejar visibles los siete días antes de leer `controlChecksData`.


### Datos leídos por el navegador — Carga normal

La consola del navegador, con `seccion="carga"`, `semana=194`, mostró en `controlChecksData` estos recuentos por `dia`: 195=35, 196=9, 197=15, 198=9 y 199=10; total **78**. Coinciden con los recuentos Admin SDK y con las fechas 12–16/12. Para `dia=194` (11/12) y `dia=200` (17/12) no hay filas, también coincidente.

La misma salida mostró `diasVisibles=[194]`: el navegador estaba mostrando solo el 11/12, no los siete días de la semana. Así, la capa de lectura sí tiene los 78 registros, pero la captura no representa la vista semanal completa. Próxima comprobación: limpiar la selección de días en la pantalla, verificar que `diasVisibles` contiene 194–200 y leer el contador semanal de la interfaz. No queda pendiente una discrepancia entre Firebase y la memoria del navegador para las filas semanales.


### Semana completa y contador de pantalla — Carga normal

Tras ejecutar `limpiarDiasSemanaControlQC()`, la consola confirmó `seccion="carga"` y días visibles `194..200`; el contador de la interfaz siguió mostrando `Todos (30)`. La memoria del navegador contenía las 78 líneas esperadas en esos días. En el código, la etiqueta `Todos (N)` cuenta `listaInv`, que se calcula después de `controlLineasFiltradasInv`; para Carga normal ese helper puede aplicar un filtro de invernadero. El estado actual de `controlCargaInvFiltro` y los recuentos antes/después de ese helper aún deben leerse en esa misma sesión para determinar si el filtro explica las 30 tarjetas.


### Causa localizada — Carga normal

El usuario consultó la misma sesión: `filtroInvernadero=""`, 78 filas antes del filtro de vista, 30 después y etiqueta DOM `Todos (30)`. El helper del recurso `assets/qc-carga-injerto-bootstrap.js` vuelve a clasificar cada partida por el texto de su código: para `tipo=carga` acepta solo `/^\\d+$/`; los códigos X se destinan a `carga_injerto` y cualquier otro formato se descarta. La lista ya está filtrada por `record.tipo` antes de llamar a ese helper, así que esta comprobación adicional elimina **48 registros válidos de Carga normal** aunque Firebase los tenga como `tipo=carga`.

La causa de las 30 tarjetas queda localizada en el frontend, no en GS, el importador, Firebase, IDs, caché ni filtro de invernadero. El criterio coherente es confiar en `record.tipo` para separar Carga normal de Carga Injerto y usar el helper únicamente para el filtro de invernadero; así los códigos F u otros formatos siguen la clasificación que el importador ya les asignó. No se ha aplicado el cambio de código en esta verificación.


## Resolución del filtro de Carga normal — 11/12/2026

El helper de `assets/qc-carga-injerto-bootstrap.js` dejó de inferir el QC por el prefijo de la partida. La separación Carga normal/Carga Injerto ya se hace mediante `record.tipo`; el helper conserva el filtro de invernadero. Con ello desaparece el descarte de 48 líneas válidas que reducía de 78 a 30 la vista de Carga normal. Se incrementó además la referencia del recurso en `index.html` de `v=7` a `v=8` para invalidar la URL anterior.


### Confirmación posterior al despliegue

El usuario verificó la app TEST después del despliegue: **78 partidas en la semana y 0 para hoy**. El resultado coincide con SQL y Firebase para la semana QC del 11 al 17/12/2026.


### Carga Injerto tras el despliegue del filtro — 11/12/2026

El usuario verificó la app TEST después del cambio: **31 partidas en la semana y 0 hoy**. La consulta SQL de referencia sigue dando **34 en la semana y 3 hoy**. Persiste una diferencia de tres líneas, ahora concentrada en la fecha de hoy. Hay que comparar el contenido en memoria del navegador para `tipo=carga_injerto` por día con el contador renderizado y luego con los IDs de la salida SQL; no dar por resuelto este QC.


### Diagnóstico de Carga Injerto en Firebase — 11/12/2026

El usuario consultó los shards de Firebase mediante Admin SDK para `tipo=carga_injerto`, `dia=194..200`: **31 filas** con distribución `11/12=0, 12/12=4, 13/12=0, 14/12=26, 15/12=1, 16/12=0, 17/12=0`. La app muestra 31 semanales y 0 hoy, por lo que la vista coincide con Firebase. La consulta SQL de referencia devuelve 34 semanales y 3 hoy. La diferencia de tres filas está entre SQL y la escritura/importación a Firebase; se debe revisar la versión local del conector y la consulta de GS.


### Causa y corrección preparada — Carga Injerto — 11/12/2026

Se revisaron los archivos actuales adjuntos del portátil y el log. El log conserva el cambio de criterio:

- 10/12 16:01: el piloto leyó **3 líneas / 128 bandejas** para el QC del 11/12 y registró “entregas +2 días”.
- 10/12 17:14: el piloto ya registró **0 líneas** y “PCA_FEC +2 días”.
- Las ejecuciones siguientes, incluida la del 11/12 a las 14:01, siguieron leyendo 0 para el día 11.

El piloto adjunto filtra ahora por `p.PCA_FEC = día QC + 2` y calcula `fecha QC = PCA_FEC - 2`. Eso deja fuera las tres líneas que aparecían con fecha de entrega 13/12 y que antes se asignaban al QC del 11/12 mediante `PAR_FECE - 2`. El script reemplaza las filas del rango sincronizado; al recibir cero para el día 11, retiró esas tres filas del shard.

La corrección se preparó en `pilot_gs_qc_carga_injerto.py`: filtra por `part.PAR_FECE` en el rango de entrega `desde + 2` a `hasta + 2`, y calcula el día QC como `PAR_FECE - 2`. No se modificó `gs_qc_import.py`. Se comprobó la sintaxis Python; queda pendiente ejecutar la lectura manual en el portátil y confirmar 3 líneas / 128 bandejas para el 11/12 antes de sincronizar TEST.


### Prueba de lectura con filtro PAR_FECE — resultado no concluyente

El usuario ejecutó en modo lectura el piloto actualizado para 11/12: GS devolvió **8 líneas / 732 bandejas**, no las 3 líneas / 128 bandejas del resultado histórico del 10/12 a las 16:01. No sincronizar este resultado hasta comparar las filas candidatas por `PCA_FEC` y `PAR_FECE`: el resultado demuestra que ambos criterios seleccionan conjuntos distintos y falta confirmar cuál fecha define el día QC para estas partidas. La expectativa anterior de 3/128 no quedó validada por el cambio a `PAR_FECE`.


### Filas SQL confirmadas para el 11/12 — Carga Injerto

La consulta comparativa del usuario devolvió tres líneas para `PAR_FECE=2026-12-13`, con `PCA_FEC=2026-12-11`: `26006844-2` (51 bandejas), `26006845-4` (15) y `26006845-5` (62). Total: **3 líneas / 128 bandejas**. Esto confirma que el día QC 11/12 de estas filas es `PAR_FECE - 2`.

El usuario había ejecutado una lectura que devolvió **8 / 732** y mostró el texto `Rango:`; el archivo corregido adjunto imprime `Días de preparación QC:`. Esa salida no confirma la ejecución de la versión corregida. Verificar el contenido del archivo local antes de repetir la lectura; no sincronizar hasta que reporte 3 / 128.


### Sincronización de las tres líneas — Carga Injerto — 14/12/2026

Tras validar en lectura las tres líneas SQL para el QC del 11/12 (128 bandejas), el usuario ejecutó el piloto actualizado con `--sync-test`. Resultado comunicado: “Sincronización TEST completada: snapshot GS + filas QC Carga Injerto.” Pendiente confirmar en la app TEST que aparecen `26006844-2`, `26006845-4` y `26006845-5` en el día QC 11/12, con **34 filas en el rango semanal 11–17/12**. Como la fecha actual ya es 14/12, la semana actual de la app puede no incluir el día 11; seleccionar el rango/semana que contenga el 11/12.


## Comprobación semanal de los cinco QC — ventana 14–20/12/2026

### QC Preinjerto Patrón

El usuario ejecutó la consulta para días QC 14–20 (fecha de entrega `PAR_FECE` 15–21/12) y pegó las filas. Recuento de esas filas por día QC: 14/12=6, 15/12=6, 16/12=3, 17/12=22, 18/12=3, 19/12=0, 20/12=8; **total SQL pegado=48**. La app muestra **50 semanales y 6 para hoy (14/12)**. Las 6 de hoy coinciden; queda una diferencia semanal de **2 filas**. No concluir ni corregir hasta identificar esas dos filas de la app que no aparecen en la salida SQL.


### Diferencia de dos registros localizada — Preinjerto Patrón

El listado Admin SDK de Firebase para `tipo=preinjerto_patron`, `dia=197..203` (QC 14–20/12), contiene **50 registros**. Las 48 filas SQL pegadas coinciden con la app salvo dos registros presentes en Firebase para `dia=203` (20/12), ausentes del resultado SQL: `26P03527` y `26P03528`. El desglose de 14/12 coincide (6). Revisar en GS sus valores actuales de `PAR_FECE` y si siguen vinculadas a una línea de `p-injertos` para determinar si son registros obsoletos en Firebase o si la consulta SQL los está excluyendo.


La consulta puntual de `26P03527` y `26P03528` en la tabla activa `partidas` devolvió **cero filas**. Esto confirma que no están en el maestro activo; falta consultar `partidashis` para comprobar si son registros históricos antes de clasificarlos como obsoletos en Firebase.


La consulta a `partidashis` para `26P03527` y `26P03528` también devolvió cero filas. Ambas son entradas residuales de Firebase, ausentes del maestro activo y del histórico GS. Así se explica la diferencia de dos entre 48 actuales en GS y 50 en la app. Antes de eliminarlas de TEST, revisar si contienen inspecciones QC; no borrar datos de inspección sin comprobarlo.


### QC Preinjerto Variedad — semana 14–20/12/2026

El usuario pegó la consulta SQL filtrada por códigos `26C` y `26VE`, con fecha QC `PAR_FECE - 1`. Recuento SQL por día: 14/12=11, 15/12=6, 16/12=4, 17/12=56, 18/12=7, 19/12=0, 20/12=26; **total=110**. La app muestra **110 semanales y 11 para hoy (14/12)**: coincidencia exacta.

La salida SQL de Variedad incluye `26C03527` y `26C03528`; Firebase conserva además en Patrón `26P03527` y `26P03528`, ausentes de las tablas activas e históricas de GS. Los códigos completos difieren; conservar esta coincidencia numérica como pista, sin tratarlos como la misma partida.


### QC Túnel — semana 14–20/12/2026

El usuario pegó 39 líneas SQL con `PIN_FECP` entre 14 y 20/12: 21 para 15/12, 13 para 16/12 y 5 para 17/12; cero para 14/12 y 18–20/12. La app muestra **39 semanales y 0 hoy (14/12)**. Coincidencia exacta.


### QC Carga Injerto — semana 14–20/12/2026

El usuario aportó ocho filas SQL con fecha QC derivada de `PAR_FECE - 2): 14/12=3, 15/12=1, 16/12=3, 17/12=0, 18/12=1, 19/12=0, 20/12=0; **total=8**. La app muestra **8 semanales y 3 hoy (14/12)**. Coincidencia exacta.


### QC Carga normal — semana 14–20/12/2026

El usuario pegó 51 líneas SQL con `PCA_FEC - 2` dentro del rango: 14/12=20, 15/12=10, 16/12=19, 17/12=0, 18/12=0, 19/12=2, 20/12=0; **total SQL=51**. La app muestra **53 semanales y 20 hoy**. Las 20 de hoy coinciden; quedan dos filas de diferencia semanal. Siguiente paso: listar Firebase por shard/día y cotejar los IDs para localizar las dos adicionales.


### Cotejo de filas Firebase — Carga normal — 14/12/2026

El usuario consultó solo el shard `lasala-control-items-v2-carga-q13` para `dia=197..203`. En el listado pegado cuento 51 filas, aunque la app informa 53. Frente a SQL, dentro de esas 51 filas de q13 falta `H26/1167` en día 197 y aparece `26EC0176` en día 199, mientras SQL sitúa `26EC0176` en día 197. Para explicar también la diferencia del contador app vs. q13, consultar q12 junto con q13 y comparar el origen físico de las filas.


### Cotejo completo de shards — QC Carga normal — 14/12/2026

El usuario consultó q12 y q13 juntos. Para `tipo=carga` y días `197..203`, q12 no aportó filas y q13 contiene **53**, igual que la app. La salida completa incluye `H26/1167` en día 197; una lectura manual anterior lo había omitido por error.

Las 20 filas de hoy (día 197 / 14/12) coinciden con SQL. La diferencia semanal de dos está en `26EC0175` y `26EC0176`: Firebase tiene cada código en día 197 y también en día 199, mientras la consulta SQL actual solo los devuelve para día 197. Para determinar si los registros adicionales proceden de otras líneas GS y si guardan inspecciones, revisar `gsDetalles.idLineaCarga` y los campos QC antes de cualquier eliminación.


### Origen de las dos líneas Carga normal fuera de la consulta SQL

La inspección de cuatro registros Firebase mostró que las dos partidas adicionales en día QC 199 (16/12) proceden de líneas GS activas: `26006875-5` (`26EC0175`, 243 bandejas) y `26006875-6` (`26EC0176`, 33 bandejas). No son filas residuales. La consulta SQL de Carga normal usada para el contraste las excluía mediante `NOT EXISTS` sobre `p-injertos`, mientras la app las tiene como `tipo=carga`. Verificar directamente `PIN_PAR` para estas dos partidas antes de decidir si, conforme al criterio acordado, deben clasificarse como Carga Injerto.


### Corrección: Carga normal EC0175/EC0176 no están en p-injertos

El usuario consultó `p-injertos` para `26EC0175` y `26EC0176`; resultado: cero filas. Por tanto, la hipótesis de que `NOT EXISTS` las excluyera por pertenecer a injertos era incorrecta. Las entradas Firebase provienen de líneas históricas `26006875-5` y `26006875-6`; revisar si esas líneas siguen existiendo en `p-carga_pca_par`. Si ya no existen, son snapshots residuales en Firebase; si siguen, investigar qué otro filtro las omitió de la consulta SQL semanal.


### Confirmación de líneas residuales — Carga normal — 14/12/2026

La consulta actual de GS para la carga `26006875` devuelve solo las líneas `-1` a `-4`; `26006875-5` (`26EC0175`) y `26006875-6` (`26EC0176`) ya no existen en `p-carga_pca_par`. Firebase todavía conserva ambas como QC Carga normal en día 199 (16/12), con `observaciones` vacío y sin otros valores QC informados. Queda confirmada la diferencia semanal de dos como datos residuales en Firebase, no como partidas actuales de GS.


## Aprendizajes para las próximas comprobaciones

- Comparar siempre el mismo rango y la fecha operativa que usa cada QC: Preinjerto Patrón y Variedad usan `PAR_FECE - 1`; Túnel usa `PIN_FECP`; Carga Injerto usa `PAR_FECE - 2`; Carga normal usa `PCA_FEC - 2`.
- Si app y SQL difieren, cotejar primero los IDs guardados en Firebase con las líneas actuales de GS y, si falta el registro activo, consultar también el histórico. Una tarjeta que sigue en Firebase no demuestra que la línea siga existiendo en GS.
- No borrar una fila residual sin comprobar antes si tiene datos QC. Para esta semana, los cuatro residuos identificados tenían sus casos concretos documentados; las dos filas residuales de Carga normal no tenían valores QC cumplimentados.
- Resultado de la semana QC 14–20/12/2026: los recuentos de hoy coinciden en los cinco módulos. Variedad (110), Túnel (39) y Carga Injerto (8) coinciden también en el total semanal. Patrón (48 SQL frente a 50 app) conserva dos filas Firebase huérfanas; Carga normal (51 filas actuales SQL frente a 53 app) conserva dos filas cuyas líneas ya no existen en el detalle actual GS.
- No interpretar las diferencias semanales como pérdida de importación antes de comprobar si son residuos históricos de Firebase. El siguiente arreglo técnico debe tratar explícitamente las filas que desaparecen de la fuente y preservar las inspecciones existentes cuando corresponda.
