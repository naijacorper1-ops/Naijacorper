import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Trash2, MessageCircle } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import PostCard from '../../components/post/PostCard'
import Avatar, { VerifiedBadge } from '../../components/ui/Avatar'
import ListState from '../../components/ui/ListState'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { api, errorMessage } from '../../lib/api'
import { timeAgo } from '../../lib/format'
import usePaged from '../../lib/usePaged'

// A new id gives a fresh page (keyed), so nothing from the last post lingers.
export default function PostDetail() {
  const { id } = useParams()
  return <PostPage key={id} id={id} />
}

function PostPage({ id }) {
  const navigate = useNavigate()
  const { me, showToast } = useApp()

  const [post, setPost] = useState(null)
  const [loadError, setLoadError] = useState('')
  // Where the inline reply box is open: { parentId, mention, key }
  const [replyTarget, setReplyTarget] = useState(null)
  const [deleting, setDeleting] = useState(null) // { comment, parentId }

  useEffect(() => {
    let cancelled = false
    api.get(`/posts/${id}`)
      .then(({ data }) => { if (!cancelled) setPost(data) })
      .catch(err => { if (!cancelled) setLoadError(errorMessage(err)) })
    return () => { cancelled = true }
  }, [id])

  const comments = usePaged(async (cursor) => {
    const { data } = await api.get(`/posts/${id}/comments`, { params: { cursor } })
    return { items: data.comments, nextCursor: data.nextCursor }
  }, [id])

  // Posts a comment (parentId = null) or a reply to a top-level comment.
  // Returns true when saved so the composer can clear itself.
  const addComment = async (content, parentId = null) => {
    try {
      const { data } = await api.post(`/posts/${id}/comments`, { content, ...(parentId ? { parentId } : {}) })
      if (parentId) {
        comments.setItems(prev => prev.map(c => c.id === parentId
          ? { ...c, replies: [...(c.replies || []), data], replyCount: (c.replyCount || 0) + 1 }
          : c))
      } else {
        comments.setItems(prev => [...prev, data])
      }
      setPost(p => p && { ...p, commentCount: p.commentCount + 1 })
      setReplyTarget(null)
      showToast('Reply posted')
      return true
    } catch (err) {
      showToast(errorMessage(err))
      return false
    }
  }

  // Runs from the confirmation modal (errors show there).
  const deleteComment = async ({ comment, parentId }) => {
    await api.delete(`/posts/${id}/comments/${comment.id}`)
    if (parentId) {
      comments.setItems(prev => prev.map(c => c.id === parentId
        ? { ...c, replies: c.replies.filter(r => r.id !== comment.id), replyCount: c.replyCount - 1 }
        : c))
      setPost(p => p && { ...p, commentCount: p.commentCount - 1 })
    } else {
      comments.setItems(prev => prev.filter(c => c.id !== comment.id))
      setPost(p => p && { ...p, commentCount: p.commentCount - 1 - (comment.replyCount || 0) })
    }
    showToast('Comment deleted')
  }

  const loadAllReplies = async (comment) => {
    try {
      let cursor
      let all = []
      do {
        const { data } = await api.get(`/posts/${id}/comments/${comment.id}/replies`, { params: { cursor, pageSize: 50 } })
        all = [...all, ...data.comments]
        cursor = data.nextCursor
      } while (cursor)
      comments.setItems(prev => prev.map(c => c.id === comment.id ? { ...c, replies: all } : c))
    } catch (err) {
      showToast(errorMessage(err))
    }
  }

  return (
    <div className="page">
      <div className="detail-top">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Back"><ArrowLeft size={20} /></button>
        <h1 className="detail-title">Post</h1>
      </div>

      {loadError && <div className="empty">{loadError}</div>}
      {!post && !loadError && <div className="empty">Loading…</div>}

      {post && (
        <>
          <section className="thread">
            <PostCard post={post} onRemove={() => navigate(-1)} />
            <ReplyComposer
              me={me}
              placeholder="Post your reply"
              context={<>Replying to <b>@{post.author?.username}</b></>}
              onSubmit={(content) => addComment(content)}
            />
          </section>

          <section className="thread thread--replies" aria-label="Replies">
            {(comments.items.length > 0 || post.commentCount > 0) && (
              <h2 className="thread__heading">
                Replies <span>{post.commentCount}</span>
              </h2>
            )}
            {comments.items.map(c => {
              const open = replyTarget?.parentId === c.id
              return (
                <CommentThread
                  key={c.id}
                  comment={c}
                  me={me}
                  composer={open && (
                    <ReplyComposer
                      key={replyTarget.key}
                      me={me}
                      compact
                      autoFocus
                      initialText={replyTarget.mention ? `@${replyTarget.mention} ` : ''}
                      placeholder={`Reply to ${c.author.fullName?.split(' ')[0] || '@' + c.author.username}…`}
                      onCancel={() => setReplyTarget(null)}
                      onSubmit={(content) => addComment(content, c.id)}
                    />
                  )}
                  onReply={(target) => setReplyTarget({
                    parentId: c.id,
                    // Replying to a reply: start with an @mention so the thread stays readable.
                    mention: target.id !== c.id && target.author.id !== me.id ? target.author.username : null,
                    key: `${target.id}-${Date.now()}`,
                  })}
                  onDelete={(comment) => setDeleting({ comment, parentId: comment.id === c.id ? null : c.id })}
                  onMore={() => loadAllReplies(c)}
                />
              )
            })}
            <ListState
              loading={comments.loading}
              error={comments.error}
              empty={!comments.items.length}
              emptyText="No replies yet. Start the conversation."
              hasMore={comments.hasMore}
              onMore={comments.loadMore}
              onRetry={comments.reload}
            />
          </section>

          {deleting && (
            <ConfirmDialog
              title={deleting.parentId ? 'Delete reply?' : 'Delete comment?'}
              danger
              confirmLabel="Delete"
              message={deleting.parentId || !deleting.comment.replyCount
                ? 'It will be removed from this conversation. This cannot be undone.'
                : `The replies under it (${deleting.comment.replyCount}) are deleted too. This cannot be undone.`}
              onConfirm={() => deleteComment(deleting)}
              onClose={() => setDeleting(null)}
            />
          )}
        </>
      )}
    </div>
  )
}

