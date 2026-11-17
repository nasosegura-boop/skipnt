import { ClayCard } from '../../../shared/components/ClayCards.jsx'

export function FingerPrintCaptureCard() {
  const steps = ['1ª toma', '2ª toma', '3ª toma']
  return (
    <ClayCard className="fingerprint-card">
      <span className="section-eyebrow">MÓDULO BIOMÉTRICO ESP32</span>
      <div className="fingerprint-illustration" aria-hidden="true">⌁</div>
      <h2>Captura de huella</h2>
      <p>La captura de muestras se habilitará en una etapa posterior.</p>
      <div className="fingerprint-progress"><span>Progreso de captura</span><strong>0 / 3</strong></div>
      <div className="progress-track"><span style={{ width: '0%' }} /></div>
      <div className="capture-steps">{steps.map((step) => <span key={step}>{step}</span>)}</div>
      <button className="button-primary capture-button" type="button" disabled>Capturar huella (1/3)</button>
      <button className="button-quiet reset-capture" type="button" disabled>Reiniciar lecturas</button>
    </ClayCard>
  )
}