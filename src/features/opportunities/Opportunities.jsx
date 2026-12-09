import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Briefcase, GraduationCap, Award, ArrowRight, Calendar, Plus, Search, Clock, Pencil, Trash2,
  Lock, Unlock, ExternalLink, Mail, ShieldOff, RotateCcw, MapPin, Wallet, Hourglass, Info,
  Laptop, Trophy, Coins, Users, Store, Sparkles,
} from 'lucide-react'
import Modal from '../../components/ui/Modal'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import ListState from '../../components/ui/ListState'
import ScrollRow from '../../components/ui/ScrollRow'
import { ReasonDialog } from '../admin/adminShared'
import { useApp } from '../../context/AppContext'
import { errorMessage } from '../../lib/api'
import { NIGERIAN_STATES, timeAgo } from '../../lib/format'
import usePaged from '../../lib/usePaged'
import useDebounced from '../../lib/useDebounced'
import {
  canSubmit, submitBlockedReason, isOwnedBy, ownerOf, reasonOf, changedFields, httpsUrl, label,
  OPP_TYPES, OPP_TYPE_LABELS, OPP_MODES, MODE_LABELS, EMPLOYMENT_TYPES, OPP_STATUSES,
  STATUS_LABEL, STATUS_TONE, deadlineLabel, payLabel, toLagosInputs,
} from '../../lib/content'
import {
  listOpportunities, listMyOpportunities, getOpportunity, createOpportunity, updateOpportunity,
  setOpportunityStatus, deleteOpportunity, removeOpportunity, restoreOpportunity, whereOf,
} from './opportunitiesService'

const TYPE_ICONS = {
  JOB: Briefcase, INTERNSHIP: Laptop, FREELANCE: Sparkles, SCHOLARSHIP: Award, GRANT: Coins,
  TRAINING: GraduationCap, COMPETITION: Trophy, BUSINESS: Store, NETWORKING: Users, OTHER: Briefcase,
}