// A top-level comment with its replies hanging off a connecting line.
function CommentThread({ comment: c, me, composer, onReply, onDelete, onMore }) {
  const replies = c.replies || []
  const hidden = (c.replyCount || 0) - replies.length
  const branches = [
    ...replies.map(r => ({ key: r.id, node: (
      <Comment comment={r} reply mine={r.author.id === me.id} onReply={() => onReply(r)} onDelete={() => onDelete(r)} />
    ) })),
    ...(hidden > 0 ? [{ key: 'more', node: (
      <button className="link-btn cbranch__more" onClick={onMore}>
        Show {hidden} more {hidden === 1 ? 'reply' : 'replies'}
      </button>
    ) }] : []),
    ...(composer ? [{ key: 'composer', node: composer }] : []),
  ]

  return (
    <div className="cthread">
      <Comment
        comment={c}
        mine={c.author.id === me.id}
        hasThread={branches.length > 0}
        onReply={() => onReply(c)}
        onDelete={() => onDelete(c)}
      />
      {branches.length > 0 && (
        <div className="cthread__branches">
          {branches.map((b, i) => (
            <div key={b.key} className={`cbranch ${i === branches.length - 1 ? 'cbranch--last' : ''}`}>{b.node}</div>
          ))}
        </div>
      )}
    </div>
  )
}

// Text box used for replying to the post and, inline, to a comment.
function ReplyComposer({ me, placeholder, context, initialText = '', autoFocus = false, compact = false, onSubmit, onCancel }) {
  const [text, setText] = useState(initialText)
  const [busy, setBusy] = useState(false)
  const [focused, setFocused] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!autoFocus || !ref.current) return
    const el = ref.current
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [autoFocus])

  // Grow with the text, X-style.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`
  }, [text])

  const send = async () => {
    const content = text.trim()
    if (!content || busy) return
    setBusy(true)
    const ok = await onSubmit(content)
    setBusy(false)
    if (ok) setText('')
  }

  const active = focused || !!text || compact
  const left = 1000 - text.length

  return (
    <div className={`reply-composer ${compact ? 'reply-composer--inline' : ''} ${active ? 'reply-composer--active' : ''}`}>
      <Avatar user={me} className={compact ? 'avatar--sm' : ''} />
      <div className="reply-composer__main">
        {context && active && <div className="reply-composer__to">{context}</div>}
        <textarea
          ref={ref}
          rows={1}
          placeholder={placeholder}
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
            if (e.key === 'Escape' && onCancel) onCancel()
          }}
        />
        {active && (
          <div className="reply-composer__bar">
            {left <= 100 && <span className={`reply-composer__count ${left <= 20 ? 'is-low' : ''}`}>{left}</span>}
            {onCancel && <button className="btn btn--ghost btn--sm" onClick={onCancel} disabled={busy}>Cancel</button>}
            <button className="btn btn--primary btn--sm" disabled={!text.trim() || busy} onClick={send}>
              {busy ? 'Posting…' : 'Reply'}
            </button>
          </div>
        )}
      </div>
      {!active && (
        <button className="btn btn--primary btn--sm reply-composer__quick" disabled>Reply</button>
      )}
    </div>
  )
}

function Comment({ comment, mine, reply = false, hasThread = false, onReply, onDelete }) {
  const u = comment.author
  return (
    <article className={`cmt ${reply ? 'cmt--reply' : ''}`}>
      <div className="cmt__rail">
        <Avatar user={u} to={`/profile/${u.username}`} className={reply ? 'avatar--sm' : ''} />
        {hasThread && <span className="cmt__line" aria-hidden="true" />}
      </div>
      <div className="cmt__body">
        <div className="cmt__head">
          <Link to={`/profile/${u.username}`} className="cmt__name">{u.fullName} <VerifiedBadge user={u} /></Link>
          <span className="cmt__meta">@{u.username} · {timeAgo(comment.createdAt)}</span>
        </div>
        <p className="cmt__text">{comment.content}</p>
        <div className="cmt__actions">
          <button className="act" onClick={onReply}><MessageCircle size={15} /> Reply</button>
          {mine && <button className="act act--danger" onClick={onDelete}><Trash2 size={15} /> Delete</button>}
        </div>
      </div>
    </article>
  )
}
