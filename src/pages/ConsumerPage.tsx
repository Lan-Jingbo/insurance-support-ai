import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { ChatMessage, ChatResponse } from '../../shared/types'
import Brand from '../components/Brand'
import TicketModal from '../components/TicketModal'
import { askAssistant } from '../lib/api'

const prompts = [
  'What is my deductible?',
  'How do I file a claim?',
  'Is physiotherapy covered?',
  'What is the cashless hospitalisation process?',
]

const welcome: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content: 'Hello, I’m your insurance support assistant. Ask me about claims, coverage, premiums or hospital admission in Singapore.',
  createdAt: new Date().toISOString(),
}

function AssistantMeta({ meta }: { meta: ChatResponse }) {
  return (
    <div className="answer-meta">
      <span className={`source-badge ${meta.source}`}>
        <span className="source-dot" />
        {meta.source === 'kb' ? 'Answered from KB' : meta.source === 'web' ? 'Answered from official web' : 'Support guidance'}
      </span>
      {meta.confidence !== null && <span>{Math.round(meta.confidence * 100)}% confidence</span>}
      {meta.topic && <span>{meta.topic}</span>}
    </div>
  )
}

export default function ConsumerPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([welcome])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [ticketOpen, setTicketOpen] = useState(false)
  const messageEnd = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messageEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  async function sendMessage(rawMessage: string) {
    const content = rawMessage.trim()
    if (!content || loading) return
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: 'user', content, createdAt: new Date().toISOString() }
    const history = [...messages, userMessage]
    setMessages(history)
    setInput('')
    setLoading(true)
    try {
      const response = await askAssistant(content, history.slice(-10))
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: response.answer,
        createdAt: new Date().toISOString(),
        meta: response,
      }])
    } catch (error) {
      const fallback: ChatResponse = {
        answer: error instanceof Error ? error.message : 'The assistant is unavailable. Please retry or create a ticket.',
        source: 'guardrail',
        confidence: null,
        citations: [],
        matchedKbIds: [],
        canEscalate: true,
        serviceUnavailable: true,
      }
      setMessages((current) => [...current, {
        id: crypto.randomUUID(), role: 'assistant', content: fallback.answer, createdAt: new Date().toISOString(), meta: fallback,
      }])
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void sendMessage(input)
  }

  return (
    <div className="consumer-shell">
      <aside className="consumer-sidebar">
        <Brand />
        <div className="side-card">
          <p className="eyebrow light">Need a quick answer?</p>
          <h2>Start with a common question</h2>
          <div className="side-prompts">
            {prompts.map((prompt) => <button key={prompt} onClick={() => void sendMessage(prompt)}>{prompt}<span>↗</span></button>)}
          </div>
        </div>
        <div className="trust-note">
          <span className="trust-icon">i</span>
          <p>Educational guidance only. Never share NRIC numbers, full medical records or payment details in chat.</p>
        </div>
        <Link className="admin-link" to="/admin">Administrator portal <span>→</span></Link>
      </aside>

      <main className="chat-panel">
        <header className="chat-header">
          <div className="mobile-brand"><Brand compact /><span>Insurance Support</span></div>
          <div>
            <span className="online-dot" />
            <strong>Support assistant</strong>
            <small>KB-first · Official sources · Human backup</small>
          </div>
          <button className="outline-button compact" onClick={() => setTicketOpen(true)}>Get human help</button>
        </header>

        <section className="conversation" aria-live="polite">
          <div className="conversation-inner">
            <div className="conversation-intro">
              <p className="eyebrow">Insurance Support AI</p>
              <h1>Clear answers.<br />Confident next steps.</h1>
              <p>Grounded in our knowledge base, with official Singapore sources when needed.</p>
            </div>
            {messages.map((message) => (
              <article key={message.id} className={`message-row ${message.role}`}>
                {message.role === 'assistant' && <div className="assistant-avatar">AI</div>}
                <div className="message-content">
                  <div className="message-bubble">{message.content}</div>
                  {message.meta && <AssistantMeta meta={message.meta} />}
                  {message.meta?.citations && message.meta.citations.length > 0 && (
                    <div className="citation-list">
                      {message.meta.citations.map((citation) => (
                        <a key={citation.url} href={citation.url} target="_blank" rel="noreferrer">
                          <span>{citation.title}</span><small>{citation.domain} ↗</small>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ))}
            {loading && (
              <article className="message-row assistant">
                <div className="assistant-avatar">AI</div>
                <div className="typing-indicator"><span /><span /><span /></div>
              </article>
            )}
            <div ref={messageEnd} />
          </div>
        </section>

        <footer className="composer-area">
          <div className="composer-inner">
            <div className="escalation-row">
              <span>Still need help after an answer?</span>
              <button onClick={() => setTicketOpen(true)}>Create a support ticket <span>→</span></button>
            </div>
            <form className="composer" onSubmit={handleSubmit}>
              <textarea aria-label="Insurance question" rows={1} maxLength={1200} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  if (input.trim()) void sendMessage(input)
                }
              }} placeholder="Ask about your coverage, claims or policy…" />
              <button aria-label="Send message" disabled={loading || !input.trim()}>↑</button>
            </form>
            <p className="composer-disclaimer">AI can make mistakes. Check policy documents before making decisions.</p>
          </div>
        </footer>
      </main>
      {ticketOpen && <TicketModal transcript={messages} onClose={() => setTicketOpen(false)} />}
    </div>
  )
}
