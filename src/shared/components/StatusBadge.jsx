const statusClass = {
  Asistencia: 'good',
  Aprobado: 'good',
  Validada: 'good',
  'En línea': 'good',
  Retardo: 'warning',
  Pendiente: 'warning',
  'Acceso libre': 'warning',
  Falta: 'bad',
  Reprobado: 'bad',
  Restringido: 'bad',
  Justificado: 'justified',
  'Bloqueo activo': 'justified',
}

export function StatusBadge({ status, label }) {
  const kind = statusClass[status] ?? 'neutral'
  return <span className={`status-badge badge-${kind}`}><span className="status-dot" />{label ?? status}</span>
}