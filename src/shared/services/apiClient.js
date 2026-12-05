export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5263/api/v1').replace(/\/$/, '')

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (!response.ok) {
    const body = await response.text()
    let message = body || `Error HTTP ${response.status}`
    try {
      const parsed = JSON.parse(body)
      message = parsed.title ?? parsed.detail ?? parsed.message ?? parsed.estado ?? body
    } catch {
      // The API also returns plain-text validation messages.
    }
    const error = new Error(message)
    error.status = response.status
    throw error
  }

  if (response.status === 204) return null
  const body = await response.text()
  return body ? JSON.parse(body) : null
}

export const api = {
  getPersons: (options) => request('/persons', options),
  getPerson: (numControl, options) => request(`/persons/${encodeURIComponent(numControl)}`, options),
  createPerson: (person) => request('/persons', { method: 'POST', body: JSON.stringify(person) }),
  updatePerson: (numControl, person) => request(`/persons/${encodeURIComponent(numControl)}`, { method: 'PUT', body: JSON.stringify(person) }),
  deletePerson: (numControl) => request(`/persons/${encodeURIComponent(numControl)}`, { method: 'DELETE' }),
  getFingerprints: (numControl, options) => request(`/fingerprints/persona/${encodeURIComponent(numControl)}`, options),
  requestFingerprintEnrollment: (espId, numControl) => request(`/fingerprints/enrolar/${espId}/${encodeURIComponent(numControl)}`, { method: 'POST' }),
  getDevices: (options) => request('/devices', options),
  getRecentAttendance: (options) => request('/attendance', options),
}
