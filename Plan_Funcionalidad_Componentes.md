# Plan de componentes para habilitar funcionalidad

## Alcance actual

El sistema es un prototipo de interfaz: los datos viven en `src/shared/data/mockData.js`, las tablas solo presentan registros y los controles de operaciones están deshabilitados. No hay API, base de datos, autenticación ni conexión MQTT. Este documento enumera los componentes que deberán cambiarse —y los que faltan por crear— al implementar esas capacidades.

## Componentes existentes que requieren cambios

### Aplicación y navegación

| Componente | Trabajo pendiente para habilitar funcionalidad |
|---|---|
| `src/app/App.jsx` | **Implementado parcialmente:** rutas por perfil `/docente` y `/admin`, navegación de secciones y redirección de `/` a `/docente`. Pendiente: autenticar usuarios, cargar roles/permisos reales y conectar estados globales y estados de carga/error. |
| `src/features/navigation/components/TopBar.jsx` | Obtener identidad y rol de la sesión; mantener el reloj, pero indicar la hora y zona horaria configuradas por el sistema. El selector de tema ya funciona localmente; decidir si se conserva entre sesiones. |
| `src/features/navigation/components/SideBar.jsx` | Mostrar perfil y opciones según permisos reales; enlazar el cierre de sesión; conservar el resumen de dispositivos y enlazarlo al monitor completo. |
| `src/features/navigation/components/SideBarNavItems.jsx` | Convertir los botones actuales en rutas y filtrar elementos por permisos, no solo por el rol seleccionado en pantalla. |
| `src/features/navigation/components/ActiveESPNodes.jsx` | Reemplazar la lista fija por el estado MQTT de los nodos: conexión, última comunicación, batería y aula asociada; definir estados de desconexión y datos vencidos. |
| `src/features/navigation/index.js`, `src/features/navigation/index.jsx` | Mantener los exports públicos cuando se agreguen rutas, layouts o componentes nuevos; consolidar ambos barrels si se adopta un único punto de entrada. |

### Vistas del docente

| Componente | Trabajo pendiente para habilitar funcionalidad |
|---|---|
| `src/features/dashboardPrincipal/components/PrincipalView.jsx` | Obtener métricas y asistencia del grupo seleccionado; conectar los siete filtros definidos en el plan; actualizar los datos con eventos nuevos sin recargar la vista. |
| `src/features/dashboardPrincipal/components/ClasesJustoAhora.jsx` | Alimentar las tarjetas con el horario vigente y entradas recientes; habilitar anterior/siguiente y estados vacíos o sin clases activas. |
| `src/features/grupos/components/GruposView.jsx` | Cargar grupos y alumnos; hacer persistentes la selección y configuración de la clase; implementar filtros, hora límite, asistencias mínimas, control de puerta y exportación. |
| `src/features/grupos/components/ExcepcionesPanel.jsx` | Validar y registrar excepciones, mostrar confirmación/errores y actualizar la lista desde la fuente de datos. |
| `src/features/calendario/components/calendarioView.jsx` | **Implementado parcialmente:** generar el mes/año, navegar meses y seleccionar fechas; los estados y horarios aún son fixtures. Pendiente: cargar el calendario lectivo real y guardar/consultar la validación del docente. |

### Vistas del administrador

| Componente | Trabajo pendiente para habilitar funcionalidad |
|---|---|
| `src/features/docentes-admin/components/DocentesView.jsx` | Cargar docentes, habilitar selección real de docente, filtrar sus grupos y alumnos y consultar asistencia por clase. |
| `src/features/salones-admin/components/SalonesView.jsx` | Cargar aulas y eventos de entrada; conectar el filtro y la selección con datos reales; habilitar alta de aula y estados del nodo asignado. |
| `src/features/alumnosRegistro/components/AlumnosRegistroView.jsx` | Habilitar búsqueda y selección de alumnos, guardar altas y cambios, y conectar las acciones de modificar, restringir y eliminar a los permisos correspondientes. |
| `src/features/alumnosRegistro/components/FingerPrintCaptureCard.jsx` | Sustituir la simulación visual por el protocolo de captura del lector; manejar progreso, cancelación, errores del dispositivo y confirmación de enrolamiento. |
| `src/features/alumnosRegistro/components/ModifyStudentModal.jsx` *(crear)* | Modal para editar datos y solicitar una recaptura biométrica. Este archivo no existe en el prototipo actual. |
| `src/features/alumnosRegistro/components/RestrictStudentModal.jsx` *(crear)* | Modal para capturar motivo, confirmar la restricción y mostrar el estado resultante. |
| `src/features/alumnosRegistro/components/DeleteStudentModal.jsx` *(crear)* | Confirmación explícita y resultado de eliminación, con controles de permisos y errores. |
| `src/features/salones-admin/components/AddSalonModal.jsx` *(crear)* | Formulario para nombre, ID de ESP32 y capacidad del aula; validar duplicados y confirmar el alta. El botón de alta actual es solo visual. |

