import { useState } from 'react'
import { ArrowRight, ShieldCheck, UserRound, Zap } from 'lucide-react'

export default function AuthPage({ onAuthenticate, initialError = '' }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(initialError)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isRegistering = mode === 'register'

  async function submit(event) {
    event.preventDefault()
    if (isSubmitting) return
    setIsSubmitting(true)
    setError('')
    try {
      await onAuthenticate(mode, isRegistering ? { name, email, password } : { email, password })
    } catch (requestError) {
      setError(requestError.message || 'Could not sign you in. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode)
    setError('')
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand">
          <span className="auth-brand-mark"><Zap size={19} fill="currentColor" /></span>
          <span>PulseWorks</span>
        </div>
        <div className="auth-heading">
          <span className="auth-kicker"><ShieldCheck size={14} /> YOUR WORKSPACE, SECURED</span>
          <h1 id="auth-title">{isRegistering ? 'Create your account' : 'Welcome back'}</h1>
          <p>{isRegistering ? 'Sign up to start organizing your team’s work.' : 'Sign in to continue to your workspace.'}</p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" role="tab" aria-selected={!isRegistering} className={!isRegistering ? 'active' : ''} onClick={() => switchMode('login')}>Sign in</button>
          <button type="button" role="tab" aria-selected={isRegistering} className={isRegistering ? 'active' : ''} onClick={() => switchMode('register')}>Create account</button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {isRegistering && <label>
            Full name
            <span className="auth-input-wrap"><UserRound size={16} /><input autoComplete="name" value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={80} required placeholder="Your name" /></span>
          </label>}
          <label>
            Email address
            <input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} required placeholder="you@example.com" />
          </label>
          <label>
            Password
            <input type="password" autoComplete={isRegistering ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} minLength={isRegistering ? 8 : undefined} required placeholder={isRegistering ? 'At least 8 characters' : 'Enter your password'} />
            {isRegistering && <small className="auth-hint">Use at least 8 characters. New accounts start as Members.</small>}
          </label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="button-primary auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
            {!isSubmitting && <ArrowRight size={16} />}
          </button>
        </form>

        <p className="auth-footnote"><ShieldCheck size={14} /> Your session is protected with a secure HttpOnly cookie.</p>
      </section>
      <aside className="auth-aside">
        <div className="auth-aside-glow" />
        <span className="auth-aside-label">A CALMER WAY TO WORK</span>
        <h2>Make room for meaningful progress.</h2>
        <p>Bring your tasks, priorities, and team focus into one secure workspace.</p>
        <div className="auth-aside-note"><span className="auth-live-dot" /> Your workspace is ready when you are.</div>
      </aside>
    </main>
  )
}
