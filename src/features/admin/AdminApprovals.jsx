import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { Check, X, Trash2, RotateCcw, ShieldOff, ExternalLink, EyeOff, Star } from 'lucide-react'
import ListState from '../../components/ui/ListState'
import { useApp } from '../../context/AppContext'
import usePaged from '../../lib/usePaged'
import useDebounced from '../../lib/useDebounced'
import {
  ownerOf, reasonOf, label, eventWhen, deadlineLabel, payLabel,
  EVENT_STATUSES, EVENT_CATEGORIES, EVENT_CATEGORY_LABELS, OPP_STATUSES, OPP_TYPES, OPP_TYPE_LABELS, STATUS_LABEL,
} from '../../lib/content'
import { listAdminEvents, decideEvent, removeEvent, restoreEvent, placeOf, goingCount } from '../events/eventsService'
import {
  listAdminOpportunities, decideOpportunity, removeOpportunity, restoreOpportunity, whereOf,
} from '../opportunities/opportunitiesService'
import { listAdminReviews, adminDeleteReview, scoreLabel } from '../ppa/ppaService'
import { Filters, ReasonDialog, StatusPill } from './adminShared'
import { dateTime } from './adminFormat'

const TABS = [
  { id: 'events', label: 'Events', count: 'pendingEvents' },
  { id: 'opportunities', label: 'Opportunities', count: 'pendingOpportunities' },
  { id: 'ppa', label: 'PPA reviews' },
]

// Review queue and moderation for the content corps members submit:
// events and opportunities wait here (status PENDING) until approved;
// PPA reviews go live straight away and can be deleted here.
export default function AdminApprovals() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'events'
  const { stats } = useOutletContext() || {}
  const counts = stats?.needsAttention || {}

  return (
    <div className="admin-panel">
      <div className="admin-subtabs">
        {TABS.map(t => (
          <button key={t.id} className={`chip ${tab === t.id ? 'chip--active' : ''}`} onClick={() => setParams({ tab: t.id })}>
            {t.label}
            {t.count && counts[t.count] > 0 && <span className="admin-tab__count">{counts[t.count]}</span>}
          </button>
        ))}
      </div>
      {tab === 'events' && <EventsQueue />}
      {tab === 'opportunities' && <OpportunitiesQueue />}
      {tab === 'ppa' && <PpaReviews />}
    </div>
  )
}

// Shared shape of the Events and Opportunities queues.
function useQueue(fetcher, extraDeps) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('PENDING')
  const term = useDebounced(q.trim())
  const list = usePaged((cursor) => fetcher({ status, q: term.slice(0, 80), cursor }), [status, term, ...extraDeps])
  return { q, setQ, status, setStatus, list }
}

