import { request } from './client.js'

// All organizer calls go through request(): it adds the token and logs out on 401
// status: 'needs_info', 'ready' or 'published' for one tab of My drafts; nothing for every draft
export const getDrafts = (status) =>
  request(status ? `/api/organizer/drafts?status=${status}` : '/api/organizer/drafts')

export const createDraft = (prompt) =>
  request('/api/organizer/drafts', { method: 'POST', body: { prompt } })

export const getDashboard = () => request('/api/organizer/dashboard')

export const getAgency = () => request('/api/organizer/me')

export const updateAgency = (agency) =>
  request('/api/organizer/me', { method: 'PUT', body: agency })

// ---------- draft chat ----------

export const getDraftChat = (id) => request(`/api/organizer/drafts/${encodeURIComponent(id)}`)

export const sendMessage = (id, text) =>
  request(`/api/organizer/drafts/${encodeURIComponent(id)}/messages`, { method: 'POST', body: { text } })

// asks Itera again after it failed to answer (the organizer's message is already saved)
export const retryMessage = (id) =>
  request(`/api/organizer/drafts/${encodeURIComponent(id)}/messages`, { method: 'POST', body: { retry: true } })

export const updateDraft = (id, fields) =>
  request(`/api/organizer/drafts/${encodeURIComponent(id)}`, { method: 'PATCH', body: fields })

export const publishDraft = (id) =>
  request(`/api/organizer/drafts/${encodeURIComponent(id)}/publish`, { method: 'POST' })

export const searchChats = (q) => request(`/api/organizer/search?q=${encodeURIComponent(q)}`)