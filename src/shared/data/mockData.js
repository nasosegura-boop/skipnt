export const students = [
  { id: 1, nombre: 'Valeria', apellido: 'Hernández Ruiz', control: '21430018', grupo: '3°B', calificacion: 9.2, asistencias: 28, retardos: 1, justificaciones: 0, estado: 'Aprobado', hoy: 'Asistencia', hora: '10:02:14' },
  { id: 2, nombre: 'Diego', apellido: 'Ramírez Soto', control: '21430022', grupo: '3°B', calificacion: 7.8, asistencias: 24, retardos: 4, justificaciones: 1, estado: 'Aprobado', hoy: 'Retardo', hora: '10:12:45' },
  { id: 3, nombre: 'Fernanda', apellido: 'López Cruz', control: '21430009', grupo: '3°B', calificacion: 9.8, asistencias: 30, retardos: 0, justificaciones: 0, estado: 'Aprobado', hoy: 'Asistencia', hora: '09:58:30' },
  { id: 4, nombre: 'Emiliano', apellido: 'Torres Vega', control: '21430031', grupo: '3°B', calificacion: 6.1, asistencias: 18, retardos: 6, justificaciones: 0, estado: 'Reprobado', hoy: 'Falta', hora: '--:--' },
  { id: 5, nombre: 'Sofía', apellido: 'Mendoza Paz', control: '21430014', grupo: '3°B', calificacion: 8.5, asistencias: 26, retardos: 2, justificaciones: 2, estado: 'Aprobado', hoy: 'Justificado', hora: '10:05:10' },
  { id: 6, nombre: 'Mateo', apellido: 'García León', control: '21430040', grupo: '2°A', calificacion: 5.9, asistencias: 15, retardos: 3, justificaciones: 1, estado: 'Reprobado', hoy: 'Falta', hora: '--:--' },
]

export const groups = [
  { id: '3B', grado: '3°B', materia: 'Matemáticas III', aula: 'Aula A-3', horario: '10:00 – 11:00', alumnos: 32, asistencia: 87, horaEntrada: '10:00', minAsistencias: 24, puerta: 'Bloqueo activo' },
  { id: '2A', grado: '2°A', materia: 'Álgebra Lineal', aula: 'Aula B-1', horario: '11:00 – 12:00', alumnos: 28, asistencia: 79, horaEntrada: '11:00', minAsistencias: 22, puerta: 'Acceso libre' },
  { id: '1C', grado: '1°C', materia: 'Aritmética Básica', aula: 'Aula A-1', horario: '12:00 – 13:00', alumnos: 30, asistencia: 93, horaEntrada: '12:00', minAsistencias: 25, puerta: 'Bloqueo activo' },
]

export const teachers = [
  { id: 'T1', nombre: 'Mtro. Alan Reyes', iniciales: 'AR', area: 'Matemáticas', correo: 'alan.reyes@escuela.edu.mx', grupos: ['3°B · Matemáticas III', '2°A · Álgebra Lineal', '1°C · Aritmética Básica'], asistencia: 'Validada' },
  { id: 'T2', nombre: 'Mtra. Laura Sánchez', iniciales: 'LS', area: 'Física y Química', correo: 'laura.sanchez@escuela.edu.mx', grupos: ['3°A · Física II', '2°B · Química General'], asistencia: 'Pendiente' },
  { id: 'T3', nombre: 'Ing. Roberto Díaz', iniciales: 'RD', area: 'Informática e IoT', correo: 'roberto.diaz@escuela.edu.mx', grupos: ['3°B · Taller de Electrónica', '1°A · Computación'], asistencia: 'Validada' },
]

export const classrooms = [
  { id: 'A3', nombre: 'Aula A-3', clase: '3°B · Matemáticas III', docente: 'Mtro. Alan Reyes', ultima: '10:12:45 · Diego Ramírez Soto', nod: 'ESP32-A3', entradas: [
    { alumno: 'Fernanda López Cruz', control: '21430009', hora: '09:58:30', estado: 'Asistencia' },
    { alumno: 'Valeria Hernández Ruiz', control: '21430018', hora: '10:02:14', estado: 'Asistencia' },
    { alumno: 'Sofía Mendoza Paz', control: '21430014', hora: '10:05:10', estado: 'Justificado' },
    { alumno: 'Diego Ramírez Soto', control: '21430022', hora: '10:12:45', estado: 'Retardo' },
  ] },
  { id: 'B1', nombre: 'Aula B-1', clase: '2°A · Álgebra Lineal', docente: 'Mtro. Alan Reyes', ultima: '09:04:12 · Mateo García León', nod: 'ESP32-B1', entradas: [
    { alumno: 'Mateo García León', control: '21430040', hora: '09:04:12', estado: 'Asistencia' },
  ] },
  { id: 'LAB1', nombre: 'Laboratorio IoT-1', clase: '3°B · Taller de Electrónica', docente: 'Ing. Roberto Díaz', ultima: '08:16:20 · Emiliano Torres Vega', nod: 'ESP32-L1', entradas: [
    { alumno: 'Valeria Hernández Ruiz', control: '21430018', hora: '08:01:55', estado: 'Asistencia' },
    { alumno: 'Emiliano Torres Vega', control: '21430031', hora: '08:16:20', estado: 'Retardo' },
  ] },
]

export const activeClasses = [
  { docente: 'Mtro. Alan Reyes', grupo: '3°B · Matemáticas III', aula: 'Aula A-3', ultimoAlumno: 'Valeria Hernández · 10:34:10' },
  { docente: 'Ing. Roberto Díaz', grupo: '3°B · Taller de Electrónica', aula: 'Laboratorio IoT-1', ultimoAlumno: 'Emiliano Torres · 10:18:42' },
]

export const nodes = [
  { id: 'ESP32-A3', puerta: 'Puerta Aula A-3', status: 'En línea', battery: 86 },
  { id: 'ESP32-B1', puerta: 'Puerta Aula B-1', status: 'En línea', battery: 72 },
  { id: 'ESP32-L1', puerta: 'Laboratorio IoT-1', status: 'En línea', battery: 94 },
]

export const recentExceptions = [
  { alumno: 'Diego Ramírez Soto', fecha: '17 nov 2026', motivo: 'Cita médica matutina' },
  { alumno: 'Sofía Mendoza Paz', fecha: '14 nov 2026', motivo: 'Actividad representativa escolar' },
]