function EventsQueue() {
  const { showToast } = useApp()
  const { reloadStats } = useOutletContext() || {}
  const [category, setCategory] = useState('')
  const { q, setQ, status, setStatus, list } = useQueue((p) => listAdminEvents({ ...p, category }), [category])
  const [acting, setActing] = useState(null) // { item, kind: 'reject' | 'remove' | 'restore' }

  const update = (id, patch, keep) => list.setItems(prev => (keep
    ? prev.map(e => (e.id === id ? { ...e, ...patch } : e))
    : prev.filter(e => e.id !== id)))

  const approve = async (e) => {
    try {
      await decideEvent(e.id, 'APPROVE')
      update(e.id, { status: 'PUBLISHED' }, !status)
      showToast('Event approved and published')
      reloadStats?.()
    } catch (err) {
      showToast(err?.response?.data?.message || 'Could not approve')
    }
  }

  const run = async (reason) => {
    const { item, kind } = acting
    if (kind === 'reject') await decideEvent(item.id, 'REJECT', reason)
    if (kind === 'remove') await removeEvent(item.id, reason)
    if (kind === 'restore') await restoreEvent(item.id, reason)
    const next = { reject: 'REJECTED', remove: 'REMOVED', restore: 'PUBLISHED' }[kind]
    update(item.id, { status: next, rejectionReason: kind === 'reject' ? reason : item.rejectionReason, removalReason: kind === 'remove' ? reason : null }, !status)
    showToast({ reject: 'Event rejected', remove: 'Event removed', restore: 'Event restored' }[kind])
    reloadStats?.()
  }

  return (
    <>
      <Filters q={q} onQ={setQ} placeholder="Search event titles"
        selects={[
          { label: 'Status', value: status, onChange: setStatus, options: [{ value: '', label: 'Any status' }, ...EVENT_STATUSES.map(s => ({ value: s, label: STATUS_LABEL[s] }))] },
          { label: 'Category', value: category, onChange: setCategory, options: [{ value: '', label: 'Any category' }, ...EVENT_CATEGORIES.map(c => ({ value: c, label: EVENT_CATEGORY_LABELS[c] }))] },
        ]} />
      {status === 'PENDING' && <div className="admin-filter-note">Oldest first. Approving publishes the event; rejecting sends your reason to the organiser.</div>}
      <div className="admin-list">
        {list.items.map(e => {
          const owner = ownerOf(e)
          return (
            <article key={e.id} className="admin-item">
              {e.coverImageUrl
                ? <div className="admin-thumb"><img src={e.coverImageUrl} alt="" /></div>
                : <div className="admin-thumb">{(e.title || '?').charAt(0)}</div>}
              <div className="admin-item__main">
                <div className="admin-item__title"><strong>{e.title}</strong> <StatusPill value={e.status} /> {e.category && <span className="pill pill--muted">{EVENT_CATEGORY_LABELS[e.category] || label(e.category)}</span>}</div>
                <div className="admin-item__meta">
                  {eventWhen(e.startsAt, e.endsAt)} · {placeOf(e) || '—'}
                  {e.status === 'PUBLISHED' && ` · ${goingCount(e)} going`}
                </div>
                <div className="admin-item__meta">
                  {owner?.username ? <>by <Link to={`/profile/${owner.username}`}>@{owner.username}</Link></> : 'by —'}
                  {owner?.email ? ` · ${owner.email}` : ''}{e.organizerName ? ` · organiser: ${e.organizerName}` : ''} · submitted {dateTime(e.createdAt)}
                </div>
                <p className="admin-item__text admin-item__text--clamp">{e.description}</p>
                {(e.registrationUrl || e.meetingUrl) && (
                  <div className="admin-item__meta">
                    {e.registrationUrl && <a href={e.registrationUrl} target="_blank" rel="noreferrer"><ExternalLink size={12} /> Registration link</a>}
                    {e.registrationUrl && e.meetingUrl && ' · '}
                    {e.meetingUrl && <a href={e.meetingUrl} target="_blank" rel="noreferrer"><ExternalLink size={12} /> Meeting link</a>}
                  </div>
                )}
                {reasonOf(e) && ['REJECTED', 'REMOVED', 'CANCELLED'].includes(e.status) && <p className="admin-item__note admin-item__note--bad">{STATUS_LABEL[e.status]}: {reasonOf(e)}</p>}
              </div>
              <div className="admin-item__actions">
                {e.status === 'PENDING' && (
                  <>
                    <button className="btn btn--primary btn--sm" onClick={() => approve(e)}><Check size={15} /> Approve</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setActing({ item: e, kind: 'reject' })}><X size={15} /> Reject</button>
                  </>
                )}
                {['PUBLISHED', 'CANCELLED'].includes(e.status) && <button className="btn btn--danger btn--sm" onClick={() => setActing({ item: e, kind: 'remove' })}><ShieldOff size={15} /> Remove</button>}
                {e.status === 'REMOVED' && <button className="btn btn--ghost btn--sm" onClick={() => setActing({ item: e, kind: 'restore' })}><RotateCcw size={15} /> Restore</button>}
              </div>
            </article>
          )
        })}
        <ListState loading={list.loading} error={list.error} empty={!list.items.length}
          emptyText={status === 'PENDING' ? 'No events waiting for review. 🎉' : 'No events match.'}
          hasMore={list.hasMore} onMore={list.loadMore} onRetry={list.reload} />
      </div>
      {acting && (
        <ReasonDialog
          title={{ reject: 'Reject event', remove: 'Remove event', restore: 'Restore event' }[acting.kind]}
          message={{
            reject: `“${acting.item.title}” will not be published. The organiser sees your reason.`,
            remove: `“${acting.item.title}” will be taken down. The organiser and everyone going are told.`,
            restore: `“${acting.item.title}” goes back live (this counts as approving it).`,
          }[acting.kind]}
          reasonLabel={acting.kind === 'restore' ? 'Note' : 'Reason (shown to the organiser)'}
          reasonRequired={acting.kind === 'remove'}
          danger={acting.kind !== 'restore'}
          confirmLabel={{ reject: 'Reject', remove: 'Remove', restore: 'Restore' }[acting.kind]}
          onConfirm={run}
          onClose={() => setActing(null)}
        />
      )}
    </>
  )
}

