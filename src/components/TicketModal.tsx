import { useState, type FormEvent } from 'react'
import type { ChatMessage, TicketDraft, TicketPriority } from '../../shared/types'
import { createTicket } from '../lib/api'

interface TicketModalProps {
  transcript: ChatMessage[]
  onClose: () => void
}

const initialForm = {
  name: '',
  email: '',
  subject: '',
  category: 'claims',
  priority: 'normal' as TicketPriority,
  consent: false,
}

export default function TicketModal({ transcript, onClose }: TicketModalProps) {
  const [form, setForm] = useState(initialForm)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [ticketId, setTicketId] = useState('')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const payload: TicketDraft = {
        ...form,
        transcript: transcript.map(({ role, content, createdAt }) => ({ role, content, createdAt })),
      }
      const ticket = await createTicket(payload)
      setTicketId(ticket.id)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'The ticket could not be created.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="ticket-modal" role="dialog" aria-modal="true" aria-labelledby="ticket-title" onMouseDown={(event) => event.stopPropagation()}>
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close ticket form">×</button>
        {ticketId ? (
          <div className="ticket-success">
            <div className="success-icon">✓</div>
            <p className="eyebrow">Ticket created</p>
            <h2 id="ticket-title">A support specialist will follow up.</h2>
            <p>Keep this reference for your records.</p>
            <code>{ticketId}</code>
            <button className="primary-button" onClick={onClose}>Return to chat</button>
          </div>
        ) : (
          <>
            <p className="eyebrow">Human support</p>
            <h2 id="ticket-title">Tell us how we can help</h2>
            <p className="modal-intro">Your recent conversation will help our team pick up where the assistant left off.</p>
            <form className="ticket-form" onSubmit={handleSubmit}>
              <div className="form-grid two-column">
                <label>
                  Full name
                  <input required minLength={2} maxLength={80} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </label>
                <label>
                  Email address
                  <input required type="email" maxLength={160} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
                </label>
              </div>
              <label>
                Subject
                <input required minLength={4} maxLength={140} placeholder="Briefly describe your question" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
              </label>
              <div className="form-grid two-column">
                <label>
                  Category
                  <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                    <option value="claims">Claims</option>
                    <option value="coverage">Coverage</option>
                    <option value="payments">Payments</option>
                    <option value="hospitalisation">Hospitalisation</option>
                    <option value="policy">Policy</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label>
                  Priority
                  <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as TicketPriority })}>
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                  </select>
                </label>
              </div>
              <label className="consent-row">
                <input type="checkbox" required checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} />
                <span>I consent to attaching this conversation and contact details to the support ticket.</span>
              </label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="primary-button full-width" disabled={submitting}>{submitting ? 'Creating ticket…' : 'Create support ticket'}</button>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