### Componentes compartidos y datos

| Componente | Trabajo pendiente para habilitar funcionalidad |
|---|---|
| `src/shared/components/TanStackTable.jsx` | Agregar filtros controlados, ordenamiento, paginación y selección según las props de cada vista; contemplar carga, error y ausencia de resultados. La tabla actual únicamente renderiza filas. |
| `src/shared/components/StatusBadge.jsx` | Mapear los estados definitivos del dominio, incluidos conexión MQTT, dato vencido, captura biométrica y estados administrativos. |
| `src/shared/components/ClayCards.jsx` | Mantener su rol visual; agregar únicamente estados accesibles de carga, selección o deshabilitado cuando los requieran las vistas. |
| `src/shared/data/mockData.js` | Dejar de ser la fuente de producción. Sustituir su consumo por servicios; conservarla como fixture para desarrollo y pruebas. |
| `src/features/*/index.js` | Actualizar los barrels de cada feature para exportar sus vistas y componentes públicos sin importar archivos internos de otro feature. |

## Módulos de aplicación que faltan por crear

Estos módulos no son vistas nuevas de negocio; separan el transporte y el estado para que las pantallas no dependan directamente de la API o el broker:

- `src/shared/services/apiClient.js`: cliente HTTP común, manejo explícito de errores y configuración de la API.
- `src/shared/services/mqttClient.js`: conexión/desconexión MQTT, suscripciones, reconexión y distribución de mensajes.
- `src/shared/hooks/useEspNodes.js`: estado de nodos derivado de mensajes y marca de última recepción.
- `src/shared/data/` o fixtures de pruebas: conjuntos de datos de ejemplo desacoplados de las pantallas.
- `src/app/DocenteLayout.jsx` y `src/app/AdminLayout.jsx` *(opcionales)*: layouts separados si las rutas y permisos hacen crecer `App.jsx`. Actualmente la aplicación usa un único shell.
- `src/app/VerificationGateModal.jsx` *(si se requiere)*: compuerta de acceso administrativo descrita en `Plan.md`; no está implementada.
- `src/shared/utils/exportExcel.js` *(si se requiere)*: exportación; el prototipo actual no descarga archivos.

## Orden sugerido de implementación

1. **Contratos y servicios:** definir entidades, endpoints, errores y permisos; introducir servicios manteniendo fixtures para desarrollo.
2. **Lectura de datos:** conectar tablas, métricas, grupos, calendario, docentes y salones; agregar estados de carga, error y vacío.
3. **Operaciones del administrador:** altas, edición, restricciones y eliminación con validación y confirmación.
4. **Integración de ESP32:** conectar el monitor MQTT y luego captura biométrica y eventos de asistencia.
5. **Validación:** probar permisos por rol, errores de red, reconexión, datos vencidos, accesibilidad y diseño responsive.

## Recomendación para monitorear MQTT y completar “Nodos ESP32”

En la interfaz, conservar `ActiveESPNodes.jsx` como **resumen compacto al pie de la barra lateral** y agregar una vista administrativa dedicada, por ejemplo `src/features/dispositivos-admin/components/DispositivosView.jsx`, accesible desde una nueva opción **Dispositivos ESP32**. Ahí conviene mostrar estado conectado/desconectado, última comunicación, batería, intensidad de señal, aula, versión de firmware y una bitácora reciente de eventos. El resumen lateral puede enlazar a esa vista.

Para el primer prototipo de telemetría, **Node-RED Dashboard** es un lugar práctico para visualizar mensajes, estados y gráficos MQTT junto al broker. Para diagnóstico técnico de tópicos y payloads, usar **MQTT Explorer** en el entorno de desarrollo; no sustituye al monitor dentro del sistema. Si se requiere un tablero operativo persistente con métricas históricas, considerar **Grafana** conectado a un almacenamiento de series temporales.

La aplicación web debería consumir MQTT mediante **WebSockets seguros (WSS)** y, preferentemente, a través de un servicio/backend que controle las credenciales. No incluir usuario, contraseña ni secretos del broker en el código del frontend. Definir los tópicos y su formato antes de conectar `ActiveESPNodes.jsx`; por ejemplo:

- `escuela/esp32/{deviceId}/status`
- `escuela/esp32/{deviceId}/telemetry`
- `escuela/esp32/{deviceId}/events`

La tarjeta lateral se debe considerar “sin datos” o “desconectada” cuando no reciba una actualización dentro del intervalo acordado, en lugar de conservar indefinidamente el último estado como si siguiera vigente.
