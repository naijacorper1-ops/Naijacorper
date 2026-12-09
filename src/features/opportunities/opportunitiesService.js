// Opportunities API (see the "opportunities" section of the API docs).
//
// Admins publish straight away (status OPEN). Recruiters and businesses with
// a verified email, and verified corps members, are saved as PENDING until an
// admin approves. Statuses: PENDING | OPEN | CLOSED | REJECTED | REMOVED
import { api } from '../../lib/api'
import { pickList, pickOne } from '../../lib/content'

const page = (data) => ({ items: pickList(data, 'opportunities', 'items'), nextCursor: data?.nextCursor ?? null })
const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null))

// GET /opportunities  (OPEN only, newest first)
export async function listOpportunities({ type, mode, employmentType, state, q, cursor, pageSize }) {
  const { data } = await api.get('/opportunities', { params: clean({ type, mode, employmentType, state, q, cursor, pageSize }) })
  return page(data)
}

// GET /opportunities/mine  (every status)
export async function listMyOpportunities({ status, cursor }) {
  const { data } = await api.get('/opportunities/mine', { params: clean({ status, cursor }) })
  return page(data)
}

export async function getOpportunity(id) {
  const { data } = await api.get(`/opportunities/${id}`)
  return pickOne(data, 'opportunity')
}

export async function createOpportunity(body) {
  const { data } = await api.post('/opportunities', body)
  return pickOne(data, 'opportunity')
}

// PATCH /opportunities/{id}  (a non-admin edit sends an approved post back to PENDING)
export async function updateOpportunity(id, body) {
  const { data } = await api.patch(`/opportunities/${id}`, body)
  return pickOne(data, 'opportunity')
}

// PATCH /opportunities/{id}/status  { status: OPEN | CLOSED }
export async function setOpportunityStatus(id, status) {
  const { data } = await api.patch(`/opportunities/${id}/status`, { status })
  return pickOne(data, 'opportunity')
}

export async function deleteOpportunity(id) {
  await api.delete(`/opportunities/${id}`)
}

// ---------- admins ----------

export async function listAdminOpportunities({ status, type, q, cursor }) {
  const { data } = await api.get('/admin/opportunities', { params: clean({ status, type, q, cursor }) })
  return page(data)
}

export async function decideOpportunity(id, decision, reason) {
  const { data } = await api.patch(`/admin/opportunities/${id}/decision`, reason ? { decision, reason } : { decision })
  return data
}

export async function removeOpportunity(id, reason) {
  await api.patch(`/admin/opportunities/${id}/remove`, { reason })
}

export async function restoreOpportunity(id, reason) {
  await api.patch(`/admin/opportunities/${id}/restore`, reason ? { reason } : {})
}

// "Lagos, Nigeria · Remote"
export function whereOf(o) {
  const place = [o?.city, o?.state, o?.country && o.country !== 'Nigeria' ? o.country : null].filter(Boolean).join(', ')
  const mode = { ONSITE: 'On-site', REMOTE: 'Remote', HYBRID: 'Hybrid' }[o?.mode]
  return [place, mode].filter(Boolean).join(' · ') || 'Nigeria'
}
