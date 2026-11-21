import { StatusBadge } from './StatusBadge.jsx'

export function ClayCard({ children, className = '', ...props }) {
  return <section className={`clay-card ${className}`} {...props}>{children}</section>
}

export function MetricClayCard({ title, value, note, status = 'good', icon }) {
  return (
    <ClayCard className="metric-card">
      <div className="metric-top">
        <span className={`metric-icon metric-${status}`}>{icon}</span>
        <StatusBadge status={status} label={note} />
      </div>
      <p className="metric-label">{title}</p>
      <strong className="metric-value">{value}</strong>
    </ClayCard>
  )
}

export function EntityClayCard({ title, subtitle, metaItems = [], statusBadge, selected = false, onSelect, actionLabel, onAction }) {
  const Tag = onSelect ? 'div' : 'article'
  return (
    <Tag
      className={`clay-card entity-card${selected ? ' entity-selected' : ''}${onSelect ? ' entity-clickable' : ''}`}
      onClick={onSelect}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={onSelect ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      } : undefined}
    >
      <div className="entity-heading">
        <div><h3>{title}</h3><p>{subtitle}</p></div>
        {statusBadge && <StatusBadge {...statusBadge} />}
      </div>
      <div className="entity-meta">
        {metaItems.map(([label, value]) => <div className="meta-row" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      {actionLabel && <button type="button" className="group-today-button" onClick={(event) => {
        event.stopPropagation()
        onAction?.()
      }}>{actionLabel}</button>}
    </Tag>
  )
}