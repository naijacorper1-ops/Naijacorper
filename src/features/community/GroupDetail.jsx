import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Users, PenSquare, Trash2, Flag, Pencil, Camera, UserRound } from 'lucide-react'
import PostList from '../../components/post/PostList'
import Modal from '../../components/ui/Modal'
import PersonRow from '../../components/ui/PersonRow'
import ListState from '../../components/ui/ListState'
import ReportModal from '../../components/ui/ReportModal'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { useApp } from '../../context/AppContext'
import { api, errorMessage, uploadFile } from '../../lib/api'
import { NIGERIAN_STATES } from '../../lib/format'
import { AVATAR_TYPES, shrinkImage } from '../../lib/image'
import usePaged from '../../lib/usePaged'

export default function GroupDetail() {
  const { group: slug } = useParams()
  return <GroupPage key={slug} slug={slug} />
}

function GroupPage({ slug }) {
  const navigate = useNavigate()
  const { openComposer, showToast } = useApp()
  const [group, setGroup] = useState(null)
  const [error, setError] = useState('')
  const [showMembers, setShowMembers] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [editing, setEditing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const photoInput = useRef(null)

  useEffect(() => {
    let cancelled = false
    api.get(`/groups/${slug}`)
      .then(({ data }) => { if (!cancelled) setGroup(data) })
      .catch(err => { if (!cancelled) setError(errorMessage(err)) })
    return () => { cancelled = true }
  }, [slug])

  // Re-reads the group after a change, keeping the fields the edit answer may leave out.
  const reloadGroup = () => api.get(`/groups/${slug}`)
    .then(({ data }) => setGroup(data))
    .catch(() => {})

  const posts = usePaged(async (cursor) => {
    const { data } = await api.get(`/groups/${slug}/posts`, { params: { cursor } })
    return { items: data.posts, nextCursor: data.nextCursor }
  }, [slug])

  const groupId = group?.id
  const acceptNew = useCallback((post) => !!groupId && post.group?.id === groupId, [groupId])

  const toggleJoin = async () => {
    const joining = !group.isMember
    try {
      if (joining) await api.post(`/groups/${group.id}/join`)
      else await api.delete(`/groups/${group.id}/leave`)
      setGroup(g => ({ ...g, isMember: joining, myRole: joining ? 'MEMBER' : null, memberCount: g.memberCount + (joining ? 1 : -1) }))
      showToast(joining ? 'Joined group' : 'Left group')
    } catch (err) {
      showToast(errorMessage(err))
    }
  }

  // Runs from the confirmation modal; an error keeps the modal open and shows there.
  const deleteGroup = async () => {
    await api.delete(`/groups/${group.id}`)
    showToast('Group deleted')
    navigate('/community', { replace: true })
  }

  // PATCH /groups/{group}/avatar (owner only), multipart field "file".
  const changePhoto = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!AVATAR_TYPES.includes(file.type)) { showToast('Please choose a JPG, PNG or WebP picture.'); return }
    setPhotoBusy(true)
    try {
      const small = await shrinkImage(file)
      if (small.size > 5 * 1024 * 1024) throw new Error('too-big')
      const data = await uploadFile(`/groups/${group.id}/avatar`, small, {}, 'patch')
      const avatarUrl = data?.avatarUrl ?? data?.group?.avatarUrl
      if (avatarUrl) setGroup(g => ({ ...g, avatarUrl }))
      else await reloadGroup()
      showToast('Group picture updated')
    } catch (err) {
      showToast(err?.message === 'too-big' ? 'The picture must be 5 MB or smaller.' : errorMessage(err))
    } finally {
      setPhotoBusy(false)
    }
  }

  if (error || !group) {
    return (
      <div className="page">
        <div className="detail-top">
          <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Back"><ArrowLeft size={20} /></button>
        </div>
        <div className="empty">{error || 'Loading…'}</div>
      </div>
    )
  }

  const isOwner = group.myRole === 'OWNER'

  return (
    <div className="page">
      <div className="detail-top">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Back"><ArrowLeft size={20} /></button>
        <h1 className="detail-title">{group.name}</h1>
      </div>

      <div className="card group-hero">
        <div className="group-hero__head">
          <span className={`avatar-edit ${photoBusy ? 'avatar-edit--busy' : ''}`}>
            <span className="group__icon group-hero__icon">
              {group.avatarUrl ? <img src={group.avatarUrl} alt="" /> : <Users size={26} />}
            </span>
            {isOwner && (
              <>
                <button className="avatar-edit__btn" disabled={photoBusy} onClick={() => photoInput.current?.click()}
                  title="Change group picture" aria-label="Change group picture">
                  <Camera size={14} />
                </button>
                <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={changePhoto} />
              </>
            )}
            {photoBusy && <span className="avatar-edit__spinner">…</span>}
          </span>
          <div>
            <span className="group-hero__name">{group.name}</span>
            <span className="group-hero__meta">
              {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}{group.state ? ` · ${group.state}` : ' · Nationwide'}
              {isOwner ? ' · You own this group' : group.isMember ? ' · Joined' : ''}
            </span>
          </div>
        </div>
        {group.description && <p className="group__desc">{group.description}</p>}
        <div className="btn-row">
          {group.isMember && (
            <button className="btn btn--primary btn--sm" onClick={() => openComposer({ groupId: group.id })}>
              <PenSquare size={15} /> Post in group
            </button>
          )}
          <button className="btn btn--ghost btn--sm" onClick={() => setShowMembers(true)}>
            <UserRound size={15} /> Members ({group.memberCount})
          </button>
          {isOwner && (
            <button className="btn btn--ghost btn--sm" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit group
            </button>
          )}
          {isOwner
            ? <button className="btn btn--ghost btn--sm" onClick={() => setConfirmingDelete(true)}><Trash2 size={15} /> Delete group</button>
            : <button className="btn btn--ghost btn--sm" onClick={toggleJoin}>{group.isMember ? 'Leave group' : 'Join group'}</button>}
          {!isOwner && <button className="btn btn--ghost btn--sm" onClick={() => setReporting(true)} aria-label="Report group"><Flag size={15} /></button>}
        </div>
      </div>

      <PostList paged={posts} acceptNew={acceptNew} emptyText={group.isMember ? 'No posts yet. Start the conversation!' : 'No posts yet. Join to start the conversation.'} />

      {showMembers && <Members slug={slug} onClose={() => setShowMembers(false)} />}
      {editing && (
        <EditGroup
          group={group}
          onClose={() => setEditing(false)}
          onSaved={(data) => {
            setEditing(false)
            // Keep what the edit answer leaves out (isMember, myRole, counts…).
            setGroup(g => ({ ...g, ...(data && typeof data === 'object' ? data : {}), isMember: g.isMember, myRole: g.myRole }))
            showToast('Group updated')
          }}
          photo={{ busy: photoBusy, pick: () => photoInput.current?.click() }}
        />
      )}
      {confirmingDelete && (
        <ConfirmDialog
          title="Delete this group?"
          danger
          confirmLabel="Delete group"
          message={(
            <>
              <p>You're about to delete <strong>{group.name}</strong>.</p>
              <ul>
                <li>All posts in the group are deleted with it.</li>
                <li>Members lose access straight away.</li>
                <li>This cannot be undone.</li>
              </ul>
            </>
          )}
          onConfirm={deleteGroup}
          onClose={() => setConfirmingDelete(false)}
        />
      )}
      {reporting && <ReportModal title="Report group" targetType="GROUP" targetId={group.id} onClose={() => setReporting(false)} />}
    </div>
  )
}

