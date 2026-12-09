// PPA reviews API (see the "ppas" section of the API docs).
//
// Reviews are written by verified serving and ex corps members with a verified
// email, one per person per PPA, anonymous by default. A review creates the PPA
// if it is new (spelling differences are matched by the backend).
import { api } from '../../lib/api'
import { pickList, pickOne } from '../../lib/content'

const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null))

// GET /ppas  (PPAs with at least one review, most recently reviewed first)
export async function listPpas({ q, state, sector, cursor }) {
  const { data } = await api.get('/ppas', { params: clean({ q, state, sector, cursor }) })
  return { items: pickList(data, 'ppas', 'items'), nextCursor: data?.nextCursor ?? null }
}

// GET /ppas/suggest  (q >= 2 chars, at most 10, includes PPAs without reviews)
export async function suggestPpas(q, state) {
  const { data } = await api.get('/ppas/suggest', { params: clean({ q, state }) })
  return pickList(data, 'ppas', 'items', 'suggestions')
}

// GET /ppas/{id}  -> PPA with averages, ratingDistribution and myReview
export async function getPpa(id) {
  const { data } = await api.get(`/ppas/${id}`)
  return pickOne(data, 'ppa')
}

// GET /ppas/{id}/reviews  (newest first; author is null when anonymous)
export async function listPpaReviews(id, cursor) {
  const { data } = await api.get(`/ppas/${id}/reviews`, { params: clean({ cursor }) })
  return { items: pickList(data, 'reviews', 'items'), nextCursor: data?.nextCursor ?? null }
}

// GET /ppas/reviews/mine  (each with its PPA)
export async function listMyReviews(cursor) {
  const { data } = await api.get('/ppas/reviews/mine', { params: clean({ cursor }) })
  return { items: pickList(data, 'reviews', 'items'), nextCursor: data?.nextCursor ?? null }
}

// POST /ppas/reviews  { ppaId } or { name, state, lga?, sector? } + ratings
export async function submitReview(body) {
  const { data } = await api.post('/ppas/reviews', body)
  return pickOne(data, 'review')
}

export async function updateReview(reviewId, body) {
  const { data } = await api.patch(`/ppas/reviews/${reviewId}`, body)
  return pickOne(data, 'review')
}

export async function deleteReview(reviewId) {
  await api.delete(`/ppas/reviews/${reviewId}`)
}

// ---------- admins ----------

export async function listAdminReviews({ q, ppaId, authorId, cursor }) {
  const { data } = await api.get('/admin/ppa-reviews', { params: clean({ q, ppaId, authorId, cursor }) })
  return { items: pickList(data, 'reviews', 'items'), nextCursor: data?.nextCursor ?? null }
}

export async function adminDeleteReview(id, reason) {
  await api.delete(`/admin/ppa-reviews/${id}`, { data: reason ? { reason } : {} })
}

// ---------- reading a PPA ----------

// The four scores come as { average, label }; older shapes may be a plain label.
export function scoreLabel(score) {
  if (!score) return '—'
  if (typeof score === 'string') return niceWord(score)
  if (score.label) return niceWord(score.label)
  if (typeof score.average === 'number') return score.average.toFixed(1)
  return '—'
}

export function niceWord(v) {
  return String(v).toLowerCase().replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())
}

export const ratingOf = (p) => {
  const r = p?.rating ?? p?.averageRating ?? p?.overallRating
  return typeof r === 'number' ? r : (r?.average ?? null)
}

export function highlightText(p) {
  const h = p?.highlight ?? p?.topReview
  if (!h) return ''
  return typeof h === 'string' ? h : (h.content || h.text || '')
}

// ratingDistribution may be { 1: n, … 5: n } or [{ rating, count }] -> [[5, n], [4, n] … [1, n]]
export function distributionRows(dist) {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  if (Array.isArray(dist)) {
    dist.forEach((d, i) => {
      const star = d?.rating ?? d?.stars ?? d?.value ?? (i + 1)
      counts[star] = d?.count ?? d?.total ?? (typeof d === 'number' ? d : 0)
    })
  } else if (dist && typeof dist === 'object') {
    Object.entries(dist).forEach(([k, v]) => { const star = Number(String(k).replace(/\D/g, '')); if (star >= 1 && star <= 5) counts[star] = Number(v) || 0 })
  }
  return [5, 4, 3, 2, 1].map(s => [s, counts[s]])
}
