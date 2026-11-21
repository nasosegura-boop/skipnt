# Control de Asistencia ESP32

Prototipo visual para un sistema escolar de asistencia biométrica IoT. Incluye vistas de docente y administración con datos de ejemplo; no se conecta a ESP32, no persiste cambios en un backend y no utiliza base de datos. El login actual es solo de demostración y no proporciona autenticación segura.

## Requisitos

- Node.js 20.19+ o 22.12+
- npm

## Ejecución local

```bash
npm install
npm run dev
```

Para validar la compilación de producción:

```bash
npm run build
```

## Vistas incluidas

- **Docente:** panel principal, grupos y calendario de validación.
- **Administrador:** directorio de docentes, salones, alumnos y registro del alumno.
- **Marco común:** reloj del sistema y tema claro/oscuro; el perfil se determina por la ruta.

## Rutas de perfiles

- `/login`: acceso de demostración para los perfiles disponibles.
- `/docente` y sus secciones `/docente/grupos` y `/docente/calendario`.
- `/admin` y sus secciones `/admin/grupos`, `/admin/calendario`, `/admin/docentes`, `/admin/salones`, `/admin/alumnos` y `/admin/registro`.
- La raíz `/` redirige a `/login`. Las rutas separan las vistas por perfil; la autenticación y autorización reales aún no están implementadas.

## Conectividad y datos

La propuesta de integración HTTP/MQTT, autenticación, endpoints y tablas de base de datos está documentada en [API_Conectividad_y_Esquema_BD.md](./API_Conectividad_y_Esquema_BD.md).
