import { useEffect, useState } from 'react'
import { useLanguage } from '../LanguageContext.jsx'
import {
  isStandalone, isIOS, pushSupported, fetchPublicKey,
  getCurrentSubscription, subscribeToPush, unsubscribeFromPush,
} from '../pwa.js'

const HOURS = [5, 6, 7, 8, 9, 10, 11]
const HOUR_KEY = 'brightday-push-hour'
const DISMISS_KEY = 'brightday-install-dismissed'
const fmtHour = (h) => `${String(h).padStart(2, '0')}:00`

function readLS(key) {
  try { return localStorage.getItem(key) } catch { return null }
}
function writeLS(key, val) {
  try { localStorage.setItem(key, val) } catch { /* private mode */ }
}

export default function InstallSection() {
  const { t, lang } = useLanguage()
  const [installEvent, setInstallEvent] = useState(null)
  const [standalone, setStandalone] = useState(isStandalone())
  const [dismissed, setDismissed] = useState(readLS(DISMISS_KEY) === '1')

  const [publicKey, setPublicKey] = useState(null)
  const [subscribed, setSubscribed] = useState(false)
  const [hour, setHour] = useState(Number(readLS(HOUR_KEY)) || 8)
  const [pushState, setPushState] = useState('idle') // idle | busy | denied | error

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setInstallEvent(e) }
    const onInstalled = () => { setInstallEvent(null); setStandalone(true) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  // On iPhone, web push works only after the app is added to the home screen.
  const canPush = pushSupported() && (standalone || !isIOS())

  useEffect(() => {
    if (!canPush) return
    fetchPublicKey().then(setPublicKey)
    getCurrentSubscription().then((s) => setSubscribed(!!s)).catch(() => {})
  }, [canPush])

  async function install() {
    if (!installEvent) return
    installEvent.prompt()
    await installEvent.userChoice.catch(() => {})
    setInstallEvent(null)
  }

  async function enablePush(h = hour) {
    setPushState('busy')
    try {
      const res = await subscribeToPush({ publicKey, hour: h, lang })
      if (res.ok) { setSubscribed(true); setPushState('idle') }
      else setPushState(res.denied ? 'denied' : 'error')
    } catch (err) {
      console.error('Push subscribe failed:', err)
      setPushState('error')
    }
  }

  async function disablePush() {
    setPushState('busy')
    await unsubscribeFromPush().catch(() => {})
    setSubscribed(false)
    setPushState('idle')
  }

  function changeHour(h) {
    setHour(h)
    writeLS(HOUR_KEY, String(h))
    if (subscribed) enablePush(h) // update the saved time
  }

  const showInstall = !standalone && !dismissed && (installEvent || isIOS())
  const showPush = canPush && publicKey

  if (!showInstall && !showPush) return null

  return (
    <section className="install-section">
      {showInstall && (
        <div className="install-card">
          <img src="/icons/icon-192.png" alt="" className="install-icon" width="56" height="56" />
          <div className="install-body">
            <h3>{t('pwa_title')}</h3>
            <p>{t('pwa_subtitle')}</p>
            {isIOS() && !installEvent && <p className="install-steps">{t('pwa_ios_steps')}</p>}
            <div className="install-actions">
              {installEvent && (
                <button className="btn btn-primary" onClick={install}>{t('pwa_install_btn')}</button>
              )}
              <button
                className="btn btn-outline"
                onClick={() => { setDismissed(true); writeLS(DISMISS_KEY, '1') }}
              >
                {t('pwa_dismiss')}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPush && (
        <div className="install-card">
          <div className="install-icon install-bell" aria-hidden="true">🔔</div>
          <div className="install-body">
            <h3>{t('push_title')}</h3>
            <p>{subscribed ? t('push_on', { hour: fmtHour(hour) }) : t('push_subtitle')}</p>
            <div className="install-actions">
              <label className="push-hour">
                {t('push_hour_label')}
                <select value={hour} onChange={(e) => changeHour(Number(e.target.value))} disabled={pushState === 'busy'}>
                  {HOURS.map((h) => <option key={h} value={h}>{fmtHour(h)}</option>)}
                </select>
              </label>
              {subscribed ? (
                <button className="btn btn-outline" onClick={disablePush} disabled={pushState === 'busy'}>
                  {t('push_disable')}
                </button>
              ) : (
                <button className="btn btn-primary" onClick={() => enablePush()} disabled={pushState === 'busy'}>
                  {t('push_enable')}
                </button>
              )}
            </div>
            {pushState === 'denied' && <p className="install-note">{t('push_denied')}</p>}
            {pushState === 'error' && <p className="install-note">{t('push_error')}</p>}
          </div>
        </div>
      )}
    </section>
  )
}
