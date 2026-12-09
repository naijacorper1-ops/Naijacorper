import { useRef, useState } from 'react'
import {
  Calendar, MapPin, Users, Plus, Clock, Check, X, Trash2, Search, Pencil, Ban,
  RotateCcw, ExternalLink, Video, ImagePlus, ShieldOff, Info,
} from 'lucide-react'
import Modal from '../../components/ui/Modal'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import ListState from '../../components/ui/ListState'
import PersonRow from '../../components/ui/PersonRow'
import ScrollRow from '../../components/ui/ScrollRow'
import { ReasonDialog } from '../admin/adminShared'
import { useApp } from '../../context/AppContext'
import { errorMessage } from '../../lib/api'
import { NIGERIAN_STATES } from '../../lib/format'
import usePaged from '../../lib/usePaged'
import useDebounced from '../../lib/useDebounced'
import {
  canSubmit, submitBlockedReason, isOwnedBy, ownerOf, reasonOf, changedFields, httpsUrl,
  EVENT_CATEGORIES, EVENT_CATEGORY_LABELS, EVENT_FORMATS, FORMAT_LABELS, EVENT_STATUSES,
  STATUS_LABEL, STATUS_TONE, eventWhen, toLagosInputs, fromLagosInputs,
} from '../../lib/content'
import {
  listEvents, listMyEvents, listGoing, listAdminEvents, createEvent, updateEvent, cancelEvent,
  deleteEvent, setGoing, listAttendees, uploadCover, decideEvent, removeEvent, restoreEvent,
  goingCount, isGoing, hasEnded, isLive, placeOf,
} from './eventsService'

