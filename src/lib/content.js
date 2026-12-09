// Shared helpers for the moderated content types: opportunities, events and
// PPA reviews (see "Who may post what" in the API docs).

// ---------- reading API answers ----------

// List calls answer { <name>: [...], nextCursor }. Takes the named list, or
// the first array in the answer if the backend uses another name.
export function pickList(data, ...keys) {
  if (Array.isArray(data)) return data
  for (const k of keys) if (Array.isArray(data?.[k])) return data[k]
  const first = data && Object.values(data).find(Array.isArray)
  return first || []
}

// Single-item calls may answer the item itself or { <name>: item }.
export function pickOne(data, key) {
  return data?.[key] && typeof data[key] === 'object' && !Array.isArray(data[key]) ? data[key] : data
}

// Why a moderator rejected or removed something (field name differs by state).
export function reasonOf(item) {
  return item?.rejectionReason || item?.removalReason || item?.decisionReason
    || item?.moderationReason || item?.cancellationReason || item?.reviewReason || item?.reason || ''
}

// The person who created the item, whatever the backend calls it.
export function ownerOf(item) {
  return item?.postedBy || item?.createdBy || item?.organizer || item?.author || item?.owner || null
}

export function isOwnedBy(item, me) {
  if (typeof item?.isMine === 'boolean') return item.isMine
  const owner = ownerOf(item)
  const id = owner?.id ?? item?.postedById ?? item?.createdById ?? item?.authorId
  return !!me && !!id && id === me.id
}

// ---------- who may post ----------

const CORPS = ['SERVING_CORPER', 'EX_CORPER', 'PROSPECTIVE_CORPER']
const isAdmin = (me) => me?.role === 'ADMIN'

// Opportunities and events: admins, recruiters/businesses with a verified
// email, and corps members with a verified email and the verified badge.
export function canSubmit(me) {
  if (!me) return false
  if (isAdmin(me)) return true
  if (!me.emailVerified) return false
  if (me.role === 'RECRUITER' || me.role === 'BUSINESS') return true
  return CORPS.includes(me.role) && !!me.isVerified
}

// PPA reviews: verified serving and ex corps members with a verified email.
export function canReviewPpa(me) {
  if (!me) return false
  return ['SERVING_CORPER', 'EX_CORPER'].includes(me.role) && !!me.emailVerified && !!me.isVerified
}

// One line explaining why someone can't post yet, or '' if they can.
export function submitBlockedReason(me, what = 'post here') {
  if (canSubmit(me)) return ''
  if (!me.emailVerified) return `Verify your email to ${what}.`
  if (CORPS.includes(me.role) && !me.isVerified) return `Corps members need the verified badge to ${what}. An admin reviews every submission before it goes public.`
  return `Your account type cannot ${what}.`
}

export function ppaBlockedReason(me) {
  if (canReviewPpa(me)) return ''
  if (!['SERVING_CORPER', 'EX_CORPER'].includes(me.role)) return 'Only serving and ex corps members can write PPA reviews.'
  if (!me.emailVerified) return 'Verify your email to write a PPA review.'
  return 'You need the verified corps member badge to write a PPA review.'
}

// ---------- labels ----------

export const label = (value) => (value ? String(value).toLowerCase().replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()) : '')
export const options = (values) => values.map(v => ({ value: v, label: label(v) }))

export const OPP_TYPES = ['JOB', 'INTERNSHIP', 'FREELANCE', 'SCHOLARSHIP', 'GRANT', 'TRAINING', 'COMPETITION', 'BUSINESS', 'NETWORKING', 'OTHER']
export const OPP_TYPE_LABELS = {
  JOB: 'Jobs', INTERNSHIP: 'Internships', FREELANCE: 'Freelance', SCHOLARSHIP: 'Scholarships', GRANT: 'Grants',
  TRAINING: 'Training', COMPETITION: 'Competitions', BUSINESS: 'Business', NETWORKING: 'Networking', OTHER: 'Other',
}
export const OPP_MODES = ['ONSITE', 'REMOTE', 'HYBRID']
export const MODE_LABELS = { ONSITE: 'On-site', REMOTE: 'Remote', HYBRID: 'Hybrid' }
export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'VOLUNTEER']
export const OPP_STATUSES = ['PENDING', 'OPEN', 'CLOSED', 'REJECTED', 'REMOVED']

