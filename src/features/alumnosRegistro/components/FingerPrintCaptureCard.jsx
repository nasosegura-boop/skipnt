import { useState } from 'react'
import { ClayCard } from '../../../shared/components/ClayCards.jsx'

export function FingerPrintCaptureCard({ initialProgress = 0, title = 'Captura de huella' }) {
  const [progress, setProgress] = useState(initialProgress)
  const steps = Array.from({ length: 5 }, (_, index) => `${index + 1}ª toma`)
  function capture() { setProgress((current) => Math.min(5, current + 1)) }
  return (
    <ClayCard className="fingerprint-card">
      <span className="section-eyebrow">MÓDULO BIOMÉTRICO ESP32</span>
      <div className="fingerprint-illustration" aria-hidden="true">⌁</div>
      <h2>{title}</h2>
      <p>Puedes registrar hasta 5 huellas para cada alumno.</p>
      <div className="fingerprint-progress"><span>Huellas registradas</span><strong>{progress} / 5</strong></div>
      <div className="progress-track"><span style={{ width: `${(progress / 5) * 100}%` }} /></div>
      <div className="capture-steps">{steps.map((step, index) => <span key={step} className={index < progress ? 'capture-active' : ''}>{step}</span>)}</div>
      <button className="button-primary capture-button" type="button" disabled={progress === 5} onClick={capture}>{progress === 5 ? 'Máximo de 5 huellas' : `Añadir huella (${progress + 1}/5)`}</button>
      <button className="button-quiet reset-capture" type="button" onClick={() => setProgress(0)}>Reiniciar lecturas</button>
    </ClayCard>
  )
}