const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/+$/, '')

async function request(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, options)
  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const payload = await response.json()
      if (typeof payload?.error?.message === 'string') message = payload.error.message
    } catch {
      // Keep the HTTP status message when the server response is not JSON.
    }
    throw new Error(message)
  }
  if (response.status === 204) return null
  const payload = await response.json()
  return payload.data
}

export function getTasks() {
  return request('/tasks', { headers: { Accept: 'application/json' } })
}

export function createTask(task, attachment) {
  const body = new FormData()
  Object.entries(task).forEach(([key, value]) => body.append(key, value))
  body.append('attachment', attachment)
  return request('/tasks', { method: 'POST', body })
}

export function updateTask(id, changes) {
  return request(`/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(changes)
  })
}

export function deleteTask(id) {
  return request(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