export default function Opportunities() {
  const { me, showToast } = useApp()
  const isAdmin = me.role === 'ADMIN'
  const canPost = canSubmit(me)

  const [tab, setTab] = useState('browse')
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const term = useDebounced(q.trim())
  const [mode, setMode] = useState('')
  const [employmentType, setEmploymentType] = useState('')
  const [state, setState] = useState('')
  const [status, setStatus] = useState('')

  const list = usePaged((cursor) => (tab === 'mine'
    ? listMyOpportunities({ status, cursor })
    : listOpportunities({ type, mode, employmentType, state, q: term.slice(0, 80), cursor })),
  [tab, type, mode, employmentType, state, term, status])

  // /opportunities?id=… (e.g. from search or a shared link) opens that post.
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState(() => (params.get('id') ? { type: 'detail', item: { id: params.get('id') } } : null)) // { type, item }
  const close = () => {
    setDialog(null)
    if (params.get('id')) setParams({}, { replace: true })
  }
  const open = (kind, item) => setDialog({ type: kind, item })
  const replace = (updated) => list.setItems(prev => prev.map(o => (o.id === updated.id ? { ...o, ...updated } : o)))
  const drop = (id) => list.setItems(prev => prev.filter(o => o.id !== id))

  const toggleOpen = async (o) => {
    const next = o.status === 'CLOSED' ? 'OPEN' : 'CLOSED'
    try {
      const updated = await setOpportunityStatus(o.id, next)
      const merged = { ...o, ...(updated || {}), status: next }
      if (tab === 'browse' && next === 'CLOSED') drop(o.id)
      else replace(merged)
      if (dialog?.type === 'detail') setDialog({ type: 'detail', item: merged })
      showToast(next === 'CLOSED' ? 'Closed. It no longer shows in the list.' : 'Open again')
    } catch (err) {
      showToast(errorMessage(err))
    }
  }

  const switchTab = (id) => { setTab(id); if (id === tab) list.reload() }
  const filtered = !!(type || term || mode || employmentType || state)

  return (
    <div className="page">
      <header className="page__head page__head--row">
        <div>
          <h1 className="page__title">Opportunities</h1>
          <p className="page__sub">Jobs, internships, training and professional opportunities</p>
        </div>
        {canPost && (
          <button className="btn btn--primary btn--sm" onClick={() => open('create')}>
            <Plus size={16} /> Post opportunity
          </button>
        )}
      </header>

      {!canPost && ['SERVING_CORPER', 'EX_CORPER', 'PROSPECTIVE_CORPER', 'RECRUITER', 'BUSINESS'].includes(me.role) && (
        <div className="callout"><Info size={14} /> {submitBlockedReason(me, 'post opportunities')}</div>
      )}

      {canPost && (
        <div className="segmented">
          <button className={tab === 'browse' ? 'is-active' : ''} onClick={() => switchTab('browse')}>Browse</button>
          <button className={tab === 'mine' ? 'is-active' : ''} onClick={() => switchTab('mine')}>My posts</button>
        </div>
      )}

      {tab === 'browse' && (
        <>
          <ScrollRow>
            <button className={`chip ${!type ? 'chip--active' : ''}`} onClick={() => setType('')}>All</button>
            {OPP_TYPES.map(t => (
              <button key={t} className={`chip ${type === t ? 'chip--active' : ''}`} onClick={() => setType(t)}>{OPP_TYPE_LABELS[t]}</button>
            ))}
            <Link to="/events" className="chip"><Calendar size={13} /> Events</Link>
          </ScrollRow>
          <div className="market-filters content-filters">
            <form className="msg-search" onSubmit={(e) => e.preventDefault()}>
              <Search size={15} />
              <input placeholder="Search title, organisation or description" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} />
            </form>
            <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Work mode">
              <option value="">On-site or remote</option>
              {OPP_MODES.map(m => <option key={m} value={m}>{MODE_LABELS[m]}</option>)}
            </select>
            <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} aria-label="Employment type">
              <option value="">Any schedule</option>
              {EMPLOYMENT_TYPES.map(m => <option key={m} value={m}>{label(m)}</option>)}
            </select>
            <select value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
              <option value="">All states</option>
              {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
        </>
      )}

      {tab === 'mine' && (
        <div className="market-filters content-filters">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">Every status</option>
            {OPP_STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          {!isAdmin && <p className="events-note">Posts are reviewed by an admin before they go public. Editing an approved post sends it back for review.</p>}
        </div>
      )}

      <div className="opp-list">
        {list.items.map(o => (
          <OpportunityRow key={o.id} item={o} showStatus={tab === 'mine'} me={me} onView={() => open('detail', o)} />
        ))}
      </div>
      <ListState
        loading={list.loading}
        error={list.error}
        empty={!list.items.length}
        emptyText={tab === 'mine'
          ? (status ? `None of your posts are "${STATUS_LABEL[status]}".` : "You haven't posted any opportunities yet.")
          : (filtered ? 'No open opportunities match these filters.' : 'No open opportunities right now. Check back soon.')}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
      />

      {dialog?.type === 'detail' && (
        <OpportunityDetail
          item={dialog.item}
          me={me}
          isAdmin={isAdmin}
          onLoaded={(full) => { replace(full); setDialog(d => (d?.type === 'detail' ? { ...d, item: { ...d.item, ...full } } : d)) }}
          onClose={close}
          onEdit={() => open('edit', dialog.item)}
          onToggle={() => toggleOpen(dialog.item)}
          onDelete={() => open('delete', dialog.item)}
          onRemove={() => open('remove', dialog.item)}
          onRestore={() => open('restore', dialog.item)}
        />
      )}

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <OpportunityForm
          item={dialog.item}
          isAdmin={isAdmin}
          defaultState={me.state || ''}
          onClose={close}
          onSaved={(saved, created) => {
            close()
            if (created) {
              if (saved.status === 'OPEN' || isAdmin) { showToast('Opportunity published 🎉'); switchTab('browse') }
              else { showToast('Submitted for review. You’ll be notified when an admin decides.'); switchTab('mine') }
            } else {
              replace(saved)
              showToast(saved.status === 'PENDING' && !isAdmin ? 'Changes saved and sent for review' : 'Opportunity updated')
            }
          }}
        />
      )}

      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="Delete this opportunity?"
          danger
          confirmLabel="Delete"
          message={(
            <>
              <p>You're about to delete <strong>{dialog.item.title}</strong>.</p>
              <ul>
                <li>It disappears for everyone straight away.</li>
                <li>This cannot be undone. To hide it for now, close it instead.</li>
              </ul>
            </>
          )}
          onConfirm={async () => {
            await deleteOpportunity(dialog.item.id)
            drop(dialog.item.id)
            showToast('Opportunity deleted')
          }}
          onClose={close}
        />
      )}

      {dialog?.type === 'remove' && (
        <ReasonDialog
          title="Remove this opportunity?"
          message={`“${dialog.item.title}” will be taken down. The poster is told and sees your reason. You can restore it later from Admin → Approvals.`}
          reasonLabel="Reason (shown to the poster)"
          reasonRequired
          confirmLabel="Remove"
          danger
          onConfirm={async (reason) => {
            await removeOpportunity(dialog.item.id, reason)
            if (tab === 'mine') replace({ ...dialog.item, status: 'REMOVED', removalReason: reason })
            else drop(dialog.item.id)
            showToast('Opportunity removed')
          }}
          onClose={close}
        />
      )}

      {dialog?.type === 'restore' && (
        <ReasonDialog
          title="Restore this opportunity?"
          message={`“${dialog.item.title}” goes back live (this counts as approving it).`}
          confirmLabel="Restore"
          onConfirm={async (reason) => {
            await restoreOpportunity(dialog.item.id, reason)
            replace({ ...dialog.item, status: 'OPEN' })
            showToast('Opportunity restored')
          }}
          onClose={close}
        />
      )}
    </div>
  )
}

