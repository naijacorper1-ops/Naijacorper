import { useEffect, useState } from 'react'
import { Star, MapPin, Search, Plus, Pencil, Trash2, Info, Building2, Check, EyeOff, X } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import ListState from '../../components/ui/ListState'
import { useApp } from '../../context/AppContext'
import { errorMessage } from '../../lib/api'
import { NIGERIAN_STATES, timeAgo } from '../../lib/format'
import usePaged from '../../lib/usePaged'
import useDebounced from '../../lib/useDebounced'
import {
  canReviewPpa, ppaBlockedReason, PPA_SECTORS, SECTOR_LABELS, QUALITY, LEVEL, label,
} from '../../lib/content'
import {
  listPpas, suggestPpas, getPpa, listPpaReviews, listMyReviews, submitReview, updateReview,
  deleteReview, scoreLabel, ratingOf, highlightText, distributionRows,
} from './ppaService'

const SCORES = [
  { key: 'environment', label: 'Environment', values: QUALITY },
  { key: 'learning', label: 'Learning', values: LEVEL },
  { key: 'workload', label: 'Workload', values: LEVEL },
  { key: 'staffRelationship', label: 'Staff relationship', values: QUALITY },
]

const placeLine = (p) => [p?.lga, p?.state].filter(Boolean).join(', ')

export default function PPA() {
  const { me, showToast } = useApp()
  const canReview = canReviewPpa(me)

  const [tab, setTab] = useState('browse')
  const [q, setQ] = useState('')
  const term = useDebounced(q.trim())
  const [state, setState] = useState('')
  const [sector, setSector] = useState('')

  const list = usePaged((cursor) => (tab === 'mine'
    ? listMyReviews(cursor)
    : listPpas({ q: term.slice(0, 80), state, sector, cursor })),
  [tab, term, state, sector])

  // { type: 'ppa', ppa } | { type: 'write', ppa? } | { type: 'edit', review, ppa } | { type: 'delete', review, ppa }
  const [dialog, setDialog] = useState(null)
  const close = () => setDialog(null)
  // Bumped after a review changes so an open PPA reloads its numbers.
  const [version, setVersion] = useState(0)

  const afterChange = (message) => {
    showToast(message)
    list.reload()
    setVersion(v => v + 1)
  }

  return (
    <div className="page">
      <header className="page__head page__head--row">
        <div>
          <h1 className="page__title">PPA reviews</h1>
          <p className="page__sub">Community-powered reviews of places of primary assignment</p>
        </div>
        {canReview && (
          <button className="btn btn--primary btn--sm" onClick={() => setDialog({ type: 'write' })}>
            <Plus size={16} /> Write a review
          </button>
        )}
      </header>

      <div className="callout">
        Reviews are shared by corps members and are anonymous unless the writer chooses otherwise. Treat them as community experiences, not official ratings.
        {!canReview && <><br /><Info size={13} /> {ppaBlockedReason(me)}</>}
      </div>

      {canReview && (
        <div className="segmented">
          <button className={tab === 'browse' ? 'is-active' : ''} onClick={() => setTab('browse')}>Browse PPAs</button>
          <button className={tab === 'mine' ? 'is-active' : ''} onClick={() => setTab('mine')}>My reviews</button>
        </div>
      )}

      {tab === 'browse' && (
        <div className="market-filters content-filters">
          <form className="msg-search" onSubmit={(e) => e.preventDefault()}>
            <Search size={15} />
            <input placeholder="Search a PPA by name" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <select value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
            <option value="">All states</option>
            {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
          </select>
          <select value={sector} onChange={(e) => setSector(e.target.value)} aria-label="Sector">
            <option value="">All sectors</option>
            {PPA_SECTORS.map(s => <option key={s} value={s}>{SECTOR_LABELS[s]}</option>)}
          </select>
        </div>
      )}

      <div className="ppa-list">
        {tab === 'browse' && list.items.map(p => (
          <PpaCard key={p.id} ppa={p} onOpen={() => setDialog({ type: 'ppa', ppa: p })} />
        ))}
        {tab === 'mine' && list.items.map(r => (
          <ReviewCard
            key={r.id}
            review={r}
            ppa={r.ppa}
            showPpa
            onOpenPpa={() => r.ppa && setDialog({ type: 'ppa', ppa: r.ppa })}
            onEdit={() => setDialog({ type: 'edit', review: r, ppa: r.ppa })}
            onDelete={() => setDialog({ type: 'delete', review: r, ppa: r.ppa })}
          />
        ))}
      </div>
      <ListState
        loading={list.loading}
        error={list.error}
        empty={!list.items.length}
        emptyText={tab === 'mine'
          ? "You haven't reviewed a PPA yet."
          : term || state || sector ? 'No reviewed PPAs match. Try another spelling or filter.' : 'No PPA reviews yet. Be the first to share your experience.'}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
      />

      {dialog?.type === 'ppa' && (
        <PpaDetail
          key={version}
          ppa={dialog.ppa}
          canReview={canReview}
          onClose={close}
          onWrite={(ppa) => setDialog({ type: 'write', ppa, back: dialog.ppa })}
          onEdit={(review, ppa) => setDialog({ type: 'edit', review, ppa, back: dialog.ppa })}
          onDelete={(review, ppa) => setDialog({ type: 'delete', review, ppa, back: dialog.ppa })}
        />
      )}

      {(dialog?.type === 'write' || dialog?.type === 'edit') && (
        <ReviewForm
          review={dialog.review}
          ppa={dialog.ppa}
          defaultState={me.state || ''}
          onClose={() => setDialog(dialog.back ? { type: 'ppa', ppa: dialog.back } : null)}
          onSaved={(created) => {
            setDialog(dialog.back ? { type: 'ppa', ppa: dialog.back } : null)
            afterChange(created ? 'Thanks! Your review is live.' : 'Review updated')
          }}
        />
      )}

      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="Delete your review?"
          danger
          confirmLabel="Delete review"
          message={(
            <>
              <p>Your review of <strong>{dialog.ppa?.name || 'this PPA'}</strong> will be removed and its ratings taken out of the averages.</p>
              <p>You can write a new one later.</p>
            </>
          )}
          onConfirm={async () => {
            await deleteReview(dialog.review.id)
            afterChange('Review deleted')
          }}
          onClose={() => setDialog(dialog.back ? { type: 'ppa', ppa: dialog.back } : null)}
        />
      )}
    </div>
  )
}

