# Preparación PRD — 19/12/2026

## Verificado
- Candidato incorpora clasificación de regante TEST 2d92877. Cuatro pruebas de regante superadas en revisión anterior.
- Verificados dos tests Node de rutas y claims con claves RSA y fetch simulados.
- Corregido el verificador compartido para rechazar tokens cuando VIGUERAPP_ENV falta o no es prd. Rechaza claims test.
- Revisión de literales RTDB en API/lib modificados. Los dos accesos raíz corresponden a autenticación e identidad. Los demás literales detectados apuntan a /prd.
- Vercel PRD tiene variables FIREBASE_SERVICE_ACCOUNT_JSON y VIGUERAPP_ENV en producción y preview. Valores secretos sin inspeccionar.

## Pendiente
- Comprobar reglas RTDB desplegadas con pruebas de denegación entre entornos y por rol. La revisión de literales no cubre toda la superficie de acceso del navegador.
- Verificar build del último SHA y sesiones reales por rol en ventana autorizada.
- Verificar permisos y variables GRAPH_QC_* para fotos SharePoint. No figuran en el listado PRD.
- Revisar diferencias propias del PRD anterior, dominio y rama de producción.
- Importador Windows preparado previamente. Instalación, permisos GS y ejecución real pendientes. No se dispone de la máquina Windows en este entorno.
- Revisar respaldo y conflictos antes de migrar datos. No ejecutar migración hasta ventana autorizada.

## Puesta en marcha
1. Congelar versión y revisar PR #11.
2. Validar reglas, credenciales, fotos y permisos por rol.
3. En ventana acordada, respaldar, revisar simulación de migración y copiar nodos aprobados.
4. Promover tras aceptación, ejecutar sincronización supervisada y habilitar tarea Windows.
5. Ante fallo, detener tarea y escrituras, restaurar despliegue anterior y reconciliar datos desde respaldo.