// One opportunity in a list. Also used by the search page.
export function OpportunityRow({ item: o, showStatus, me, onView }) {
  const Icon = TYPE_ICONS[o.type] || Briefcase
  const pay = payLabel(o)
  const reason = reasonOf(o)
  return (
    <article className="opp">
      <span className="opp__icon"><Icon size={20} /></span>
      <div className="opp__body">
        <div className="opp__chips">
          <span className="chip chip--soft">{OPP_TYPE_LABELS[o.type] || label(o.type)}</span>
          {o.employmentType && <span className="pill pill--muted">{label(o.employmentType)}</span>}
          {showStatus && o.status && <span className={`pill pill--${STATUS_TONE[o.status] || 'muted'}`}>{STATUS_LABEL[o.status] || o.status}</span>}
        </div>
        <button className="opp__title" onClick={onView}>{o.title}</button>
        <span className="opp__org">{o.organization} · {whereOf(o)}</span>
        {(pay || o.duration) && <span className="opp__meta">{[pay, o.duration].filter(Boolean).join(' · ')}</span>}
        {o.deadline && <span className="opp__deadline"><Clock size={12} /> {deadlineLabel(o.deadline)}</span>}
        {showStatus && reason && ['REJECTED', 'REMOVED'].includes(o.status) && (
          <span className="admin-item__note admin-item__note--bad">{o.status === 'REMOVED' ? 'Removed' : 'Not approved'}: {reason}</span>
        )}
        {showStatus && o.status === 'PENDING' && me?.role !== 'ADMIN' && (
          <span className="events-pending"><Clock size={13} /> Waiting for an admin. Only you can see it for now.</span>
        )}
      </div>
      <button className="btn btn--primary btn--sm opp__cta" onClick={onView}>
        View <ArrowRight size={15} />
      </button>
    </article>
  )
}

