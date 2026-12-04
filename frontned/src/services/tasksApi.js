import { apiRequest } from './api'

export function getTasks() {
  return apiRequest('/tasks')
}

export function createTask(task, attachment) {
  const body = new FormData()
  Object.entries(task).forEach(([key, value]) => body.append(key, value))
  if (attachment) body.append('attachment', attachment)
  return apiRequest('/tasks', { method: 'POST', body })
}

export function updateTask(id, changes) {
  return apiRequest(`/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes)
  })
}

export function deleteTask(id) {
  return apiRequest(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function summarizeTask(id) {
  return apiRequest(`/ai/tasks/${encodeURIComponent(id)}/summarize`, {
    method: 'POST'
  })
}
