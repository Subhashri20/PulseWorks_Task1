import { apiRequest } from './api'

export function isDocumentFile(file) {
  if (!file) return false
  const name = (file.name || '').toLowerCase()
  const mime = file.type || ''
  return (
    mime === 'application/pdf' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'text/plain' ||
    name.endsWith('.pdf') ||
    name.endsWith('.docx') ||
    name.endsWith('.txt')
  )
}

export function uploadDocument(file, taskId) {
  const body = new FormData()
  body.append('document', file)
  if (taskId) body.append('taskId', taskId)
  return apiRequest('/documents/upload', { method: 'POST', body })
}

export function getDocuments(taskId) {
  const query = taskId ? `?taskId=${encodeURIComponent(taskId)}` : ''
  return apiRequest(`/documents${query}`)
}

export function askDocumentQuestion(documentId, question) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question })
  })
}

export function deleteDocument(documentId) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}`, {
    method: 'DELETE'
  })
}
