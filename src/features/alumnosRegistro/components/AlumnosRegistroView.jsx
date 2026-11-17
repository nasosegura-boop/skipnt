import { createColumnHelper } from '@tanstack/react-table'
import { students } from '../../../shared/data/mockData.js'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'
import { StatusBadge } from '../../../shared/components/StatusBadge.jsx'
import { TanStackTable } from '../../../shared/components/TanStackTable.jsx'
import { FingerPrintCaptureCard } from './FingerPrintCaptureCard.jsx'

const column = createColumnHelper()
const studentColumns = [
  column.display({ id: 'selection', header: 'Sel.', cell: () => <input type="radio" name="student" disabled aria-label="Seleccionar alumno" /> }),
  column.accessor('control', { header: 'No. de control' }),
  column.accessor('nombre', { header: 'Nombre completo', cell: (info) => `${info.getValue()} ${info.row.original.apellido}` }),
  column.accessor('grupo', { header: 'Grado y grupo' }),
  column.display({ id: 'access', header: 'Acceso puerta', cell: () => <StatusBadge status="En línea" label="Habilitado" /> }),
]

function StudentDirectory() {
  return (
    <ClayCard className="directory-card">
      <div className="section-heading"><div><span className="section-eyebrow">PADRÓN ESTUDIANTIL</span><h2>Administración de alumnos</h2><p>Consulta del registro escolar · Datos de muestra</p></div><span className="count-chip">{students.length} registros</span></div>
      <div className="directory-toolbar"><input aria-label="Buscar alumno" placeholder="Buscar por nombre, apellido, control o grupo..." disabled /><div className="student-actions"><button type="button" className="button-primary" disabled>Modificar</button><button type="button" className="button-warning" disabled>Restringir</button><button type="button" className="button-danger" disabled>Eliminar</button></div></div>
      <TanStackTable data={students} columns={studentColumns} />
      <p className="disabled-hint">Acciones y búsqueda deshabilitadas: esta pantalla es únicamente de referencia.</p>
    </ClayCard>
  )
}

function StudentRegistration() {
  return (
    <div className="view-stack">
      <div className="page-heading"><div><span className="section-eyebrow">PADRÓN ESTUDIANTIL</span><h1>Registro del alumno</h1><p>Vista previa del formulario académico y módulo biométrico.</p></div><span className="count-chip">Alta de alumno</span></div>
      <div className="registration-layout">
        <ClayCard className="student-form-card">
          <div className="section-heading"><div><h2>Datos académicos y personales</h2><p>Información general del estudiante</p></div><span className="form-step">01 <span>/ 02</span></span></div>
          <div className="form-grid">
            <label>Nombre(s) del alumno<input placeholder="Ej. Camila" disabled /></label>
            <label>Apellidos del alumno<input placeholder="Ej. Morales Ortiz" disabled /></label>
            <label>Número de control<input placeholder="Ej. 21430099" disabled /></label>
            <label>Grado y grupo<input placeholder="Ej. 3°B" disabled /></label>
          </div>
          <div className="form-footer"><span>La información no se guardará en esta versión.</span><button type="button" className="button-primary" disabled>Guardar registro</button></div>
        </ClayCard>
        <FingerPrintCaptureCard />
      </div>
    </div>
  )
}

export function AlumnosRegistroView({ mode = 'directory' }) {
  return mode === 'register' ? <StudentRegistration /> : <div className="view-stack"><div className="page-heading"><div><span className="section-eyebrow">ADMINISTRACIÓN ESCOLAR</span><h1>Alumnos</h1><p>Directorio académico y estado de acceso.</p></div></div><StudentDirectory /></div>
}