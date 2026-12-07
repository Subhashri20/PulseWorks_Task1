import { apiRequest } from './api'

export function getCurrentUser() {
  return apiRequest('/auth/me')
}

export function login(credentials) {
  return apiRequest('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials)
  })
}

export function register(details) {
  return apiRequest('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(details)
  })
}

export function logout() {
  return apiRequest('/auth/logout', { method: 'POST' })
}
