import { useEffect, useState } from 'react'
import { Search as SearchIcon, X } from 'lucide-react'
import PersonRow from '../../components/ui/PersonRow'
import { useApp } from '../../context/AppContext'
import { api, errorMessage } from '../../lib/api'
import useDebounced from '../../lib/useDebounced'
import { clearSuggestions, loadSuggestions } from '../../lib/suggestions'

// Full list of suggested people to follow, with a people-only search on top.
// This search is local to the page: it calls GET /users/search and shows the
// results here. It does not touch the navbar's global search box or the URL.
export default function People() {
  const { me } = useApp()
  const [people, setPeople] = useState(null)
  const [q, setQ] = useState('')
  const myId = me?.id

  useEffect(() => {
    let cancelled = false
    clearSuggestions() // fresh list each time this page opens
    loadSuggestions(me, { limit: 30 })
      .then(list => { if (!cancelled) setPeople(list) })
      .catch(() => { if (!cancelled) setPeople([]) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId])

  const term = useDebounced(q.trim().replace(/^@+/, '').slice(0, 50), 350)
  const searching = term.length >= 2

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">People to follow</h1>
        <p className="page__sub">Corps members you may know, based on who you and your friends follow</p>
      </header>

      <form className="page-search" onSubmit={(e) => e.preventDefault()} role="search">
        <SearchIcon size={18} />
        <input
          placeholder="Find someone by name or @username"
          maxLength={50}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search people"
        />
        {q && (
          <button type="button" className="icon-btn icon-btn--sm" onClick={() => setQ('')} aria-label="Clear search">
            <X size={16} />
          </button>
        )}
      </form>

      {searching ? (
        <PeopleResults key={term} term={term} onClear={() => setQ('')} />
      ) : (
        <>
          {q.trim().replace(/^@+/, '').length === 1 && <div className="empty">Type at least 2 characters to search.</div>}
          {people === null && <div className="empty">Finding people for you…</div>}
          {people?.length === 0 && (
            <div className="empty">No suggestions yet. Search for people above, or post and join groups to meet corps members.</div>
          )}
          <div className="people-list">
            {people?.map(u => <PersonRow key={u.id} user={u} note={u.suggestionReason} />)}
          </div>
        </>
      )}
    </div>
  )
}

function PeopleResults({ term, onClear }) {
  const [state, setState] = useState({ loading: true, users: [], error: '' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    api.get('/users/search', { params: { q: term } })
      .then(({ data }) => { if (!cancelled) setState({ loading: false, users: data.users || [], error: '' }) })
      .catch(err => { if (!cancelled) setState({ loading: false, users: [], error: errorMessage(err) }) })
    return () => { cancelled = true }
  }, [term, attempt])

  return (
    <>
      <div className="people-search__head">
        <h2 className="section-title">People matching “{term}”</h2>
        <button className="link-btn" onClick={onClear}>Back to suggestions</button>
      </div>
      {state.loading && <div className="empty">Searching…</div>}
      {state.error && (
        <div className="empty">
          {state.error}{' '}
          <button className="link-btn" onClick={() => { setState(s => ({ ...s, loading: true, error: '' })); setAttempt(a => a + 1) }}>Try again</button>
        </div>
      )}
      {!state.loading && !state.error && state.users.length === 0 && (
        <div className="empty">No one found. Try another spelling or their @username.</div>
      )}
      <div className="people-list">
        {state.users.map(u => <PersonRow key={u.id} user={u} />)}
      </div>
    </>
  )
}
