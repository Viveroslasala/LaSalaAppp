# Mantenimiento de parcelas en la vista de PEÓN

## Acceso inferior retirado

El acceso «Mantenimiento de parcelas» de Inicio abría un panel independiente mediante
`showMantenimientoPeonModule`. Se habilitaba cuando el usuario no tenía tareas
operativas activas. Con tareas pendientes o iniciadas se deshabilitaba y mostraba
«Completa todas tus tareas primero».

El panel utilizaba `renderMantenimientoColgandoHTML`, que presenta tickets
activos agrupados por estado y permite buscar. Es una vista de gestión más amplia
que la lista personal del peón. El acceso inferior y su mensaje se han retirado
de Inicio.

## Circuito que permanece

Al terminar las tareas operativas, el bloque «Continuar» abre el mantenimiento
personal en la propia pantalla. Se muestran únicamente los tickets asignados al
usuario, sin los cerrados ni archivados.

- `asignado`: permite iniciar y registra la hora de inicio.
- `en_proceso`: permite completar mediante firma.
- `cerrado`: conserva hora de fin, fecha y firmante en el registro.

Las transiciones comprueban el rol, el responsable y el estado actual al guardar.
Si otro usuario ha cambiado el ticket, se informa y se recargan los datos.

La gestión de tickets por ADMIN/TÉCNICO se mantiene independiente del acceso
retirado. La retirada del botón no modifica los tickets existentes.