function OpportunitiesQueue() {
  const { showToast } = useApp()
  const { reloadStats } = useOutletContext() || {}
  const [type, setType] = useState('')
  const { q, setQ, status, setStatus, list } = useQueue((p) => listAdminOpportunities({ ...p, type }), [type])
  const [acting, setActing] = useState(null)

  const update = (id, patch, keep) => list.setItems(prev => (keep
    ? prev.map(o => (o.id === id ? { ...o, ...patch } : o))
    : prev.filter(o => o.id !== id)))

  const approve = async (o) => {
    try {
      await decideOpportunity(o.id, 'APPROVE')
      update(o.id, { status: 'OPEN' }, !status)
      showToast('Opportunity approved and published')
      reloadStats?.()
    } catch (err) {
      showToast(err?.response?.data?.message || 'Could not approve')
    }
  }

  const run = async (reason) => {
    const { item, kind } = acting
    if (kind === 'reject') await decideOpportunity(item.id, 'REJECT', reason)
    if (kind === 'remove') await removeOpportunity(item.id, reason)
    if (kind === 'restore') await restoreOpportunity(item.id, reason)
    const next = { reject: 'REJECTED', remove: 'REMOVED', restore: 'OPEN' }[kind]
    update(item.id, { status: next, rejectionReason: kind === 'reject' ? reason : item.rejectionReason, removalReason: kind === 'remove' ? reason : null }, !status)
    showToast({ reject: 'Opportunity rejected', remove: 'Opportunity removed', restore: 'Opportunity restored' }[kind])
    reloadStats?.()
  }

  return (
    <>
      <Filters q={q} onQ={setQ} placeholder="Search title, organisation"
        selects={[
          { label: 'Status', value: status, onChange: setStatus, options: [{ value: '', label: 'Any status' }, ...OPP_STATUSES.map(s => ({ value: s, label: STATUS_LABEL[s] }))] },
          { label: 'Type', value: type, onChange: setType, options: [{ value: '', label: 'Any type' }, ...OPP_TYPES.map(t => ({ value: t, label: OPP_TYPE_LABELS[t] }))] },
        ]} />
      {status === 'PENDING' && <div className="admin-filter-note">Oldest first. Approving publishes the post; rejecting sends your reason to the poster.</div>}
      <div className="admin-list">
        {list.items.map(o => {
          const owner = ownerOf(o)
          const pay = payLabel(o)
          return (
            <article key={o.id} className="admin-item">
              <div className="admin-thumb">{(o.organization || o.title || '?').charAt(0)}</div>
              <div className="admin-item__main">
                <div className="admin-item__title"><strong>{o.title}</strong> <StatusPill value={o.status} /> <span className="pill pill--muted">{OPP_TYPE_LABELS[o.type] || label(o.type)}</span></div>
                <div className="admin-item__meta">{o.organization} · {whereOf(o)}{pay ? ` · ${pay}` : ''}{o.deadline ? ` · ${deadlineLabel(o.deadline)}` : ''}</div>
                <div className="admin-item__meta">
                  {owner?.username ? <>by <Link to={`/profile/${owner.username}`}>@{owner.username}</Link></> : 'by —'}
                  {owner?.email ? ` · ${owner.email}` : ''}{owner?.role ? ` · ${label(owner.role)}` : ''} · submitted {dateTime(o.createdAt)}
                </div>
                <p className="admin-item__text admin-item__text--clamp">{o.description}</p>
                {(o.applyUrl || o.applyEmail) && (
                  <div className="admin-item__meta">
                    Apply: {o.applyUrl && <a href={o.applyUrl} target="_blank" rel="noreferrer">{o.applyUrl}</a>}{o.applyUrl && o.applyEmail && ' · '}{o.applyEmail}
                  </div>
                )}
                {reasonOf(o) && ['REJECTED', 'REMOVED'].includes(o.status) && <p className="admin-item__note admin-item__note--bad">{STATUS_LABEL[o.status]}: {reasonOf(o)}</p>}
              </div>
              <div className="admin-item__actions">
                {o.status === 'PENDING' && (
                  <>
                    <button className="btn btn--primary btn--sm" onClick={() => approve(o)}><Check size={15} /> Approve</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setActing({ item: o, kind: 'reject' })}><X size={15} /> Reject</button>
                  </>
                )}
                {['OPEN', 'CLOSED'].includes(o.status) && <button className="btn btn--danger btn--sm" onClick={() => setActing({ item: o, kind: 'remove' })}><ShieldOff size={15} /> Remove</button>}
                {o.status === 'REMOVED' && <button className="btn btn--ghost btn--sm" onClick={() => setActing({ item: o, kind: 'restore' })}><RotateCcw size={15} /> Restore</button>}
              </div>
            </article>
          )
        })}
        <ListState loading={list.loading} error={list.error} empty={!list.items.length}
          emptyText={status === 'PENDING' ? 'No opportunities waiting for review. 🎉' : 'No opportunities match.'}
          hasMore={list.hasMore} onMore={list.loadMore} onRetry={list.reload} />
      </div>
      {acting && (
        <ReasonDialog
          title={{ reject: 'Reject opportunity', remove: 'Remove opportunity', restore: 'Restore opportunity' }[acting.kind]}
          message={{
            reject: `“${acting.item.title}” will not be published. The poster sees your reason.`,
            remove: `“${acting.item.title}” will be taken down. The poster is told.`,
            restore: `“${acting.item.title}” goes back live (this counts as approving it).`,
          }[acting.kind]}
          reasonLabel={acting.kind === 'restore' ? 'Note' : 'Reason (shown to the poster)'}
          reasonRequired={acting.kind === 'remove'}
          danger={acting.kind !== 'restore'}
          confirmLabel={{ reject: 'Reject', remove: 'Remove', restore: 'Restore' }[acting.kind]}
          onConfirm={run}
          onClose={() => setActing(null)}
        />
      )}
    </>
  )
}

