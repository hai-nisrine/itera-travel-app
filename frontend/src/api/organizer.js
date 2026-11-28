import { request } from './client.js'

// All organizer calls go through request(): it adds the token and logs out on 401
export const getDrafts = () => request('/api/organizer/drafts')

export const createDraft = (prompt) =>
  request('/api/organizer/drafts', { method: 'POST', body: { prompt } })