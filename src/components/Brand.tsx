interface BrandProps {
  compact?: boolean
}

export default function Brand({ compact = false }: BrandProps) {
  return (
    <div className="brand" aria-label="Insurance Support AI">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M16 3.5 27 8v7.3c0 6.3-4.4 11.1-11 13.2C9.4 26.4 5 21.6 5 15.3V8l11-4.5Z" fill="currentColor" opacity=".18" />
          <path d="m11.2 16 3.1 3.1 6.8-7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {!compact && (
        <span className="brand-copy">
          <strong>Insurance Support</strong>
          <small>AI care, human backup</small>
        </span>
      )}
    </div>
  )
}
