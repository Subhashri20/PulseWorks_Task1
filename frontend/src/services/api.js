const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'https://pulseworks-task1-x30y.onrender.com').replace(/\/+$/, '')

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...options.headers
    }
  })

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const payload = await response.json()
      if (typeof payload?.error?.message === 'string') message = payload.error.message
    } catch {
      // Keep the HTTP status message when the server response is not JSON.
    }
    const error = new Error(message)
    error.status = response.status
    throw error
  }

  if (response.status === 204) return null
  const payload = await response.json()
  return payload.data
}
