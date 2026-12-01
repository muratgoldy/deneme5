import { useState } from 'react'
import { useLanguage } from '../LanguageContext.jsx'

const quotes = [
  "The secret of getting ahead is getting started.",
  "Believe you can and you're halfway there.",
  "It always seems impossible until it's done.",
  "You are never too old to set another goal or to dream a new dream.",
  "Start where you are. Use what you have. Do what you can.",
  "Act as if what you do makes a difference. It does.",
  "Success is not final, failure is not fatal: it is the courage to continue that counts.",
  "The future belongs to those who believe in the beauty of their dreams.",
  "You have power over your mind, not outside events. Realize this, and you will find strength.",
  "Every man dies, not every man really lives.",
  "It always seems impossible until it's done.",
  "The unexamined life is not worth living.",
]

function getDailyQuote() {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000)
  return quotes[dayOfYear % quotes.length]
}

export default function NewsletterSection() {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('idle')
  const [errorMsg, setErrorMsg] = useState('')

  const previewQuote = getDailyQuote()

  async function handleSubmit(e) {
    e.preventDefault()
    if (!email) return
    setStatus('loading')
    setErrorMsg('')
    try {
      const res = await fetch('/.netlify/functions/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          email,
          // So the daily email arrives at 08:00 in the subscriber's own time zone.
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        }).toString(),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setStatus('success')
        setEmail('')
      } else {
        throw new Error(data.error || `Status ${res.status}`)
      }
    } catch (err) {
      setStatus('error')
      setErrorMsg(t('nl_error_msg'))
      console.error('Newsletter submission error:', err)
    }
  }

  return (
    <section className="newsletter-section">
      <div className="newsletter-inner">
        <div className="newsletter-left">
          <div className="newsletter-icon">✉️</div>
          <h2 className="newsletter-title">{t('nl_title')}</h2>
          <p className="newsletter-subtitle">{t('nl_subtitle')}</p>
          <div className="newsletter-preview">
            <p className="newsletter-preview-label">{t('nl_preview_label')}</p>
            <p className="newsletter-preview-quote">"{previewQuote}"</p>
          </div>
        </div>

        <div className="newsletter-right">
          {status === 'success' ? (
            <div className="newsletter-success">
              <div className="success-icon">🎉</div>
              <h3>{t('nl_success_title')}</h3>
              <p>{t('nl_success_msg')}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="newsletter-form">
              <label className="newsletter-label" htmlFor="newsletter-email">{t('nl_email_label')}</label>
              <input
                id="newsletter-email"
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('nl_email_placeholder')}
                required
                className="newsletter-input"
                disabled={status === 'loading'}
              />
              {errorMsg && <p className="newsletter-error">{errorMsg}</p>}
              <button type="submit" className="btn btn-primary newsletter-submit" disabled={status === 'loading' || !email}>
                {status === 'loading' ? t('nl_subscribing') : t('nl_subscribe_btn')}
              </button>
              <p className="newsletter-note">{t('nl_note')}</p>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