function Stars({ value, size = 14 }) {
  const v = Math.round(value || 0)
  return (
    <span className="stars" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map(i => <Star key={i} size={size} fill={i <= v ? 'currentColor' : 'none'} className={i <= v ? '' : 'stars__off'} />)}
    </span>
  )
}

function PpaCard({ ppa: p, onOpen }) {
  const rating = ratingOf(p)
  const quote = highlightText(p)
  return (
    <article className="ppa ppa--clickable" onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <div className="ppa__head">
        <div className="ppa__thumb">{(p.name || '?').charAt(0).toUpperCase()}</div>
        <div className="ppa__title">
          <span className="ppa__name">{p.name}</span>
          <span className="ppa__loc">
            <MapPin size={13} /> {placeLine(p) || '—'}
            {p.sector && <span className="ppa__sector">· {SECTOR_LABELS[p.sector] || label(p.sector)}</span>}
          </span>
        </div>
        {rating != null && <span className="rating ppa__rating"><Star size={15} fill="currentColor" /> {rating.toFixed(1)}</span>}
      </div>

      <div className="ppa__stats ppa__stats--4">
        {SCORES.map(s => <div key={s.key}><span>{s.label}</span><strong>{scoreLabel(p[s.key])}</strong></div>)}
      </div>

      {quote && <p className="ppa__review">“{quote}”</p>}
      <span className="ppa__reviews">{p.reviewCount ?? 0} corps-member {p.reviewCount === 1 ? 'review' : 'reviews'}</span>
    </article>
  )
}

