// Events data layer.
//
// The Events backend is not built yet, so these functions keep events in
// memory (they reset on page reload). Every screen goes through this file
// only, so integrating the API later means replacing the bodies below with
// the `api` calls in the comments — the pages don't need to change.
//
// Event shape the screens expect:
// {
//   id: string,
//   title: string,              // 3–120 chars
//   description: string,        // up to 2000 chars
//   startsAt: ISO date string,
//   endsAt?: ISO date string | null,
//   venue: string,              // e.g. "Alausa Secretariat"
//   state: string,              // one of NIGERIAN_STATES
//   organizer: string,          // display name, e.g. "NYSC Lagos" or "Tech CDS group"
//   status: 'PENDING' | 'PUBLISHED' | 'REJECTED',
//   rejectionReason?: string | null,
//   createdBy: { id, username, fullName, role, isVerified, avatarUrl },
//   goingCount: number,
//   isGoing: boolean,           // for the signed-in user
//   createdAt: ISO date string,
//   reviewedAt?: ISO date string | null,
// }
//
// Rules (to be enforced by the backend; mirrored here for the UI):
//   - Admins and verified corps members can create events.
//   - Admin-created events are PUBLISHED immediately.
//   - Corps-member events start as PENDING and are only visible to their
//     creator and to admins until an admin approves (PUBLISHED) or rejects.

import { events as seed } from '../../data/mock'

export function canCreateEvents(user) {
  if (!user) return false
  return user.role === 'ADMIN' || !!user.isVerified
}

const day = 24 * 60 * 60 * 1000
const seedDate = (daysAhead, hour) => {
  const d = new Date(Date.now() + daysAhead * day)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}

let store = seed.map((e, i) => ({
  id: e.id,
  title: e.title,
  description: e.desc,
  startsAt: seedDate(7 * (i + 1), [14, 10, 16][i] ?? 12),
  endsAt: null,
  venue: e.loc.split(',')[0].trim(),
  state: (e.loc.split(',')[1] || e.loc).trim(),
  organizer: e.org,
  status: 'PUBLISHED',
  rejectionReason: null,
  createdBy: { id: 'seed', username: 'naijacorper', fullName: 'NaijaCorper', role: 'ADMIN' },
  goingCount: e.going,
  isGoing: false,
  createdAt: new Date().toISOString(),
  reviewedAt: null,
}))

const wait = (value) => new Promise(resolve => setTimeout(() => resolve(structuredClone(value)), 150))
const byDate = (a, b) => new Date(a.startsAt) - new Date(b.startsAt)

// GET /events?state=&cursor=   → { events, nextCursor }   (PUBLISHED only)
export function listPublishedEvents({ state } = {}) {
  const list = store
    .filter(e => e.status === 'PUBLISHED' && (!state || e.state === state))
    .sort(byDate)
  return wait({ events: list, nextCursor: null })
}

// GET /events/mine   → { events, nextCursor }   (every status, newest first)
export function listMyEvents(me) {
  const list = store
    .filter(e => e.createdBy.id === me.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return wait({ events: list, nextCursor: null })
}

// GET /admin/events?status=PENDING   → { events, nextCursor }   (admin only)
export function listPendingEvents() {
  const list = store.filter(e => e.status === 'PENDING').sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
  return wait({ events: list, nextCursor: null })
}

// POST /events   body: { title, description, startsAt, endsAt?, venue, state, organizer }
// → the created event (PUBLISHED for admins, PENDING for corps members)
export function createEvent(body, me) {
  if (!canCreateEvents(me)) return Promise.reject(new Error('Only admins and verified corps members can create events.'))
  const isAdmin = me.role === 'ADMIN'
  const event = {
    id: `local-${Date.now()}`,
    ...body,
    endsAt: body.endsAt || null,
    status: isAdmin ? 'PUBLISHED' : 'PENDING',
    rejectionReason: null,
    createdBy: {
      id: me.id, username: me.username, fullName: me.fullName, role: me.role,
      isVerified: me.isVerified, avatarUrl: me.avatarUrl ?? null,
    },
    goingCount: 0,
    isGoing: false,
    createdAt: new Date().toISOString(),
    reviewedAt: isAdmin ? new Date().toISOString() : null,
  }
  store = [event, ...store]
  return wait(event)
}

// PATCH /admin/events/{id}/decision   body: { decision: 'APPROVE' | 'REJECT', reason? }
export function reviewEvent(id, decision, reason) {
  store = store.map(e => (e.id === id
    ? {
        ...e,
        status: decision === 'APPROVE' ? 'PUBLISHED' : 'REJECTED',
        rejectionReason: decision === 'REJECT' ? (reason || null) : null,
        reviewedAt: new Date().toISOString(),
      }
    : e))
  return wait(store.find(e => e.id === id))
}

// DELETE /events/{id}   (creator or admin)
export function deleteEvent(id) {
  store = store.filter(e => e.id !== id)
  return wait({ ok: true })
}

// POST /events/{id}/rsvp   and   DELETE /events/{id}/rsvp
export function setGoing(id, going) {
  store = store.map(e => (e.id === id && e.isGoing !== going
    ? { ...e, isGoing: going, goingCount: e.goingCount + (going ? 1 : -1) }
    : e))
  return wait(store.find(e => e.id === id))
}
