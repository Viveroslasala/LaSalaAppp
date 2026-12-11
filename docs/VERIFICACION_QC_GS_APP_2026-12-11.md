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