function OpportunityDetail({ item, me, isAdmin, onLoaded, onClose, onEdit, onToggle, onDelete, onRemove, onRestore }) {
  const [loadError, setLoadError] = useState('')
  useEffect(() => {
    let cancelled = false
    getOpportunity(item.id)
      .then(full => { if (!cancelled && full?.id) onLoaded(full) })
      .catch(err => { if (!cancelled) setLoadError(errorMessage(err)) })
    return () => { cancelled = true }
    // Load once per opened item.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])

  const o = item
  const mine = isOwnedBy(o, me)
  const poster = ownerOf(o)
  const pay = payLabel(o)
  const reason = reasonOf(o)
  const Icon = TYPE_ICONS[o.type] || Briefcase
  const canApply = o.status === 'OPEN' || !o.status
  const applyMail = o.applyEmail ? `mailto:${o.applyEmail}?subject=${encodeURIComponent(`Application: ${o.title}`)}` : ''

  return (
    <Modal title="Opportunity" onClose={onClose} wide>
      <div className="opp-detail">
        {!o.title && !loadError && <div className="empty">Loading…</div>}
        {o.title && (<>
        <div className="opp-detail__head">
          <span className="opp__icon"><Icon size={22} /></span>
          <div>
            <h2 className="opp-detail__title">{o.title}</h2>
            <p className="opp-detail__org">{o.organization}</p>
          </div>
        </div>
        <div className="opp__chips">
          <span className="chip chip--soft">{OPP_TYPE_LABELS[o.type] || label(o.type)}</span>
          {o.mode && <span className="pill pill--muted">{MODE_LABELS[o.mode]}</span>}
          {o.employmentType && <span className="pill pill--muted">{label(o.employmentType)}</span>}
          {o.status && o.status !== 'OPEN' && <span className={`pill pill--${STATUS_TONE[o.status] || 'muted'}`}>{STATUS_LABEL[o.status] || o.status}</span>}
        </div>

        <dl className="event-detail__facts">
          <div><dt><MapPin size={15} /> Location</dt><dd>{whereOf(o)}</dd></div>
          {pay && <div><dt><Wallet size={15} /> Pay</dt><dd>{pay}</dd></div>}
          {o.duration && <div><dt><Hourglass size={15} /> Duration</dt><dd>{o.duration}</dd></div>}
          {o.deadline && <div><dt><Clock size={15} /> Deadline</dt><dd>{deadlineLabel(o.deadline)}</dd></div>}
        </dl>

        <p className="opp-detail__desc">{o.description}</p>
        {poster?.fullName && <p className="muted-text">Posted by {poster.fullName}{o.createdAt ? ` · ${timeAgo(o.createdAt)}` : ''}</p>}
        {reason && ['REJECTED', 'REMOVED'].includes(o.status) && <p className="admin-item__note admin-item__note--bad">Reason: {reason}</p>}
        {loadError && <p className="form-error">{loadError}</p>}

        <div className="btn-row btn-row--wrap">
          {canApply && o.applyUrl && (
            <a className="btn btn--primary" href={o.applyUrl} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Apply now</a>
          )}
          {canApply && o.applyEmail && (
            <a className={`btn ${o.applyUrl ? 'btn--ghost' : 'btn--primary'}`} href={applyMail}><Mail size={15} /> Apply by email</a>
          )}
          {o.status === 'CLOSED' && <span className="muted-text">Applications are closed.</span>}
        </div>

        {(mine || isAdmin) && (
          <div className="opp-detail__manage">
            <span className="opp-detail__manage-label">{mine ? 'Manage your post' : 'Admin'}</span>
            <div className="btn-row btn-row--wrap">
              {(isAdmin || o.status !== 'REMOVED') && <button className="btn btn--ghost btn--sm" onClick={onEdit}><Pencil size={14} /> Edit</button>}
              {mine && (o.status === 'OPEN' || o.status === 'CLOSED') && (
                <button className="btn btn--ghost btn--sm" onClick={onToggle}>
                  {o.status === 'CLOSED' ? <><Unlock size={14} /> Reopen</> : <><Lock size={14} /> Close</>}
                </button>
              )}
              {mine && o.status !== 'REMOVED' && <button className="btn btn--ghost btn--sm btn--ghost-danger" onClick={onDelete}><Trash2 size={14} /> Delete</button>}
              {isAdmin && !mine && o.status !== 'REMOVED' && <button className="btn btn--ghost btn--sm btn--ghost-danger" onClick={onRemove}><ShieldOff size={14} /> Remove</button>}
              {isAdmin && o.status === 'REMOVED' && <button className="btn btn--ghost btn--sm" onClick={onRestore}><RotateCcw size={14} /> Restore</button>}
            </div>
          </div>
        )}
        </>)}
        {!o.title && loadError && <p className="form-error">{loadError}</p>}
      </div>
    </Modal>
  )
}

function formFrom(o, defaultState) {
  return {
    type: o?.type || 'JOB',
    title: o?.title || '',
    organization: o?.organization || '',
    description: o?.description || '',
    mode: o?.mode || '',
    employmentType: o?.employmentType || '',
    state: o?.state || (o ? '' : defaultState),
    city: o?.city || '',
    country: o?.country || '',
    compensationMin: o?.compensationMin ?? '',
    compensationMax: o?.compensationMax ?? '',
    compensationNote: o?.compensationNote || '',
    duration: o?.duration || '',
    deadline: o?.deadline ? toLagosInputs(o.deadline).date : '',
    applyUrl: o?.applyUrl || '',
    applyEmail: o?.applyEmail || '',
  }
}

function bodyFrom(f) {
  const num = (v) => (v === '' || v == null ? '' : Math.round(Number(v)))
  return {
    type: f.type,
    title: f.title.trim(),
    organization: f.organization.trim(),
    description: f.description.trim(),
    mode: f.mode,
    employmentType: f.employmentType,
    state: f.state,
    city: f.city.trim(),
    country: f.country.trim(),
    compensationMin: num(f.compensationMin),
    compensationMax: num(f.compensationMax),
    compensationNote: f.compensationNote.trim(),
    duration: f.duration.trim(),
    deadline: f.deadline,
    applyUrl: httpsUrl(f.applyUrl),
    applyEmail: f.applyEmail.trim(),
  }
}

function OpportunityForm({ item, isAdmin, defaultState, onClose, onSaved }) {
  const editing = !!item
  const [initial] = useState(() => formFrom(item, defaultState))
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))

  const ready = form.title.trim().length >= 3 && form.organization.trim().length >= 2 && form.description.trim().length >= 20
  const today = new Date().toISOString().slice(0, 10)
  const jobLike = ['JOB', 'INTERNSHIP', 'FREELANCE'].includes(form.type)

  const save = async () => {
    const min = form.compensationMin === '' ? null : Number(form.compensationMin)
    const max = form.compensationMax === '' ? null : Number(form.compensationMax)
    if (min != null && max != null && min > max) { setError('The lowest pay can’t be more than the highest.'); return }
    if (form.deadline && form.deadline < today && form.deadline !== initial.deadline) { setError('The deadline must be today or later.'); return }
    if (form.applyEmail && !/^\S+@\S+\.\S+$/.test(form.applyEmail.trim())) { setError('That application email doesn’t look right.'); return }
    setSaving(true)
    setError('')
    try {
      const body = bodyFrom(form)
      if (editing) {
        const changes = changedFields(body, bodyFrom(initial))
        if (!Object.keys(changes).length) { onClose(); return }
        const saved = await updateOpportunity(item.id, changes)
        onSaved({ ...item, ...changes, ...(saved || {}) }, false)
      } else {
        const clean = Object.fromEntries(Object.entries(body).filter(([, v]) => v !== '' && v != null))
        const saved = await createOpportunity(clean)
        onSaved(saved || {}, true)
      }
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  const note = isAdmin
    ? 'As an admin, your post is published straight away.'
    : editing && item.status === 'OPEN'
      ? 'Editing an approved post sends it back to an admin for review. It is hidden until approved again.'
      : 'An admin reviews your post before it becomes public. You’ll get a notification when they decide.'

  return (
    <Modal title={editing ? 'Edit opportunity' : 'Post an opportunity'} onClose={saving ? () => {} : onClose} wide>
      <p className="callout">{note}</p>
      <div className="form-grid">
        <label className="field"><span>Type</span>
          <select value={form.type} onChange={set('type')}>
            {OPP_TYPES.map(t => <option key={t} value={t}>{label(t)}</option>)}
          </select>
        </label>
        <label className="field"><span>Organisation</span>
          <input maxLength={120} value={form.organization} onChange={set('organization')} placeholder="e.g. Paystack" />
        </label>
      </div>
      <div className="form-grid form-grid--single form-grid--spaced">
        <label className="field"><span>Title</span>
          <input maxLength={150} value={form.title} onChange={set('title')} placeholder="e.g. Frontend Developer (Entry level)" />
        </label>
        <label className="field"><span>Description</span>
          <textarea rows={5} maxLength={5000} value={form.description} onChange={set('description')} placeholder="What the role or programme involves, who should apply, requirements, benefits…" />
        </label>
      </div>
      <div className="form-grid form-grid--spaced">
        <label className="field"><span>Work mode (optional)</span>
          <select value={form.mode} onChange={set('mode')}>
            <option value="">Not specified</option>
            {OPP_MODES.map(m => <option key={m} value={m}>{MODE_LABELS[m]}</option>)}
          </select>
        </label>
        {jobLike && (
          <label className="field"><span>Schedule (optional)</span>
            <select value={form.employmentType} onChange={set('employmentType')}>
              <option value="">Not specified</option>
              {EMPLOYMENT_TYPES.map(m => <option key={m} value={m}>{label(m)}</option>)}
            </select>
          </label>
        )}
        <label className="field"><span>State (optional)</span>
          <select value={form.state} onChange={set('state')}>
            <option value="">Anywhere / not specified</option>
            {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="field"><span>City (optional)</span>
          <input maxLength={80} value={form.city} onChange={set('city')} placeholder="e.g. Ikeja" />
        </label>
        <label className="field"><span>Pay from, ₦ (optional)</span>
          <input type="number" min={0} step={1000} value={form.compensationMin} onChange={set('compensationMin')} placeholder="e.g. 300000" />
        </label>
        <label className="field"><span>Pay up to, ₦ (optional)</span>
          <input type="number" min={0} step={1000} value={form.compensationMax} onChange={set('compensationMax')} placeholder="e.g. 450000" />
        </label>
        <label className="field"><span>Pay note (optional)</span>
          <input maxLength={200} value={form.compensationNote} onChange={set('compensationNote')} placeholder="e.g. per month, plus HMO" />
        </label>
        <label className="field"><span>Duration (optional)</span>
          <input maxLength={80} value={form.duration} onChange={set('duration')} placeholder="e.g. 6 months" />
        </label>
        <label className="field"><span>Application deadline (optional)</span>
          <input type="date" min={today} value={form.deadline} onChange={set('deadline')} />
        </label>
        <label className="field"><span>Country (optional)</span>
          <input maxLength={80} value={form.country} onChange={set('country')} placeholder="Nigeria" />
        </label>
        <label className="field"><span>Application link</span>
          <input value={form.applyUrl} onChange={set('applyUrl')} placeholder="https://…" />
        </label>
        <label className="field"><span>…or application email</span>
          <input type="email" maxLength={254} value={form.applyEmail} onChange={set('applyEmail')} placeholder="careers@company.com" />
        </label>
      </div>
      {!ready && <p className="field-hint">Add a title, the organisation and a description of at least 20 characters.</p>}
      {error && <p className="form-error">{error}</p>}
      <div className="btn-row btn-row--end">
        <button className="btn btn--ghost" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn--primary" disabled={saving || !ready} onClick={save}>
          {saving ? 'Saving…' : editing ? 'Save changes' : isAdmin ? 'Publish' : 'Submit for review'}
        </button>
      </div>
    </Modal>
  )
}
