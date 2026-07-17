import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { acceptInvite, getUser, handleAuthCallback, login, logout, onAuthChange } from '@netlify/identity'
import { Link } from 'react-router-dom'
import type { Ticket, TicketStatus } from '../../shared/types'
import Brand from '../components/Brand'
import { getTickets, resolveTicket, updateTicket } from '../lib/api'

type IdentityUser = Awaited<ReturnType<typeof getUser>>
type Filter = 'all' | TicketStatus

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-SG', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Singapore',
  }).format(new Date(value))
}

function AuthScreen({ inviteToken, onAuthenticated }: { inviteToken: string; onAuthenticated: (user: NonNullable<IdentityUser>) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const user = inviteToken ? await acceptInvite(inviteToken, password) : await login(email, password)
      onAuthenticated(user)
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-auth-shell">
      <section className="auth-brand-panel">
        <Link to="/"><Brand /></Link>
        <div>
          <p className="eyebrow light">Operations console</p>
          <h1>Every unresolved question deserves a clear owner.</h1>
          <p>Review escalations, close the loop with customers and turn resolved cases into better answers.</p>
        </div>
        <div className="auth-feature-list">
          <span>01</span><p>Protected, invite-only access</p>
          <span>02</span><p>Ticket resolution workflow</p>
          <span>03</span><p>One-click KB feedback loop</p>
        </div>
      </section>
      <section className="auth-form-panel">
        <div className="auth-form-card">
          <p className="eyebrow">Administrator access</p>
          <h2>{inviteToken ? 'Accept your invitation' : 'Welcome back'}</h2>
          <p>{inviteToken ? 'Create a password to activate your administrator account.' : 'Sign in with your invited Netlify Identity account.'}</p>
          <form onSubmit={submit}>
            {!inviteToken && <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
            <label>Password<input type="password" autoComplete={inviteToken ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button full-width" disabled={busy}>{busy ? 'Please wait…' : inviteToken ? 'Activate account' : 'Sign in'}</button>
          </form>
          <Link className="back-link" to="/">← Return to customer support</Link>
        </div>
      </section>
    </div>
  )
}

function EmptyTickets() {
  return (
    <div className="empty-tickets">
      <span>✓</span>
      <h3>No tickets in this view</h3>
      <p>New customer escalations will appear here.</p>
    </div>
  )
}

export default function AdminPage() {
  const [user, setUser] = useState<IdentityUser>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [inviteToken, setInviteToken] = useState('')
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resolution, setResolution] = useState('')
  const [promoteToKb, setPromoteToKb] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadTickets = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const loaded = await getTickets()
      setTickets(loaded)
      setSelectedId((current) => current || loaded[0]?.id || '')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Tickets could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const callback = await handleAuthCallback()
        if (callback?.type === 'invite' && callback.token) setInviteToken(callback.token)
        if (callback && 'user' in callback && callback.user && active) setUser(callback.user)
        const current = await getUser()
        if (active && current) setUser(current)
      } catch (authError) {
        if (active) setError(authError instanceof Error ? authError.message : 'Identity could not be initialised.')
      } finally {
        if (active) setAuthLoading(false)
      }
    })()
    const unsubscribe = onAuthChange((_event, currentUser) => setUser(currentUser))
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!user) return undefined
    const timeout = window.setTimeout(() => void loadTickets(), 0)
    return () => window.clearTimeout(timeout)
  }, [loadTickets, user])

  const counts = useMemo(() => ({
    all: tickets.length,
    open: tickets.filter((ticket) => ticket.status === 'open').length,
    in_progress: tickets.filter((ticket) => ticket.status === 'in_progress').length,
    resolved: tickets.filter((ticket) => ticket.status === 'resolved').length,
  }), [tickets])
  const visibleTickets = filter === 'all' ? tickets : tickets.filter((ticket) => ticket.status === filter)
  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? visibleTickets[0]

  async function changeStatus(status: TicketStatus) {
    if (!selected) return
    setSaving(true)
    setError('')
    try {
      const updated = await updateTicket(selected.id, { status })
      setTickets((current) => current.map((ticket) => ticket.id === updated.id ? updated : ticket))
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Status could not be updated.')
    } finally {
      setSaving(false)
    }
  }

  async function handleResolve(event: FormEvent) {
    event.preventDefault()
    if (!selected) return
    setSaving(true)
    setError('')
    try {
      const updated = await resolveTicket(selected.id, resolution, promoteToKb)
      setTickets((current) => current.map((ticket) => ticket.id === updated.id ? updated : ticket))
      setResolution('')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Resolution could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  if (authLoading) return <div className="page-loader"><Brand /><span className="spinner" /></div>
  if (!user) return <AuthScreen inviteToken={inviteToken} onAuthenticated={setUser} />

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Brand />
        <nav>
          <button className="active"><span>▦</span>Ticket inbox</button>
          <Link to="/"><span>↗</span>Customer chat</Link>
        </nav>
        <div className="admin-user">
          <span>{(user.email || 'A').slice(0, 1).toUpperCase()}</span>
          <div><strong>{user.name || 'Administrator'}</strong><small>{user.email}</small></div>
          <button aria-label="Sign out" onClick={() => void logout()}>↪</button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div><p className="eyebrow">Operations</p><h1>Support tickets</h1></div>
          <button className="outline-button" onClick={() => void loadTickets()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh inbox'}</button>
        </header>

        <section className="metric-grid">
          {([
            ['Open', counts.open, 'Needs a first response', 'coral'],
            ['In progress', counts.in_progress, 'Currently being reviewed', 'amber'],
            ['Resolved', counts.resolved, 'Closed with an outcome', 'green'],
          ] as const).map(([label, value, note, tone]) => (
            <article key={label} className={`metric-card ${tone}`}><div><span>{label}</span><strong>{value}</strong></div><p>{note}</p></article>
          ))}
        </section>

        {error && <p className="admin-error" role="alert">{error}</p>}

        <section className="ticket-workspace">
          <div className="ticket-list-panel">
            <div className="ticket-filters">
              {(['all', 'open', 'in_progress', 'resolved'] as Filter[]).map((value) => (
                <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>
                  {value === 'all' ? 'All' : value === 'in_progress' ? 'In progress' : value[0].toUpperCase() + value.slice(1)}
                  <span>{counts[value]}</span>
                </button>
              ))}
            </div>
            <div className="ticket-list">
              {!visibleTickets.length && !loading ? <EmptyTickets /> : visibleTickets.map((ticket) => (
                <button key={ticket.id} className={`ticket-list-item ${selected?.id === ticket.id ? 'active' : ''}`} onClick={() => {
                  setSelectedId(ticket.id)
                  setResolution('')
                }}>
                  <div className="ticket-item-top"><span className={`priority-dot ${ticket.priority}`} /><strong>{ticket.subject}</strong><time>{formatDate(ticket.createdAt).split(',')[0]}</time></div>
                  <p>{ticket.name} · {ticket.category}</p>
                  <div><span className={`status-pill ${ticket.status}`}>{ticket.status.replace('_', ' ')}</span><small>#{ticket.id.slice(0, 8)}</small></div>
                </button>
              ))}
            </div>
          </div>

          <div className="ticket-detail-panel">
            {!selected ? <EmptyTickets /> : (
              <>
                <div className="ticket-detail-header">
                  <div><span className={`status-pill ${selected.status}`}>{selected.status.replace('_', ' ')}</span><span className={`priority-label ${selected.priority}`}>{selected.priority} priority</span></div>
                  <h2>{selected.subject}</h2>
                  <p>Ticket #{selected.id.slice(0, 8)} · Opened {formatDate(selected.createdAt)}</p>
                </div>
                <div className="customer-summary">
                  <div className="customer-avatar">{selected.name.slice(0, 1).toUpperCase()}</div>
                  <div><strong>{selected.name}</strong><a href={`mailto:${selected.email}`}>{selected.email}</a></div>
                  <span>{selected.category}</span>
                </div>
                <div className="ticket-detail-scroll">
                  <section className="transcript-card">
                    <div className="section-title"><h3>Conversation transcript</h3><span>{selected.transcript.length} messages</span></div>
                    <div className="admin-transcript">
                      {selected.transcript.map((message, index) => (
                        <div key={`${selected.id}-${index}`} className={message.role}>
                          <small>{message.role === 'assistant' ? 'Support AI' : selected.name}</small>
                          <p>{message.content}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {selected.status !== 'resolved' ? (
                    <form className="resolution-card" onSubmit={handleResolve}>
                      <div className="section-title"><h3>Resolve this ticket</h3><span>Required</span></div>
                      <label>Resolution summary<textarea required minLength={12} maxLength={2000} rows={5} placeholder="Explain the confirmed answer and next steps…" value={resolution} onChange={(event) => setResolution(event.target.value)} /></label>
                      <label className="kb-toggle">
                        <input type="checkbox" checked={promoteToKb} onChange={(event) => setPromoteToKb(event.target.checked)} />
                        <span><strong>Add this resolution to the knowledge base</strong><small>Future similar questions can be answered automatically.</small></span>
                      </label>
                      <div className="resolution-actions">
                        {selected.status === 'open' && <button type="button" className="outline-button" disabled={saving} onClick={() => void changeStatus('in_progress')}>Mark in progress</button>}
                        <button className="primary-button" disabled={saving}>{saving ? 'Saving…' : 'Resolve ticket'}</button>
                      </div>
                    </form>
                  ) : (
                    <section className="resolved-card">
                      <div className="success-icon small">✓</div>
                      <div><p className="eyebrow">Resolved {selected.resolvedAt ? formatDate(selected.resolvedAt) : ''}</p><h3>{selected.resolutionSummary}</h3><span>{selected.promotedToKb ? 'Added to knowledge base' : 'Not added to knowledge base'}</span></div>
                    </section>
                  )}
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