export default function Events() {
  const { me, showToast } = useApp()
  const isAdmin = me.role === 'ADMIN'
  const canCreate = canSubmit(me)

  const tabs = [
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'going', label: "I'm going" },
    { id: 'past', label: 'Past' },
    ...(canCreate ? [{ id: 'mine', label: isAdmin ? 'Created by me' : 'My events' }] : []),
    ...(isAdmin ? [{ id: 'review', label: 'Pending review' }] : []),
  ]
  const [tab, setTab] = useState('upcoming')
  const [q, setQ] = useState('')
  const term = useDebounced(q.trim())
  const [category, setCategory] = useState('')
  const [format, setFormat] = useState('')
  const [state, setState] = useState('')
  const [status, setStatus] = useState('')
  const browsing = tab === 'upcoming' || tab === 'past'

  const list = usePaged((cursor) => {
    if (tab === 'review') return listAdminEvents({ status: 'PENDING', cursor })
    if (tab === 'mine') return listMyEvents({ status, cursor })
    if (tab === 'going') return listGoing({ cursor })
    return listEvents({ when: tab, category, format, state, q: term.slice(0, 80), cursor })
  }, [tab, category, format, state, term, status])

  // One dialog at a time: { type, event }
  const [dialog, setDialog] = useState(null)
  const close = () => setDialog(null)
  const open = (type, event) => setDialog({ type, event })

  const replace = (updated) => list.setItems(prev => prev.map(e => (e.id === updated.id ? { ...e, ...updated } : e)))
  const drop = (id) => list.setItems(prev => prev.filter(e => e.id !== id))

  const toggleGoing = async (event) => {
    const going = !isGoing(event)
    try {
      const res = await setGoing(event.id, going)
      const next = { ...event, viewerRsvp: res?.going ?? going, rsvpCount: res?.rsvpCount ?? goingCount(event) + (going ? 1 : -1) }
      if (tab === 'going' && !going) drop(event.id)
      else replace(next)
      if (dialog?.type === 'detail') setDialog({ type: 'detail', event: next })
      showToast(going ? "You're going 🎉" : 'RSVP removed')
    } catch (err) {
      showToast(errorMessage(err))
    }
  }

  const approve = async (event) => {
    try {
      await decideEvent(event.id, 'APPROVE')
      drop(event.id)
      showToast('Event approved and published')
    } catch (err) {
      showToast(errorMessage(err))
    }
  }

  const switchTab = (id) => {
    setTab(id)
    if (id === tab) list.reload()
  }

  const emptyText = {
    upcoming: term || category || format || state ? 'No upcoming events match these filters.' : 'No upcoming events yet.',
    past: 'No past events to show.',
    going: "You haven't RSVPed to any events yet.",
    mine: status ? `None of your events are "${STATUS_LABEL[status]}".` : "You haven't created any events yet.",
    review: 'Nothing waiting for review. 🎉',
  }[tab]

  return (
    <div className="page">
      <header className="page__head page__head--row">
        <div>
          <h1 className="page__title">Events</h1>
          <p className="page__sub">Meetups, career fairs and corps-member events</p>
        </div>
        {canCreate && (
          <button className="btn btn--primary btn--sm" onClick={() => open('create')}>
            <Plus size={16} /> {isAdmin ? 'Create event' : 'Submit event'}
          </button>
        )}
      </header>

      {!canCreate && (
        <div className="callout"><Info size={14} /> {submitBlockedReason(me, 'submit events')}</div>
      )}

      <ScrollRow>
        {tabs.map(t => (
          <button key={t.id} className={`chip ${tab === t.id ? 'chip--active' : ''}`} onClick={() => switchTab(t.id)}>
            {t.label}
          </button>
        ))}
      </ScrollRow>

      {browsing && (
        <div className="market-filters content-filters">
          <form className="msg-search" onSubmit={(e) => e.preventDefault()}>
            <Search size={15} />
            <input placeholder="Search events" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {EVENT_CATEGORIES.map(c => <option key={c} value={c}>{EVENT_CATEGORY_LABELS[c]}</option>)}
          </select>
          <select value={format} onChange={(e) => setFormat(e.target.value)} aria-label="Format">
            <option value="">Any format</option>
            {EVENT_FORMATS.map(f => <option key={f} value={f}>{FORMAT_LABELS[f]}</option>)}
          </select>
          <select value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
            <option value="">All states</option>
            {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
      )}

      {tab === 'mine' && (
        <div className="market-filters content-filters">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">Every status</option>
            {EVENT_STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          {!isAdmin && <p className="events-note">Events you submit are reviewed by an admin before anyone else can see them.</p>}
        </div>
      )}

      {tab === 'review' && (
        <p className="events-note">Events submitted by corps members, recruiters and businesses. Approve to publish, or reject with a reason the organiser will see.</p>
      )}

      <div className="event-list">
        {list.items.map(e => (
          <EventCard
            key={e.id}
            event={e}
            tab={tab}
            me={me}
            isAdmin={isAdmin}
            onRsvp={() => toggleGoing(e)}
            onOpen={(type) => open(type, e)}
            onApprove={() => approve(e)}
          />
        ))}
      </div>
      <ListState
        loading={list.loading}
        error={list.error}
        empty={!list.items.length}
        emptyText={emptyText}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
      />

      {dialog?.type === 'detail' && (
        <EventDetail
          event={dialog.event}
          me={me}
          isAdmin={isAdmin}
          onClose={close}
          onRsvp={() => toggleGoing(dialog.event)}
          onAttendees={() => open('attendees', dialog.event)}
        />
      )}

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <EventForm
          event={dialog.event}
          isAdmin={isAdmin}
          defaultState={me.state || ''}
          onClose={close}
          onSaved={(saved, created) => {
            close()
            if (created) {
              if (saved.status === 'PUBLISHED') {
                showToast('Event published 🎉')
                switchTab('upcoming')
              } else {
                showToast('Submitted for review. You’ll be notified when an admin decides.')
                switchTab('mine')
              }
            } else {
              replace(saved)
              showToast(saved.status === 'PENDING' && !isAdmin ? 'Changes saved and sent for review' : 'Event updated')
            }
          }}
        />
      )}

      {dialog?.type === 'attendees' && <Attendees event={dialog.event} onClose={close} />}

      {dialog?.type === 'cancel' && (
        <ReasonDialog
          title="Cancel this event?"
          message={`“${dialog.event.title}” will be marked as cancelled and everyone who said they're going (${goingCount(dialog.event)}) gets a notification.`}
          reasonLabel="Message to attendees"
          maxLength={300}
          placeholder="e.g. Venue is no longer available"
          confirmLabel="Cancel event"
          danger
          onConfirm={async (reason) => {
            const updated = await cancelEvent(dialog.event.id, reason)
            replace({ ...dialog.event, ...(updated || {}), status: 'CANCELLED' })
            showToast('Event cancelled')
          }}
          onClose={close}
        />
      )}

      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="Delete this event?"
          danger
          confirmLabel="Delete event"
          message={(
            <>
              <p>You're about to delete <strong>{dialog.event.title}</strong>.</p>
              <ul>
                <li>It disappears for everyone, including people who RSVPed.</li>
                <li>This cannot be undone.</li>
              </ul>
            </>
          )}
          onConfirm={async () => {
            await deleteEvent(dialog.event.id)
            drop(dialog.event.id)
            showToast('Event deleted')
          }}
          onClose={close}
        />
      )}

      {dialog?.type === 'remove' && (
        <ReasonDialog
          title="Remove this event?"
          message={`“${dialog.event.title}” will be taken down. The organiser${isLive(dialog.event) ? ' and everyone going' : ''} will be told, and they'll see your reason. You can restore it later from Admin → Approvals.`}
          reasonLabel="Reason (shown to the organiser)"
          reasonRequired
          confirmLabel="Remove event"
          danger
          onConfirm={async (reason) => {
            await removeEvent(dialog.event.id, reason)
            if (tab === 'mine' || tab === 'review') replace({ ...dialog.event, status: 'REMOVED', removalReason: reason })
            else drop(dialog.event.id)
            showToast('Event removed')
          }}
          onClose={close}
        />
      )}

      {dialog?.type === 'restore' && (
        <ReasonDialog
          title="Restore this event?"
          message={`“${dialog.event.title}” goes back live (this counts as approving it).`}
          confirmLabel="Restore event"
          onConfirm={async (reason) => {
            await restoreEvent(dialog.event.id, reason)
            replace({ ...dialog.event, status: 'PUBLISHED' })
            showToast('Event restored')
          }}
          onClose={close}
        />
      )}

      {dialog?.type === 'reject' && (
        <ReasonDialog
          title="Reject event"
          message={`“${dialog.event.title}” will not be published. The organiser will see your reason.`}
          reasonLabel="Reason (shown to the organiser)"
          placeholder="e.g. Please add the venue address"
          confirmLabel="Reject event"
          danger
          onConfirm={async (reason) => {
            await decideEvent(dialog.event.id, 'REJECT', reason)
            drop(dialog.event.id)
            showToast('Event rejected')
          }}
          onClose={close}
        />
      )}
    </div>
  )
}

