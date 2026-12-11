import { Link } from 'react-router-dom'

export function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className={compact ? 'brand is-compact' : 'brand'} aria-label="SpeakUp AI">
      <span className="brand-wave" aria-hidden="true">
        <i /><i /><i /><i /><i />
      </span>
      <span className="brand-name">
        SpeakUp <em>AI</em>
      </span>
    </Link>
  )
}
