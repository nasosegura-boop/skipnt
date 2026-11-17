import { nodes } from '../../../shared/data/mockData.js'

export function ActiveESPNodes() {
  return (
    <section className="nodes-panel">
      <div className="nodes-title"><span>Dispositivos ESP32</span><span className="nodes-online">3 en línea</span></div>
      {nodes.map((node) => (
        <div className="node-row" key={node.id}>
          <span className="node-status"><i className="status-dot dot-good" /></span>
          <div className="node-info"><strong>{node.puerta}</strong><small>{node.id} · Batería {node.battery}%</small>
            <span className="battery-track"><i style={{ width: `${node.battery}%` }} /></span>
          </div>
        </div>
      ))}
    </section>
  )
}