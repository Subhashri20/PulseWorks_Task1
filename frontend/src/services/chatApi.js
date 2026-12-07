import { apiRequest } from './api'

export function getChatContacts() {
  return apiRequest('/chat/contacts')
}
