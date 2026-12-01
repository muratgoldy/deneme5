import { useState } from 'react'
import { useLanguage } from '../LanguageContext.jsx'

export default function CoachSection() {
  const { t, lang } = useLanguage()
  const [feeling, setFeeling] = useState('')
  const [status, setStatus] = useState('idle') // idle | loading | done | error
  const [reply, setReply] = useState(null)
  const [errorKey, setErrorKey] = useState('coach_error')

  const examples = t('coach_examples')

  const ask = async (text = feeling) => {
    const value = text.trim()
    if (value.length < 2 || status === 'loading') return
    setFeeling(value)
    setStatus('loading')
    setReply(null)
    try {
      const res = await fetch('/.netlify/functions/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feeling: value, lang }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorKey(data.error === 'not_configured' ? 'coach_not_configured'
          : data.error === 'busy' ? 'coach_busy' : 'coach_error')
        setStatus('error')
        return
      }
      setReply(data)
      setStatus('done')
    } catch {
      setErrorKey('coach_error')
      setStatus('error')
    }
  }

  const onSubmit = (e) => {
    e.preventDefault()
    ask()
  }

  return (
    <section className="section coach">
      <h2 className="section-title">{t('coach_title')}</h2>
      <p className="section-subtitle">{t('coach_subtitle')}</p>

      <form className="coach-form" onSubmit={onSubmit}>
        <label htmlFor="coach-feeling" className="coach-label">{t('coach_label')}</label>
        <textarea
          id="coach-feeling"
          className="coach-input"
          rows={3}
          maxLength={500}
          value={feeling}
          placeholder={t('coach_placeholder')}
          onChange={(e) => setFeeling(e.target.value)}
        />
        <div className="coach-examples">
          {Array.isArray(examples) && examples.map((ex) => (
            <button key={ex} type="button" className="coach-chip" onClick={() => ask(ex)}>
              {ex}
            </button>
          ))}
        </div>
        <button className="btn btn-primary coach-submit" type="submit"
          disabled={status === 'loading' || feeling.trim().length < 2}>
          {status === 'loading' ? t('coach_thinking') : t('coach_button')}
        </button>
      </form>

      {status === 'loading' && (
        <div className="coach-loading" aria-live="polite">
          <span className="coach-dot" /><span className="coach-dot" /><span className="coach-dot" />
        </div>
      )}

      {status === 'error' && (
        <p className="coach-error" role="alert">{t(errorKey)}</p>
      )}

      {status === 'done' && reply && (
        <div className="coach-result fade-in" aria-live="polite">
          {reply.support_note && (
            <div className="coach-support">💛 {reply.support_note}</div>
          )}
          <div className="affirmation-box">
            <h3>{t('coach_affirmation')}</h3>
            <p>{reply.affirmation}</p>
          </div>
          <div className="coach-exercise">
            <h3>{t('coach_exercise')}</h3>
            <h4>{reply.exercise_title}</h4>
            <ol>
              {reply.steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
            {reply.why && <p className="coach-why"><strong>{t('ex_why_works')}</strong> {reply.why}</p>}
          </div>
          <button type="button" className="affirmation-refresh" onClick={() => ask()}>
            {t('coach_again')}
          </button>
        </div>
      )}

      <p className="coach-disclaimer">{t('coach_disclaimer')}</p>
    </section>
  )
}