function ReviewCard({ review: r, ppa, showPpa, onOpenPpa, onEdit, onDelete }) {
  const author = r.author
  const mine = r.isMine || showPpa
  return (
    <article className="ppa-review">
      {showPpa && ppa && (
        <button className="ppa-review__ppa" onClick={onOpenPpa}>
          <Building2 size={15} /> {ppa.name}{placeLine(ppa) ? ` · ${placeLine(ppa)}` : ''}
        </button>
      )}
      <div className="ppa-review__head">
        <Stars value={r.overallRating} />
        <span className="ppa-review__by">
          {author?.fullName ? author.fullName : <><EyeOff size={13} /> Anonymous corps member</>}
          {r.createdAt && ` · ${timeAgo(r.createdAt)}`}
          {mine && !showPpa && <span className="pill pill--ok">You</span>}
          {mine && r.isAnonymous && <span className="pill pill--muted">Posted anonymously</span>}
        </span>
      </div>
      <div className="ppa-review__scores">
        {SCORES.map(s => r[s.key] && <span key={s.key}>{s.label}: <strong>{scoreLabel(r[s.key])}</strong></span>)}
      </div>
      {r.content && <p className="ppa-review__text">{r.content}</p>}
      {mine && (onEdit || onDelete) && (
        <div className="btn-row">
          {onEdit && <button className="btn btn--ghost btn--sm" onClick={onEdit}><Pencil size={14} /> Edit</button>}
          {onDelete && <button className="btn btn--ghost btn--sm btn--ghost-danger" onClick={onDelete}><Trash2 size={14} /> Delete</button>}
        </div>
      )}
    </article>
  )
}

function PpaDetail({ ppa: initial, canReview, onClose, onWrite, onEdit, onDelete }) {
  const [ppa, setPpa] = useState(initial)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    getPpa(initial.id)
      .then(full => { if (!cancelled && full) setPpa(p => ({ ...p, ...full })) })
      .catch(err => { if (!cancelled) setError(errorMessage(err)) })
    return () => { cancelled = true }
  }, [initial.id])

  const reviews = usePaged((cursor) => listPpaReviews(initial.id, cursor), [initial.id])
  const rating = ratingOf(ppa)
  const rows = distributionRows(ppa.ratingDistribution)
  const total = rows.reduce((n, [, c]) => n + c, 0) || ppa.reviewCount || 0
  const mine = ppa.myReview

  return (
    <Modal title={ppa.name || 'PPA'} onClose={onClose} wide>
      <div className="ppa-detail">
        <div className="ppa-detail__top">
          <div className="ppa-detail__score">
            <strong>{rating != null ? rating.toFixed(1) : '–'}</strong>
            <Stars value={rating} size={16} />
            <span>{ppa.reviewCount ?? total} {(ppa.reviewCount ?? total) === 1 ? 'review' : 'reviews'}</span>
          </div>
          <div className="ppa-detail__bars">
            {rows.map(([star, count]) => (
              <div key={star} className="ppa-bar">
                <span>{star}</span>
                <div className="ppa-bar__track"><div className="ppa-bar__fill" style={{ width: total ? `${(count / total) * 100}%` : 0 }} /></div>
                <span className="ppa-bar__n">{count}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="ppa-detail__place">
          <MapPin size={14} /> {placeLine(ppa) || '—'}
          {ppa.sector && <> · {SECTOR_LABELS[ppa.sector] || label(ppa.sector)}</>}
        </p>
        <div className="ppa__stats ppa__stats--4">
          {SCORES.map(s => <div key={s.key}><span>{s.label}</span><strong>{scoreLabel(ppa[s.key])}</strong></div>)}
        </div>
        {error && <p className="form-error">{error}</p>}

        {canReview && (
          <div className="ppa-detail__cta">
            {mine
              ? <><span><Check size={15} /> You reviewed this PPA.</span><button className="btn btn--ghost btn--sm" onClick={() => onEdit(mine, ppa)}><Pencil size={14} /> Edit your review</button></>
              : <><span>Served here? Help the next corps member.</span><button className="btn btn--primary btn--sm" onClick={() => onWrite(ppa)}><Plus size={14} /> Review this PPA</button></>}
          </div>
        )}

        <h3 className="ppa-detail__h">Reviews</h3>
        <div className="ppa-review-list">
          {reviews.items.map(r => (
            <ReviewCard
              key={r.id}
              review={r}
              ppa={ppa}
              onEdit={r.isMine ? () => onEdit(r, ppa) : null}
              onDelete={r.isMine ? () => onDelete(r, ppa) : null}
            />
          ))}
        </div>
        <ListState
          loading={reviews.loading}
          error={reviews.error}
          empty={!reviews.items.length}
          emptyText="No reviews yet."
          hasMore={reviews.hasMore}
          onMore={reviews.loadMore}
          onRetry={reviews.reload}
        />
      </div>
    </Modal>
  )
}

// ---------- write / edit a review ----------

function Choice({ values, value, onChange }) {
  return (
    <div className="choice" role="radiogroup">
      {values.map(v => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'is-active' : ''} onClick={() => onChange(v)}>
          {label(v)}
        </button>
      ))}
    </div>
  )
}