function Members({ slug, onClose }) {
  const members = usePaged(async (cursor) => {
    const { data } = await api.get(`/groups/${slug}/members`, { params: { cursor } })
    // Each entry is the member's public profile plus their group `role`
    // (OWNER/MEMBER) — not the account type. Some answers nest the profile
    // under `user`, so both shapes are handled.
    const items = (data.members || data.items || []).map((m) => {
      const { role, user, ...rest } = m
      const profile = user ? { ...user, joinedAt: rest.joinedAt } : rest
      return { ...profile, groupRole: role }
    })
    return { items, nextCursor: data.nextCursor }
  }, [slug])

  return (
    <Modal title="Members" onClose={onClose}>
      {members.items.map(u => (
        <PersonRow key={u.id} user={u} card={false} showFollow={false}
          note={u.groupRole === 'OWNER' ? 'Group owner' : u.groupRole === 'ADMIN' ? 'Group admin' : undefined} />
      ))}
      <ListState
        loading={members.loading}
        error={members.error}
        empty={!members.items.length}
        emptyText="No members yet."
        hasMore={members.hasMore}
        onMore={members.loadMore}
      />
    </Modal>
  )
}

// PATCH /groups/{group} (owner only). The backend lets the owner change the
// description and state; the name (and the slug made from it) is fixed.
function EditGroup({ group, onClose, onSaved, photo }) {
  const [form, setForm] = useState({ description: group.description || '', state: group.state || '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      const { data } = await api.patch(`/groups/${group.id}`, {
        description: form.description.trim(),
        state: form.state || undefined,
      })
      onSaved(data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Edit group" onClose={onClose}>
      <div className="edit-photo">
        <span className="group__icon group-hero__icon">
          {group.avatarUrl ? <img src={group.avatarUrl} alt="" /> : <Users size={26} />}
        </span>
        <button className="btn btn--ghost btn--sm" disabled={photo.busy} onClick={photo.pick}>
          <Camera size={15} /> {photo.busy ? 'Uploading…' : group.avatarUrl ? 'Change picture' : 'Upload picture'}
        </button>
      </div>
      <div className="form-grid form-grid--single">
        <label className="field"><span>Name</span>
          <input value={group.name} disabled />
        </label>
        <label className="field"><span>Description</span>
          <textarea rows={4} maxLength={500} value={form.description} onChange={set('description')} placeholder="What is this group about?" />
        </label>
        <label className="field"><span>State</span>
          <select value={form.state} onChange={set('state')}>
            <option value="">Whole country</option>
            {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <p className="muted-text">The group name can’t be changed after the group is created.</p>
      {error && <p className="form-error">{error}</p>}
      <div className="btn-row btn-row--end">
        <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn--primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save changes'}</button>
      </div>
    </Modal>
  )
}