function PpaReviews() {
  const { showToast } = useApp()
  const [q, setQ] = useState('')
  const term = useDebounced(q.trim())
  const [deleting, setDeleting] = useState(null)
  const list = usePaged((cursor) => listAdminReviews({ q: term.slice(0, 80) || undefined, cursor }), [term])

  const remove = async (reason) => {
    await adminDeleteReview(deleting.id, reason)
    list.setItems(prev => prev.filter(r => r.id !== deleting.id))
    showToast('Review deleted')
  }

  return (
    <>
      <Filters q={q} onQ={setQ} placeholder="Search review text or PPA" />
      <div className="admin-filter-note">PPA reviews go live straight away. Authors are shown here even when they posted anonymously.</div>
      <div className="admin-list">
        {list.items.map(r => {
          const author = r.author || r.user
          return (
            <article key={r.id} className="admin-item">
              <div className="admin-thumb">{(r.ppa?.name || '?').charAt(0)}</div>
              <div className="admin-item__main">
                <div className="admin-item__title">
                  <strong>{r.ppa?.name || 'PPA'}</strong>
                  <span className="rating"><Star size={13} fill="currentColor" /> {r.overallRating}</span>
                  {r.isAnonymous && <span className="pill pill--muted"><EyeOff size={11} /> Anonymous</span>}
                </div>
                <div className="admin-item__meta">
                  {[r.ppa?.lga, r.ppa?.state].filter(Boolean).join(', ')}
                  {author?.username && <> · by <Link to={`/profile/${author.username}`}>@{author.username}</Link></>}
                  {author?.email ? ` · ${author.email}` : ''} · {dateTime(r.createdAt)}
                </div>
                <div className="admin-item__meta">
                  Environment {scoreLabel(r.environment)} · Learning {scoreLabel(r.learning)} · Workload {scoreLabel(r.workload)} · Staff {scoreLabel(r.staffRelationship)}
                </div>
                <p className="admin-item__text">{r.content}</p>
              </div>
              <div className="admin-item__actions">
                <button className="btn btn--danger btn--sm" onClick={() => setDeleting(r)}><Trash2 size={15} /> Delete</button>
              </div>
            </article>
          )
        })}
        <ListState loading={list.loading} error={list.error} empty={!list.items.length} emptyText="No PPA reviews match."
          hasMore={list.hasMore} onMore={list.loadMore} onRetry={list.reload} />
      </div>
      {deleting && (
        <ReasonDialog
          title="Delete PPA review"
          danger
          confirmLabel="Delete review"
          message={`Delete this review of ${deleting.ppa?.name || 'the PPA'}? The PPA's averages are updated and the author is told.`}
          reasonLabel="Reason (sent to the author, saved in the audit log)"
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}
