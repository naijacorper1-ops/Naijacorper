import { Link, useNavigate } from 'react-router-dom'
import { Search, Bell, MessageCircle, Bot, Menu } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import Avatar from '../ui/Avatar'

export default function Navbar({ onMenu }) {
  const { me, unread, setAssistantOpen } = useApp()
  const navigate = useNavigate()
  // The navbar box is the global search (people, #hashtags, places, listings).
  // It keeps its own text: page-level search boxes (Search page, People to
  // follow, Community, Marketplace…) never write into it, and it clears itself
  // once a search is sent, because the Search page shows the query in its own box.
  const [q, setQ] = useState('')

  const submit = (e) => {
    e.preventDefault()
    const text = q.trim()
    if (!text) return
    navigate(`/search?q=${encodeURIComponent(text)}`)
    setQ('')
    e.currentTarget.querySelector('input')?.blur()
  }

  return (
    <header className="navbar">
      <div className="navbar__inner">
        <button className="icon-btn navbar__menu" title="Menu" aria-label="Open menu" onClick={onMenu}>
          <Menu size={21} />
        </button>

        <Link to="/" className="brand">
          <span className="brand__mark"><img src="/logo.png" alt="NaijaCorper logo" /></span>
          <span className="brand__name">NaijaCorper</span>
        </Link>

        <form className="navbar__search" onSubmit={submit} role="search">
          <Search size={18} />
          <input
            placeholder="Search people, #hashtags, places, listings"
            maxLength={60}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search"
          />
        </form>

        <div className="navbar__actions">
          <button className="icon-btn navbar__search-btn" title="Search" aria-label="Search" onClick={() => navigate('/search')}>
            <Search size={20} />
          </button>
          <button className="icon-btn navbar__assistant" title="Assistant" onClick={() => setAssistantOpen(true)}>
            <Bot size={20} />
          </button>
          <button className="icon-btn" title="Messages" onClick={() => navigate('/messages')}>
            <MessageCircle size={20} />
            {unread.messages > 0 && <span className="icon-btn__dot" />}
          </button>
          <button className="icon-btn" title="Notifications" onClick={() => navigate('/notifications')}>
            <Bell size={20} />
            {unread.notifications > 0 && <span className="icon-btn__dot" />}
          </button>
          <Avatar user={me} to="/profile" />
        </div>
      </div>
    </header>
  )
}