export const EVENT_CATEGORIES = ['MEETUP', 'NYSC_EVENT', 'NETWORKING', 'TECH', 'BUSINESS', 'SOCIAL', 'TRAINING', 'CAREER']
export const EVENT_CATEGORY_LABELS = {
  MEETUP: 'Meetup', NYSC_EVENT: 'NYSC event', NETWORKING: 'Networking', TECH: 'Tech',
  BUSINESS: 'Business', SOCIAL: 'Social', TRAINING: 'Training', CAREER: 'Career',
}
export const EVENT_FORMATS = ['PHYSICAL', 'VIRTUAL', 'HYBRID']
export const FORMAT_LABELS = { PHYSICAL: 'In person', VIRTUAL: 'Online', HYBRID: 'Hybrid' }
export const EVENT_STATUSES = ['PENDING', 'PUBLISHED', 'REJECTED', 'CANCELLED', 'REMOVED']

export const PPA_SECTORS = ['BANKING_FINANCE', 'TECHNOLOGY', 'EDUCATION', 'HEALTHCARE', 'GOVERNMENT', 'MEDIA', 'MANUFACTURING', 'NGO', 'OTHER']
export const SECTOR_LABELS = {
  BANKING_FINANCE: 'Banking & finance', TECHNOLOGY: 'Technology', EDUCATION: 'Education', HEALTHCARE: 'Healthcare',
  GOVERNMENT: 'Government', MEDIA: 'Media', MANUFACTURING: 'Manufacturing', NGO: 'NGO', OTHER: 'Other',
}
export const QUALITY = ['POOR', 'FAIR', 'GOOD', 'EXCELLENT']   // environment, staff relationship
export const LEVEL = ['LOW', 'MODERATE', 'HIGH']               // learning, workload

// Status pill tone for every moderated type.
export const STATUS_TONE = {
  PENDING: 'warn', OPEN: 'ok', PUBLISHED: 'ok', CLOSED: 'muted', CANCELLED: 'muted', REJECTED: 'bad', REMOVED: 'bad',
}
export const STATUS_LABEL = {
  PENDING: 'Pending review', OPEN: 'Open', PUBLISHED: 'Published', CLOSED: 'Closed',
  CANCELLED: 'Cancelled', REJECTED: 'Not approved', REMOVED: 'Removed',
}

// ---------- Nigerian time (the API expects full dates with an offset) ----------

const LAGOS = 'Africa/Lagos'

// ISO string -> { date: 'YYYY-MM-DD', time: 'HH:mm' } as seen in Nigeria.
export function toLagosInputs(iso) {
  if (!iso) return { date: '', time: '' }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LAGOS, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(iso))
  const get = (t) => parts.find(p => p.type === t)?.value
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` }
}

// Date + time fields (Nigerian time, WAT = UTC+1, no daylight saving) -> API string.
export function fromLagosInputs(date, time) {
  if (!date || !time) return null
  return `${date}T${time}:00+01:00`
}

export function lagosDate(iso, opts = {}) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-NG', { timeZone: LAGOS, ...opts })
}

export function eventWhen(startsAt, endsAt) {
  if (!startsAt) return ''
  const start = lagosDate(startsAt, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  if (!endsAt) return start
  const sameDay = toLagosInputs(startsAt).date === toLagosInputs(endsAt).date
  const end = sameDay
    ? lagosDate(endsAt, { hour: 'numeric', minute: '2-digit' })
    : lagosDate(endsAt, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  return `${start} – ${end}`
}

export function deadlineLabel(deadline) {
  if (!deadline) return ''
  const d = new Date(deadline)
  const days = Math.ceil((d - Date.now()) / 86400000)
  const date = lagosDate(deadline, { day: 'numeric', month: 'short', year: 'numeric' })
  if (days < 0) return `Closed ${date}`
  if (days === 0) return 'Closes today'
  if (days === 1) return 'Closes tomorrow'
  if (days <= 7) return `Closes in ${days} days`
  return `Closes ${date}`
}

// "₦300,000 – ₦450,000", "From ₦50,000", plus the note.
export function payLabel(o) {
  const n = (v) => `₦${Number(v).toLocaleString('en-NG')}`
  const min = o?.compensationMin
  const max = o?.compensationMax
  let pay = ''
  if (min != null && max != null) pay = min === max ? n(min) : `${n(min)} – ${n(max)}`
  else if (min != null) pay = `From ${n(min)}`
  else if (max != null) pay = `Up to ${n(max)}`
  return [pay, o?.compensationNote].filter(Boolean).join(' · ')
}

// Normalises an https link typed without the scheme.
export function httpsUrl(value) {
  const v = (value || '').trim()
  if (!v) return ''
  return /^https?:\/\//i.test(v) ? v.replace(/^http:\/\//i, 'https://') : `https://${v}`
}

// Only the fields that changed (for PATCH). Empty optional fields become null.
export function changedFields(next, prev) {
  const out = {}
  for (const [k, v] of Object.entries(next)) {
    const before = prev?.[k] ?? null
    const after = v === '' || v === undefined ? null : v
    if (after !== before) out[k] = after
  }
  return out
}