// ---------- one event in a list ----------

function EventCard({ event: e, tab, me, isAdmin, onRsvp, onOpen, onApprove }) {
  const mine = isOwnedBy(e, me)
  const owner = ownerOf(e)
  const ended = hasEnded(e)
  const live = isLive(e)
  const going = isGoing(e)
  const reason = reasonOf(e)
  const showStatus = tab === 'mine' || tab === 'review' || e.status !== 'PUBLISHED'

  return (
    <article className={`event ${e.status === 'CANCELLED' ? 'event--cancelled' : ''}`}>
      {e.coverImageUrl && (
        <button className="event__cover" onClick={() => onOpen('detail')} aria-label={`Open ${e.title}`}>
          <img src={e.coverImageUrl} alt="" loading="lazy" />
        </button>
      )}
      <div className="event__top">
        <div className="event__date"><Calendar size={18} /><span>{eventWhen(e.startsAt, e.endsAt)}</span></div>
        <div className="event__pills">
          {e.category && <span className="pill pill--muted">{EVENT_CATEGORY_LABELS[e.category] || e.category}</span>}
          {showStatus && e.status && <span className={`pill pill--${STATUS_TONE[e.status] || 'muted'}`}>{STATUS_LABEL[e.status] || e.status}</span>}
          {e.status === 'PUBLISHED' && ended && <span className="pill pill--muted">Ended</span>}
        </div>
      </div>
      <h3 className="event__title"><button className="event__title-btn" onClick={() => onOpen('detail')}>{e.title}</button></h3>
      <p className="event__desc event__desc--clamp">{e.description}</p>
      <div className="event__meta">
        <span>{e.format === 'VIRTUAL' ? <Video size={14} /> : <MapPin size={14} />} {placeOf(e) || '—'}</span>
        {(e.status === 'PUBLISHED' || e.status === 'CANCELLED') && <span><Users size={14} /> {goingCount(e)} going</span>}
        {(e.organizerName || owner?.fullName) && <span className="event__org">by {e.organizerName || owner?.fullName}</span>}
        {tab === 'review' && owner?.username && <span>Submitted by @{owner.username}{owner.email ? ` · ${owner.email}` : ''}</span>}
      </div>

      {reason && ['REJECTED', 'REMOVED', 'CANCELLED'].includes(e.status) && (
        <p className="admin-item__note admin-item__note--bad">
          {e.status === 'CANCELLED' ? 'Cancelled' : e.status === 'REMOVED' ? 'Removed by a moderator' : 'Not approved'}: {reason}
        </p>
      )}
      {e.status === 'PENDING' && mine && !isAdmin && (
        <p className="events-pending"><Clock size={14} /> Waiting for an admin to review. Only you can see it for now.</p>
      )}

      <div className="btn-row">
        {tab === 'review' ? (
          <>
            <button className="btn btn--primary btn--sm" onClick={onApprove}><Check size={15} /> Approve</button>
            <button className="btn btn--ghost btn--sm" onClick={() => onOpen('reject')}><X size={15} /> Reject</button>
            <button className="btn btn--ghost btn--sm" onClick={() => onOpen('detail')}>Details</button>
          </>
        ) : (
          <>
            {live && (
              <button className={`btn btn--sm ${going ? 'btn--ghost' : 'btn--primary'}`} onClick={onRsvp}>
                {going ? 'Going ✓' : 'RSVP'}
              </button>
            )}
            <button className="btn btn--ghost btn--sm" onClick={() => onOpen('detail')}>Details</button>
          </>
        )}

        {(mine || isAdmin) && !['CANCELLED', 'REMOVED'].includes(e.status) && tab !== 'review' && (
          <button className="btn btn--ghost btn--sm" onClick={() => onOpen('edit')}><Pencil size={14} /> Edit</button>
        )}
        {(mine || isAdmin) && e.status === 'PUBLISHED' && (
          <button className="btn btn--ghost btn--sm" onClick={() => onOpen('attendees')}><Users size={14} /> Who's going</button>
        )}
        {mine && live && (
          <button className="btn btn--ghost btn--sm" onClick={() => onOpen('cancel')}><Ban size={14} /> Cancel event</button>
        )}
        {mine && !live && e.status !== 'REMOVED' && (
          <button className="btn btn--ghost btn--sm btn--ghost-danger" onClick={() => onOpen('delete')}><Trash2 size={14} /> Delete</button>
        )}
        {isAdmin && !mine && e.status !== 'REMOVED' && tab !== 'review' && (
          <button className="btn btn--ghost btn--sm btn--ghost-danger" onClick={() => onOpen('remove')}><ShieldOff size={14} /> Remove</button>
        )}
        {isAdmin && e.status === 'REMOVED' && (
          <button className="btn btn--ghost btn--sm" onClick={() => onOpen('restore')}><RotateCcw size={14} /> Restore</button>
        )}
      </div>
    </article>
  )
}

