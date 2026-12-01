import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bus, UtensilsCrossed, BedDouble, Info, Landmark, Tent, Wallet, Gauge,
  ListChecks, ShieldAlert, Compass, Users, ShoppingBag, Lightbulb, MapPin,
} from 'lucide-react'
import ScrollRow from '../../components/ui/ScrollRow'
import { useApp } from '../../context/AppContext'
import { NIGERIAN_STATES } from '../../lib/format'
import { GENERAL_CHECKLIST, SAFETY, STATE_GUIDES } from '../../data/stateGuides'

export default function StateGuides() {
  const { me } = useApp()
  const initial = STATE_GUIDES.some(g => g.state === me?.state) ? me.state : STATE_GUIDES[0].state
  const [active, setActive] = useState(initial)
  const guide = STATE_GUIDES.find(g => g.state === active)

  return (
    <div className="page">
      <header className="page__head page__head--row">
        <div>
          <h1 className="page__title">State guides</h1>
          <p className="page__sub">What to know before and during service in each state</p>
        </div>
        <select className="inline-select guide-select" value={active} onChange={(e) => setActive(e.target.value)} aria-label="Choose a state">
          {NIGERIAN_STATES.map(s => <option key={s}>{s}</option>)}
        </select>
      </header>

      <ScrollRow>
        {STATE_GUIDES.map(g => (
          <button key={g.state} className={`chip ${active === g.state ? 'chip--active' : ''}`} onClick={() => setActive(g.state)}>
            {g.state}
          </button>
        ))}
      </ScrollRow>

      {guide ? <Guide guide={guide} /> : <NoGuide state={active} />}

      <div className="guide-grid guide-grid--general">
        <div className="guide-card">
          <span className="guide-card__icon"><ListChecks size={18} /></span>
          <h3>Before you travel (all states)</h3>
          <ul className="guide-list">{GENERAL_CHECKLIST.map(t => <li key={t}>{t}</li>)}</ul>
        </div>
        <div className="guide-card">
          <span className="guide-card__icon"><ShieldAlert size={18} /></span>
          <h3>Staying safe</h3>
          <ul className="guide-list">{SAFETY.map(t => <li key={t}>{t}</li>)}</ul>
        </div>
      </div>

      <CommunityLinks state={active} />

      <p className="guide-footnote">
        Guides are community advice, not official NYSC information. Always confirm important details with your state secretariat.
      </p>
    </div>
  )
}

function Guide({ guide }) {
  const facts = [
    { icon: Landmark, label: 'Capital', value: guide.capital },
    { icon: Tent, label: 'Orientation camp', value: guide.camp },
    { icon: Wallet, label: 'Cost of living', value: guide.cost },
    { icon: Gauge, label: 'Pace of life', value: guide.pace },
  ]
  const cards = [
    { icon: Bus, title: 'Getting around', text: guide.sections.getAround },
    { icon: BedDouble, title: 'Where to stay', text: guide.sections.stay },
    { icon: UtensilsCrossed, title: 'Where to eat', text: guide.sections.eat },
    { icon: Info, title: 'Good to know', text: guide.sections.know },
  ]
  return (
    <>
      <div className="guide-hero">
        <h2><MapPin size={20} /> {guide.state}</h2>
        <p>{guide.tagline}</p>
        <div className="guide-facts">
          {facts.map(({ icon: Icon, label, value }) => (
            <div key={label} className="guide-fact">
              <Icon size={16} />
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="guide-grid">
        {cards.map(({ icon: Icon, title, text }) => (
          <div key={title} className="guide-card">
            <span className="guide-card__icon"><Icon size={18} /></span>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>

      {guide.tips?.length > 0 && (
        <div className="guide-card guide-card--tips">
          <span className="guide-card__icon"><Lightbulb size={18} /></span>
          <h3>Corper tips for {guide.state}</h3>
          <ul className="guide-list">{guide.tips.map(t => <li key={t}>{t}</li>)}</ul>
        </div>
      )}
    </>
  )
}

function NoGuide({ state }) {
  return (
    <div className="guide-hero guide-hero--empty">
      <h2><MapPin size={20} /> {state}</h2>
      <p>
        We haven’t written a full guide for {state} yet. Until then, see what corps members in {state} are
        sharing below, and check the general checklist.
      </p>
    </div>
  )
}

// Live, backend-powered places to go next for the chosen state.
function CommunityLinks({ state }) {
  const enc = encodeURIComponent(state)
  const links = [
    { to: `/explore?state=${enc}&category=ACCOMMODATION`, icon: BedDouble, title: 'Accommodation tips', sub: `Where corps members stay in ${state}` },
    { to: `/explore?state=${enc}&category=FOOD`, icon: UtensilsCrossed, title: 'Food spots', sub: 'Cheap, tested places to eat' },
    { to: `/explore?state=${enc}`, icon: Compass, title: 'All tips', sub: `Everything shared about ${state}` },
    { to: `/community?state=${enc}`, icon: Users, title: 'Groups', sub: `Join ${state} corps-member groups` },
    { to: `/marketplace?state=${enc}`, icon: ShoppingBag, title: 'Marketplace', sub: `Buy and sell in ${state}` },
  ]
  return (
    <>
      <h2 className="section-title">From corps members in {state}</h2>
      <div className="guide-links">
        {links.map(({ to, icon: Icon, title, sub }) => (
          <Link key={title} to={to} className="guide-link">
            <span className="guide-card__icon"><Icon size={18} /></span>
            <span>
              <strong>{title}</strong>
              <small>{sub}</small>
            </span>
          </Link>
        ))}
      </div>
    </>
  )
}
