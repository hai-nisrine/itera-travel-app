import { request } from './client.js'

// All organizer calls go through request(): it adds the token and logs out on 401
// status: 'needs_info' or 'ready' for one tab of My drafts, nothing for all drafts
export const getDrafts = (status) =>
  request(status ? `/api/organizer/drafts?status=${status}` : '/api/organizer/drafts')

export const createDraft = (prompt) =>
  request('/api/organizer/drafts', { method: 'POST', body: { prompt } })

export const getDashboard = () => request('/api/organizer/dashboard')

export const getAgency = () => request('/api/organizer/me')

export const updateAgency = (agency) =>
  request('/api/organizer/me', { method: 'PUT', body: agency })