// ---------- full details ----------

function EventDetail({ event: e, me, isAdmin, onClose, onRsvp, onAttendees }) {
  const going = isGoing(e)
  const owner = ownerOf(e)
  const mine = isOwnedBy(e, me)
  return (
    <Modal title="Event details" onClose={onClose} wide>
      <div className="event-detail">
        {e.coverImageUrl && <img className="event-detail__cover" src={e.coverImageUrl} alt="" />}
        <div className="event__pills">
          {e.category && <span className="pill pill--ok">{EVENT_CATEGORY_LABELS[e.category] || e.category}</span>}
          {e.format && <span className="pill pill--muted">{FORMAT_LABELS[e.format] || e.format}</span>}
          {e.status && e.status !== 'PUBLISHED' && <span className={`pill pill--${STATUS_TONE[e.status] || 'muted'}`}>{STATUS_LABEL[e.status] || e.status}</span>}
        </div>
        <h2 className="event-detail__title">{e.title}</h2>
        <dl className="event-detail__facts">
          <div><dt><Calendar size={15} /> When</dt><dd>{eventWhen(e.startsAt, e.endsAt)} <small>(Nigerian time)</small></dd></div>
          <div><dt>{e.format === 'VIRTUAL' ? <Video size={15} /> : <MapPin size={15} />} Where</dt><dd>{placeOf(e) || '—'}</dd></div>
          {(e.organizerName || owner?.fullName) && <div><dt><Users size={15} /> Organiser</dt><dd>{e.organizerName || owner.fullName}</dd></div>}
          {(e.status === 'PUBLISHED' || e.status === 'CANCELLED') && <div><dt><Check size={15} /> Going</dt><dd>{goingCount(e)} {goingCount(e) === 1 ? 'person' : 'people'}</dd></div>}
        </dl>
        <p className="event-detail__desc">{e.description}</p>
        {reasonOf(e) && ['REJECTED', 'REMOVED', 'CANCELLED'].includes(e.status) && (
          <p className="admin-item__note admin-item__note--bad">Reason: {reasonOf(e)}</p>
        )}
        <div className="btn-row btn-row--wrap">
          {isLive(e) && (
            <button className={`btn ${going ? 'btn--ghost' : 'btn--primary'}`} onClick={onRsvp}>{going ? 'Going ✓' : 'RSVP'}</button>
          )}
          {e.registrationUrl && (
            <a className="btn btn--ghost" href={e.registrationUrl} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Register</a>
          )}
          {e.meetingUrl && (going || mine || isAdmin) && (
            <a className="btn btn--ghost" href={e.meetingUrl} target="_blank" rel="noreferrer"><Video size={15} /> Join online</a>
          )}
          {(mine || isAdmin) && e.status === 'PUBLISHED' && (
            <button className="btn btn--ghost" onClick={onAttendees}><Users size={15} /> Who's going</button>
          )}
        </div>
        {e.meetingUrl && !going && !mine && !isAdmin && isLive(e) && (
          <p className="muted-text">RSVP to see the online meeting link.</p>
        )}
      </div>
    </Modal>
  )
}

