import { useState } from 'react'
import { AlertTriangle, HelpCircle } from 'lucide-react'
import Modal from './Modal'
import { errorMessage } from '../../lib/api'

// App-styled replacement for window.confirm().
//   <ConfirmDialog
//     title="Delete group?"
//     message="…what will happen…"
//     confirmLabel="Delete group"
//     danger
//     onConfirm={async () => { await api.delete(…) }}   // may throw: the error is shown and the dialog stays open
//     onClose={() => setConfirming(false)}
//   />
// Optional `children` go under the message (e.g. a reason field or a list of consequences).
export default function ConfirmDialog({
  title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel',
  danger = false, onConfirm, onClose, children, disabled = false,
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const confirm = async () => {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  const Icon = danger ? AlertTriangle : HelpCircle

  return (
    <Modal title={title} onClose={busy ? () => {} : onClose}>
      <div className={`confirm ${danger ? 'confirm--danger' : ''}`}>
        <span className="confirm__icon" aria-hidden="true"><Icon size={22} /></span>
        <div className="confirm__text">
          {typeof message === 'string' ? <p>{message}</p> : message}
        </div>
      </div>
      {children}
      {error && <p className="form-error">{error}</p>}
      <div className="btn-row btn-row--end confirm__actions">
        <button className="btn btn--ghost" onClick={onClose} disabled={busy}>{cancelLabel}</button>
        <button
          className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
          onClick={confirm}
          disabled={busy || disabled}
          autoFocus
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
