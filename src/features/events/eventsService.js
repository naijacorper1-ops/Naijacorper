// Events API (see the "events" section of the API docs).
//
// Who may create: admins (published at once), verified corps members,
// recruiters and businesses with a verified email (saved as PENDING until an
// admin approves). PENDING / REJECTED / REMOVED events are only visible to
// their organizer and admins.
//
// Statuses: PENDING | PUBLISHED | REJECTED | CANCELLED | REMOVED
import { api, uploadFile } from '../../lib/api'
import { pickList, pickOne } from '../../lib/content'
import { shrinkImage } from '../../lib/image'

const page = (data) => ({ items: pickList(data, 'events', 'items'), nextCursor: data?.nextCursor ?? null })
const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null))

// ---------- reading an event ----------

export const goingCount = (e) => e?.rsvpCount ?? e?.goingCount ?? 0

// viewerRsvp may be a boolean or an object; either way truthy means "going".
export function isGoing(e) {
  const v = e?.viewerRsvp ?? e?.isGoing
  if (v && typeof v === 'object') return v.going !== false
  return !!v
}

export const hasEnded = (e) => !!e?.endsAt && new Date(e.endsAt) < new Date()
export const isLive = (e) => e?.status === 'PUBLISHED' && !hasEnded(e)

export function placeOf(e) {
  if (e?.format === 'VIRTUAL') return 'Online'
  const where = [e?.venue, e?.city, e?.lga, e?.state].filter(Boolean)
  // Don't repeat the same word ("Ibadan, Ibadan").
  const unique = where.filter((w, i) => where.findIndex(x => x.toLowerCase() === w.toLowerCase()) === i)
  const text = unique.join(', ')
  return e?.format === 'HYBRID' ? `${text || 'Venue TBA'} + online` : text
}

// ---------- everyone ----------

// GET /events  when: upcoming (default) | past | all
export async function listEvents({ when, category, format, state, q, cursor }) {
  const { data } = await api.get('/events', { params: clean({ when, category, format, state, q, cursor }) })
  return page(data)
}

// GET /events/mine  (every status)
export async function listMyEvents({ status, cursor }) {
  const { data } = await api.get('/events/mine', { params: clean({ status, cursor }) })
  return page(data)
}

// GET /events/going  (includes cancelled ones)
export async function listGoing({ cursor }) {
  const { data } = await api.get('/events/going', { params: clean({ cursor }) })
  return page(data)
}

export async function getEvent(id) {
  const { data } = await api.get(`/events/${id}`)
  return pickOne(data, 'event')
}

// POST /events -> the event (PUBLISHED for admins, PENDING for everyone else)
export async function createEvent(body) {
  const { data } = await api.post('/events', body)
  return pickOne(data, 'event')
}

// PATCH /events/{id}  (a non-admin edit sends it back to PENDING)
export async function updateEvent(id, body) {
  const { data } = await api.patch(`/events/${id}`, body)
  return pickOne(data, 'event')
}

// POST /events/{id}/cancel  (organizer, live events only)
export async function cancelEvent(id, reason) {
  const { data } = await api.post(`/events/${id}/cancel`, reason ? { reason } : {})
  return pickOne(data, 'event')
}

// DELETE /events/{id}  (organizer; a live event must be cancelled first)
export async function deleteEvent(id) {
  await api.delete(`/events/${id}`)
}

// POST|DELETE /events/{id}/rsvp -> { going, rsvpCount }
export async function setGoing(id, going) {
  const { data } = going ? await api.post(`/events/${id}/rsvp`) : await api.delete(`/events/${id}/rsvp`)
  return data
}

// GET /events/{id}/attendees  (organizer and admins) -> { attendees: [{ user, rsvpAt }], total, nextCursor }
export async function listAttendees(id, cursor) {
  const { data } = await api.get(`/events/${id}/attendees`, { params: clean({ cursor, pageSize: 50 }) })
  return { items: pickList(data, 'attendees'), total: data?.total, nextCursor: data?.nextCursor ?? null }
}

// POST /uploads/event-cover (JPG, PNG, GIF or WebP up to 8 MB) -> url
export async function uploadCover(file) {
  const small = file.type === 'image/gif' ? file : await shrinkImage(file, { max: 1600 })
  const data = await uploadFile('/uploads/event-cover', small)
  return data.url
}

// ---------- admins ----------

// GET /admin/events  status=PENDING is the approval queue (oldest first)
export async function listAdminEvents({ status, category, q, cursor }) {
  const { data } = await api.get('/admin/events', { params: clean({ status, category, q, cursor }) })
  return page(data)
}

// PATCH /admin/events/{id}/decision  { decision: APPROVE | REJECT, reason? }
export async function decideEvent(id, decision, reason) {
  const { data } = await api.patch(`/admin/events/${id}/decision`, reason ? { decision, reason } : { decision })
  return data
}

// PATCH /admin/events/{id}/remove  { reason }  (required; the organizer and attendees are told)
export async function removeEvent(id, reason) {
  await api.patch(`/admin/events/${id}/remove`, { reason })
}

// PATCH /admin/events/{id}/restore  { reason? }
export async function restoreEvent(id, reason) {
  await api.patch(`/admin/events/${id}/restore`, reason ? { reason } : {})
}
