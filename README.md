# Control de Asistencia ESP32

Prototipo visual para un sistema escolar de asistencia biométrica IoT. Incluye vistas de docente y administración con datos de ejemplo; no se conecta a ESP32, no guarda cambios y no utiliza base de datos.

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
- **Marco común:** reloj del sistema, selector de rol y tema claro/oscuro.
