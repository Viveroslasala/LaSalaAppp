
### Escrituras restantes PRD — 21/12/2026

- Candidata `release/viguerapp-prd-2027-01-04`: presencia, índice de abonos, asignaciones de injerto/carga, sala en vivo, comprobaciones, partidas y eventos de riego pasan por API autenticada.
- Avisos mediante API con buzón propio para usuarios y lectura administrativa. Suscripciones push limitadas al usuario. Se retiró el envío al worker compartido y se preparó envío PRD con VAPID independiente.
- Fotografías nuevas de partidas en la biblioteca PRD mediante Graph, con referencias en RTDB. Se conservan las fotos históricas. Las nuevas fotos QC siguen su circuito SharePoint.
- PDF de Control e índice pasan por API autenticada. El guardado admite hasta 2,9 millones de caracteres base64 por PDF. Los documentos mayores requieren otro circuito de carga.
- Pruebas locales correctas, 30 pruebas JavaScript, 14 Python y sintaxis de los scripts inline. Emulador RTDB con el borrador final correcto, incluidos permisos de PDF, partidas, sincronización y buzones. Sesión temporal detenida.
- Pendiente validar en un despliegue aislado los flujos completos por rol, la subida y lectura real de fotos de partidas, la fecha técnico del cargador sobre partidas aún no existentes en RTDB y las cargas de PDF. El push requiere configurar VAPID_PRD_PUBLIC_KEY, VAPID_PRD_PRIVATE_KEY y VAPID_PRD_SUBJECT propios de PRD.
- Revisar tamaños de los nodos de partidas y límites de cuerpo de las API antes de migrar. Reglas en borrador. TEST intacto. PRD sigue sin activar, sin reglas publicadas y sin datos migrados.
