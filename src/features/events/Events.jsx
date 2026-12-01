import { useEffect, useState } from 'react'
import { Calendar, MapPin, Users, Plus, Clock, Check, X, Trash2 } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import ScrollRow from '../../components/ui/ScrollRow'
import { useApp } from '../../context/AppContext'
import { NIGERIAN_STATES } from '../../lib/format'
import {
  canCreateEvents, createEvent, deleteEvent, listMyEvents, listPendingEvents,
  listPublishedEvents, reviewEvent, setGoing,
} from './eventsService'

const STATUS = {
  PENDING: { label: 'Pending review', cls: 'pill--warn' },
  PUBLISHED: { label: 'Published', cls: 'pill--ok' },
  REJECTED: { label: 'Not approved', cls: 'pill--bad' },
}

const when = (iso) => new Date(iso).toLocaleString('en-NG', {
  weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
})

export default function Events() {
  const { me, showToast } = useApp()
  const isAdmin = me.role === 'ADMIN'
  const canCreate = canCreateEvents(me)

  const tabs = [
    { id: 'upcoming', label: 'Upcoming' },
    ...(canCreate && !isAdmin ? [{ id: 'mine', label: 'My submissions' }] : []),
    ...(isAdmin ? [{ id: 'review', label: 'Pending review' }, { id: 'mine', label: 'Created by me' }] : []),
  ]
  const [tab, setTab] = useState('upcoming')
  const [state, setState] = useState('')
  const [version, setVersion] = useState(0)
  // The list belongs to one (tab, state, version); a new key shows "Loading…"
  // straight away ("adjust state while rendering"), then the effect fills it.
  const key = `${tab}|${state}|${version}`
  const [loaded, setLoaded] = useState({ key: null, list: null })
  const list = loaded.key === key ? loaded.list : null
  const setList = (fn) => setLoaded(prev => ({ ...prev, list: typeof fn === 'function' ? fn(prev.list) : fn }))
  const [creating, setCreating] = useState(false)
  const [rejecting, setRejecting] = useState(null)
  const load = () => setVersion(v => v + 1)

  useEffect(() => {
    let cancelled = false
    const request = tab === 'review'
      ? listPendingEvents()
      : tab === 'mine'
        ? listMyEvents(me)
        : listPublishedEvents({ state: state || undefined })
    request.then(({ events }) => { if (!cancelled) setLoaded({ key, list: events }) })
    return () => { cancelled = true }
  }, [key, tab, state, me])

  const replace = (updated) => setList(prev => prev.map(e => (e.id === updated.id ? updated : e)))

  const toggleGoing = async (event) => {
    const updated = await setGoing(event.id, !event.isGoing)
    replace(updated)
    showToast(updated.isGoing ? "You're going 🎉" : 'RSVP cancelled')
  }

  const approve = async (event) => {
    await reviewEvent(event.id, 'APPROVE')
    setList(prev => prev.filter(e => e.id !== event.id))
    showToast('Event approved and published')
  }

  const remove = async (event) => {
    if (!window.confirm(`Delete "${event.title}"?`)) return
    await deleteEvent(event.id)
    setList(prev => prev.filter(e => e.id !== event.id))
    showToast('Event deleted')
  }

  return (
    <div className="page">
      <header className="page__head page__head--row">
        <div>
          <h1 className="page__title">Events</h1>
          <p className="page__sub">Meetups, career fairs and corps-member events</p>
        </div>
        {canCreate && (
          <button className="btn btn--primary btn--sm" onClick={() => setCreating(true)}>
            <Plus size={16} /> {isAdmin ? 'Create event' : 'Submit event'}
          </button>
        )}
      </header>

      {!canCreate && (
        <div className="callout">
          Verified corps members can submit events. An admin reviews each one before it goes public.
        </div>
      )}

      {tabs.length > 1 && (
        <ScrollRow>
          {tabs.map(t => (
            <button key={t.id} className={`chip ${tab === t.id ? 'chip--active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </ScrollRow>
      )}

      {tab === 'upcoming' && (
        <div className="event-filters">
          <select className="inline-select" value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
            <option value="">All states</option>
            {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
      )}

      {tab === 'mine' && !isAdmin && (
        <p className="events-note">Events you submit are reviewed by an admin before anyone else can see them.</p>
      )}

      {list === null && <div className="empty">Loading events…</div>}
      {list?.length === 0 && (
        <div className="empty">
          {tab === 'review' ? 'Nothing waiting for review.'
            : tab === 'mine' ? "You haven't submitted any events yet."
              : 'No upcoming events here yet.'}
        </div>
      )}

      <div className="event-list">
        {list?.map(e => (
          <article key={e.id} className="event">
            <div className="event__top">
              <div className="event__date"><Calendar size={18} /><span>{when(e.startsAt)}</span></div>
              {(tab !== 'upcoming') && <span className={`pill ${STATUS[e.status].cls}`}>{STATUS[e.status].label}</span>}
            </div>
            <h3 className="event__title">{e.title}</h3>
            <p className="event__desc">{e.description}</p>
            <div className="event__meta">
              <span><MapPin size={14} /> {e.venue === e.state ? e.state : `${e.venue}, ${e.state}`}</span>
              {e.status === 'PUBLISHED' && <span><Users size={14} /> {e.goingCount} going</span>}
              <span className="event__org">by {e.organizer}</span>
              {tab === 'review' && <span>Submitted by @{e.createdBy.username}</span>}
            </div>
            {e.status === 'REJECTED' && e.rejectionReason && (
              <p className="admin-item__note admin-item__note--bad">Reason: {e.rejectionReason}</p>
            )}
            {e.status === 'PENDING' && tab === 'mine' && (
              <p className="events-pending"><Clock size={14} /> Waiting for an admin to review. Only you can see it for now.</p>
            )}

            <div className="btn-row">
              {e.status === 'PUBLISHED' && tab === 'upcoming' && (
                <button className={`btn btn--sm ${e.isGoing ? 'btn--ghost' : 'btn--primary'}`} onClick={() => toggleGoing(e)}>
                  {e.isGoing ? 'Going ✓' : 'RSVP'}
                </button>
              )}
              {tab === 'review' && (
                <>
                  <button className="btn btn--primary btn--sm" onClick={() => approve(e)}><Check size={15} /> Approve</button>
                  <button className="btn btn--ghost btn--sm" onClick={() => setRejecting(e)}><X size={15} /> Reject</button>
                </>
              )}
              {(isAdmin || (tab === 'mine' && e.createdBy.id === me.id)) && (
                <button className="btn btn--ghost btn--sm" onClick={() => remove(e)}><Trash2 size={15} /> Delete</button>
              )}
            </div>
          </article>
        ))}
      </div>

      {creating && (
        <CreateEvent
          isAdmin={isAdmin}
          defaultState={me.state || ''}
          onClose={() => setCreating(false)}
          onCreated={(event) => {
            setCreating(false)
            if (event.status === 'PUBLISHED') {
              showToast('Event published 🎉')
              if (tab === 'upcoming') load(); else setTab('upcoming')
            } else {
              showToast('Submitted for review')
              if (tab === 'mine') load(); else setTab('mine')
            }
          }}
        />
      )}

      {rejecting && (
        <RejectEvent
          event={rejecting}
          onClose={() => setRejecting(null)}
          onDone={() => {
            setList(prev => prev.filter(e => e.id !== rejecting.id))
            setRejecting(null)
            showToast('Event rejected')
          }}
        />
      )}
    </div>
  )
}

function CreateEvent({ isAdmin, defaultState, onClose, onCreated }) {
  const { me } = useApp()
  const [form, setForm] = useState({
    title: '', description: '', date: '', time: '', venue: '', state: defaultState, organizer: '',
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))

  const startsAt = form.date && form.time ? new Date(`${form.date}T${form.time}`) : null
  const ready = form.title.trim().length >= 3 && form.description.trim().length >= 10 && startsAt
    && form.venue.trim().length >= 2 && form.state && form.organizer.trim().length >= 2

  const save = async () => {
    if (startsAt < new Date()) { setError('Pick a date and time in the future.'); return }
    setSaving(true)
    setError('')
    try {
      const event = await createEvent({
        title: form.title.trim(),
        description: form.description.trim(),
        startsAt: startsAt.toISOString(),
        venue: form.venue.trim(),
        state: form.state,
        organizer: form.organizer.trim(),
      }, me)
      onCreated(event)
    } catch (err) {
      setError(err?.message || 'Could not save the event.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={isAdmin ? 'Create an event' : 'Submit an event'} onClose={onClose}>
      <p className="callout">
        {isAdmin
          ? 'As an admin, your event is published straight away.'
          : 'Your event will be reviewed by an admin. It becomes public once approved.'}
      </p>
      <div className="form-grid form-grid--single">
        <label className="field"><span>Event title</span>
          <input maxLength={120} value={form.title} onChange={set('title')} placeholder="e.g. Tech Corps Meetup" />
        </label>
        <label className="field"><span>Description</span>
          <textarea rows={3} maxLength={2000} value={form.description} onChange={set('description')} placeholder="What's happening, who it's for, what to bring…" />
        </label>
      </div>
      <div className="form-grid">
        <label className="field"><span>Date</span>
          <input type="date" value={form.date} onChange={set('date')} />
        </label>
        <label className="field"><span>Time</span>
          <input type="time" value={form.time} onChange={set('time')} />
        </label>
        <label className="field"><span>Venue</span>
          <input maxLength={120} value={form.venue} onChange={set('venue')} placeholder="e.g. Alausa Secretariat" />
        </label>
        <label className="field"><span>State</span>
          <select value={form.state} onChange={set('state')}>
            <option value="">Choose a state</option>
            {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <div className="form-grid form-grid--single" style={{ marginTop: 14 }}>
        <label className="field"><span>Organiser</span>
          <input maxLength={80} value={form.organizer} onChange={set('organizer')} placeholder="e.g. NYSC Lagos, ICT CDS group" />
        </label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="btn-row btn-row--end">
        <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn--primary" disabled={saving || !ready} onClick={save}>
          {saving ? 'Saving…' : isAdmin ? 'Publish event' : 'Submit for review'}
        </button>
      </div>
    </Modal>
  )
}

function RejectEvent({ event, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const save = async () => {
    setSaving(true)
    await reviewEvent(event.id, 'REJECT', reason.trim())
    onDone()
  }
  return (
    <Modal title="Reject event" onClose={onClose}>
      <p className="admin-dialog__msg">“{event.title}” will not be published. The organiser will see your reason.</p>
      <div className="form-grid form-grid--single">
        <label className="field"><span>Reason (optional)</span>
          <textarea rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      </div>
      <div className="btn-row btn-row--end">
        <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn--danger" disabled={saving} onClick={save}>{saving ? 'Rejecting…' : 'Reject event'}</button>
      </div>
    </Modal>
  )
}