// ---------- who's going (organiser and admins) ----------

function Attendees({ event, onClose }) {
  const [total, setTotal] = useState(null)
  const list = usePaged(async (cursor) => {
    const page = await listAttendees(event.id, cursor)
    if (page.total != null) setTotal(page.total)
    return page
  }, [event.id])
  return (
    <Modal title={`Who's going${total != null ? ` (${total})` : ''}`} onClose={onClose}>
      <div className="attendees">
        {list.items.map((a, i) => {
          const user = a.user || a
          return <PersonRow key={user.id || i} user={user} card={false} showFollow={false} />
        })}
      </div>
      <ListState
        loading={list.loading}
        error={list.error}
        empty={!list.items.length}
        emptyText="Nobody has RSVPed yet."
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
      />
    </Modal>
  )
}

// ---------- create / edit ----------

const DAY = 24 * 60 * 60 * 1000

function formFromEvent(e, defaultState) {
  const start = toLagosInputs(e?.startsAt)
  const end = toLagosInputs(e?.endsAt)
  return {
    category: e?.category || 'MEETUP',
    format: e?.format || 'PHYSICAL',
    title: e?.title || '',
    description: e?.description || '',
    coverImageUrl: e?.coverImageUrl || '',
    organizerName: e?.organizerName || '',
    startDate: start.date, startTime: start.time,
    endDate: end.date, endTime: end.time,
    state: e?.state || (e ? '' : defaultState),
    lga: e?.lga || '', city: e?.city || '', venue: e?.venue || '',
    registrationUrl: e?.registrationUrl || '', meetingUrl: e?.meetingUrl || '',
  }
}