function StarPicker({ value, onChange }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  const words = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']
  return (
    <div className="star-picker" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map(i => (
        <button key={i} type="button" aria-label={`${i} star${i > 1 ? 's' : ''}`} onMouseEnter={() => setHover(i)} onClick={() => onChange(i)}>
          <Star size={26} fill={i <= shown ? 'currentColor' : 'none'} />
        </button>
      ))}
      <span>{words[shown] || 'Tap to rate'}</span>
    </div>
  )
}

function ReviewForm({ review, ppa: presetPpa, defaultState, onClose, onSaved }) {
  const editing = !!review
  const [ppa, setPpa] = useState(presetPpa || null)   // a chosen existing PPA
  const [isNew, setIsNew] = useState(false)          // adding a PPA that isn't listed
  const [name, setName] = useState('')
  const [ppaState, setPpaState] = useState(defaultState)
  const [lga, setLga] = useState('')
  const [sector, setSector] = useState('')
  const [form, setForm] = useState({
    overallRating: review?.overallRating || 0,
    environment: review?.environment || '',
    learning: review?.learning || '',
    workload: review?.workload || '',
    staffRelationship: review?.staffRelationship || '',
    content: review?.content || '',
    isAnonymous: review?.isAnonymous ?? true,
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key) => (value) => setForm(f => ({ ...f, [key]: value }))

  // PPA name suggestions while typing.
  const term = useDebounced(name.trim())
  const [suggestions, setSuggestions] = useState({ term: '', items: [] })
  useEffect(() => {
    if (ppa || isNew || term.length < 2) return undefined
    let cancelled = false
    suggestPpas(term.slice(0, 80), ppaState || undefined)
      .then(items => { if (!cancelled) setSuggestions({ term, items }) })
      .catch(() => { if (!cancelled) setSuggestions({ term, items: [] }) })
    return () => { cancelled = true }
  }, [term, ppaState, ppa, isNew])
  const shownSuggestions = suggestions.term === term ? suggestions.items : []

  const placeOk = editing || !!ppa || (isNew && name.trim().length >= 2 && ppaState)
  const scoresOk = form.overallRating >= 1 && SCORES.every(s => form[s.key])
  const textOk = form.content.trim().length >= 20
  const ready = placeOk && scoresOk && textOk

  const save = async () => {
    setSaving(true)
    setError('')
    const body = {
      overallRating: form.overallRating,
      environment: form.environment,
      learning: form.learning,
      workload: form.workload,
      staffRelationship: form.staffRelationship,
      content: form.content.trim(),
      isAnonymous: form.isAnonymous,
    }
    try {
      if (editing) {
        await updateReview(review.id, body)
      } else if (ppa) {
        await submitReview({ ...body, ppaId: ppa.id })
      } else {
        await submitReview({
          ...body,
          name: name.trim(),
          state: ppaState,
          ...(lga.trim() ? { lga: lga.trim() } : {}),
          ...(sector ? { sector } : {}),
        })
      }
      onSaved(!editing)
    } catch (err) {
      setError(err?.response?.status === 409 ? 'You have already reviewed this PPA. Edit your existing review instead (My reviews).' : errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <Modal title={editing ? 'Edit your review' : 'Review a PPA'} onClose={saving ? () => {} : onClose} wide>
      {/* Which PPA */}
      {editing || presetPpa ? (
        <div className="ppa-picked">
          <Building2 size={18} />
          <div><strong>{(presetPpa || review?.ppa)?.name}</strong><span>{placeLine(presetPpa || review?.ppa)}</span></div>
        </div>
      ) : ppa ? (
        <div className="ppa-picked">
          <Building2 size={18} />
          <div><strong>{ppa.name}</strong><span>{placeLine(ppa)}</span></div>
          <button className="icon-btn" onClick={() => setPpa(null)} aria-label="Choose another PPA"><X size={16} /></button>
        </div>
      ) : (
        <div className="form-grid">
          <label className="field field--suggest"><span>Which PPA?</span>
            <input
              maxLength={120}
              value={name}
              onChange={(e) => { setName(e.target.value); setIsNew(false) }}
              placeholder="Start typing, e.g. Paystack, First Bank Ikeja"
              autoFocus
            />
            {!isNew && term.length >= 2 && (
              <div className="suggest">
                {shownSuggestions.map(s => (
                  <button key={s.id} type="button" onClick={() => setPpa(s)}>
                    <strong>{s.name}</strong><span>{placeLine(s)}{s.reviewCount ? ` · ${s.reviewCount} reviews` : ''}</span>
                  </button>
                ))}
                <button type="button" className="suggest__new" onClick={() => setIsNew(true)}>
                  <Plus size={14} /> Add “{name.trim()}” as a new PPA
                </button>
              </div>
            )}
          </label>
          <label className="field"><span>State</span>
            <select value={ppaState} onChange={(e) => setPpaState(e.target.value)}>
              <option value="">Choose a state</option>
              {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
            </select>
          </label>
          {isNew && (
            <>
              <label className="field"><span>LGA (optional)</span>
                <input maxLength={80} value={lga} onChange={(e) => setLga(e.target.value)} />
              </label>
              <label className="field"><span>Sector (optional)</span>
                <select value={sector} onChange={(e) => setSector(e.target.value)}>
                  <option value="">Choose a sector</option>
                  {PPA_SECTORS.map(s => <option key={s} value={s}>{SECTOR_LABELS[s]}</option>)}
                </select>
              </label>
            </>
          )}
        </div>
      )}

      <div className="review-form">
        <div className="review-form__row">
          <span className="review-form__label">Overall</span>
          <StarPicker value={form.overallRating} onChange={set('overallRating')} />
        </div>
        {SCORES.map(s => (
          <div key={s.key} className="review-form__row">
            <span className="review-form__label">{s.label}</span>
            <Choice values={s.values} value={form[s.key]} onChange={set(s.key)} />
          </div>
        ))}
        <label className="field field--full"><span>Your experience</span>
          <textarea
            rows={4}
            maxLength={2000}
            value={form.content}
            onChange={(e) => set('content')(e.target.value)}
            placeholder="What was the work like? Did they pay allowances? Would you recommend it to the next batch?"
          />
          <small className="field-count">{form.content.trim().length < 20 ? `${20 - form.content.trim().length} more characters` : `${form.content.length}/2000`}</small>
        </label>
        <label className="check">
          <input type="checkbox" checked={form.isAnonymous} onChange={(e) => set('isAnonymous')(e.target.checked)} />
          <span>Post anonymously <small>Your name is hidden from other users (admins can still see it).</small></span>
        </label>
      </div>

      {error && <p className="form-error">{error}</p>}
      <div className="btn-row btn-row--end">
        <button className="btn btn--ghost" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn--primary" disabled={saving || !ready} onClick={save}>
          {saving ? 'Saving…' : editing ? 'Save changes' : 'Post review'}
        </button>
      </div>
    </Modal>
  )
}