function bodyFromForm(f) {
  const virtual = f.format === 'VIRTUAL'
  return {
    category: f.category,
    format: f.format,
    title: f.title.trim(),
    description: f.description.trim(),
    coverImageUrl: f.coverImageUrl || '',
    organizerName: f.organizerName.trim(),
    startsAt: fromLagosInputs(f.startDate, f.startTime),
    endsAt: fromLagosInputs(f.endDate, f.endTime),
    state: f.state || '',
    lga: virtual ? '' : f.lga.trim(),
    city: virtual ? '' : f.city.trim(),
    venue: virtual ? '' : f.venue.trim(),
    registrationUrl: httpsUrl(f.registrationUrl),
    meetingUrl: f.format === 'PHYSICAL' ? '' : httpsUrl(f.meetingUrl),
  }
}

function EventForm({ event, isAdmin, defaultState, onClose, onSaved }) {
  const editing = !!event
  const [initial] = useState(() => formFromEvent(event, defaultState))
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)
  const set = (key) => (e) => {
    const value = e.target.value
    setForm(f => {
      const next = { ...f, [key]: value }
      // Most events end on the day they start.
      if (key === 'startDate' && (!f.endDate || f.endDate === f.startDate)) next.endDate = value
      return next
    })
  }

  const virtual = form.format === 'VIRTUAL'
  const start = form.startDate && form.startTime ? new Date(fromLagosInputs(form.startDate, form.startTime)) : null
  const end = form.endDate && form.endTime ? new Date(fromLagosInputs(form.endDate, form.endTime)) : null

  const problems = []
  if (form.title.trim().length < 3) problems.push('a title')
  if (form.description.trim().length < 10) problems.push('a description')
  if (!start) problems.push('a start date and time')
  if (!end) problems.push('an end date and time')
  if (!virtual && !form.state) problems.push('a state')
  const ready = problems.length === 0

  const pickCover = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) { setError('Choose a JPG, PNG, GIF or WebP image.'); return }
    if (file.size > 8 * 1024 * 1024 && file.type === 'image/gif') { setError('That GIF is over 8 MB.'); return }
    setUploading(true)
    setError('')
    try {
      const url = await uploadCover(file)
      setForm(f => ({ ...f, coverImageUrl: url }))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  const save = async () => {
    if (start < new Date() && (!editing || form.startDate !== initial.startDate || form.startTime !== initial.startTime)) {
      setError('The start must be in the future.'); return
    }
    if (end <= start) { setError('The end must be after the start.'); return }
    if (end - start > 30 * DAY) { setError('An event can last at most 30 days.'); return }
    setSaving(true)
    setError('')
    try {
      const body = bodyFromForm(form)
      let saved
      if (editing) {
        const changes = changedFields(body, bodyFromForm(initial))
        if (!Object.keys(changes).length) { onClose(); return }
        saved = await updateEvent(event.id, changes)
        onSaved({ ...event, ...changes, ...(saved || {}) }, false)
      } else {
        const clean = Object.fromEntries(Object.entries(body).filter(([, v]) => v !== '' && v != null))
        saved = await createEvent(clean)
        onSaved(saved || {}, true)
      }
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  const note = isAdmin
    ? 'As an admin, your event is published straight away.'
    : editing && event.status === 'PUBLISHED'
      ? 'Editing a published event sends it back to an admin for review. It is hidden until approved again.'
      : 'An admin reviews your event before it becomes public. You’ll get a notification when they decide.'

  return (
    <Modal title={editing ? 'Edit event' : isAdmin ? 'Create an event' : 'Submit an event'} onClose={saving ? () => {} : onClose} wide>
      <p className="callout">{note}</p>

      <div className="cover-picker">
        {form.coverImageUrl
          ? <img src={form.coverImageUrl} alt="" />
          : <span className="cover-picker__empty"><ImagePlus size={22} /> Cover photo (optional)</span>}
        <div className="cover-picker__actions">
          <button className="btn btn--ghost btn--sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? 'Uploading…' : form.coverImageUrl ? 'Change photo' : 'Add photo'}
          </button>
          {form.coverImageUrl && <button className="btn btn--ghost btn--sm" onClick={() => setForm(f => ({ ...f, coverImageUrl: '' }))}>Remove</button>}
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden onChange={pickCover} />
      </div>

      <div className="form-grid form-grid--single">
        <label className="field"><span>Event title</span>
          <input maxLength={150} value={form.title} onChange={set('title')} placeholder="e.g. Tech Corps Meetup" />
        </label>
        <label className="field"><span>Description</span>
          <textarea rows={4} maxLength={3000} value={form.description} onChange={set('description')} placeholder="What's happening, who it's for, what to bring…" />
        </label>
      </div>

      <div className="form-grid form-grid--spaced">
        <label className="field"><span>Category</span>
          <select value={form.category} onChange={set('category')}>
            {EVENT_CATEGORIES.map(c => <option key={c} value={c}>{EVENT_CATEGORY_LABELS[c]}</option>)}
          </select>
        </label>
        <label className="field"><span>Format</span>
          <select value={form.format} onChange={set('format')}>
            {EVENT_FORMATS.map(f => <option key={f} value={f}>{FORMAT_LABELS[f]}</option>)}
          </select>
        </label>
        <label className="field"><span>Starts (date)</span>
          <input type="date" value={form.startDate} onChange={set('startDate')} />
        </label>
        <label className="field"><span>Starts (time)</span>
          <input type="time" value={form.startTime} onChange={set('startTime')} />
        </label>
        <label className="field"><span>Ends (date)</span>
          <input type="date" value={form.endDate} min={form.startDate || undefined} onChange={set('endDate')} />
        </label>
        <label className="field"><span>Ends (time)</span>
          <input type="time" value={form.endTime} onChange={set('endTime')} />
        </label>
      </div>
      <p className="field-hint">Times are Nigerian time (WAT).</p>

      <div className="form-grid form-grid--spaced">
        <label className="field"><span>State{virtual ? ' (optional)' : ''}</span>
          <select value={form.state} onChange={set('state')}>
            <option value="">{virtual ? 'Not tied to a state' : 'Choose a state'}</option>
            {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        {!virtual && (
          <>
            <label className="field"><span>City / town</span>
              <input maxLength={80} value={form.city} onChange={set('city')} placeholder="e.g. Ikeja" />
            </label>
            <label className="field"><span>Venue</span>
              <input maxLength={200} value={form.venue} onChange={set('venue')} placeholder="e.g. Alausa Secretariat" />
            </label>
            <label className="field"><span>LGA (optional)</span>
              <input maxLength={80} value={form.lga} onChange={set('lga')} />
            </label>
          </>
        )}
        {form.format !== 'PHYSICAL' && (
          <label className="field"><span>Meeting link</span>
            <input value={form.meetingUrl} onChange={set('meetingUrl')} placeholder="https://meet.google.com/…" />
          </label>
        )}
        <label className="field"><span>Registration link (optional)</span>
          <input value={form.registrationUrl} onChange={set('registrationUrl')} placeholder="https://…" />
        </label>
        <label className="field"><span>Organiser name (optional)</span>
          <input maxLength={120} value={form.organizerName} onChange={set('organizerName')} placeholder="Defaults to your name" />
        </label>
      </div>

      {!ready && <p className="field-hint">Still needed: {problems.join(', ')}.</p>}
      {error && <p className="form-error">{error}</p>}
      <div className="btn-row btn-row--end">
        <button className="btn btn--ghost" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn--primary" disabled={saving || uploading || !ready} onClick={save}>
          {saving ? 'Saving…' : editing ? 'Save changes' : isAdmin ? 'Publish event' : 'Submit for review'}
        </button>
      </div>
    </Modal>
  )
}
