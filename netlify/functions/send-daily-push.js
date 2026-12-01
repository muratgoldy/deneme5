import { schedule } from '@netlify/functions'
import { getStore } from '@netlify/blobs'
import webpush from 'web-push'
import { locales } from '../../src/locales.js'

// Runs every hour. Each subscriber gets one notification per day, at the
// hour they picked in their own time zone.

function localParts(timeZone, now) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now)
  const get = (t) => parts.find((p) => p.type === t)?.value
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) }
}

function dayOfYear(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z')
  return Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000)
}

export const handler = schedule('0 * * * *', async () => {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    console.log('[push] VAPID keys not set — skipping')
    return { statusCode: 200 }
  }
  const subject = process.env.VAPID_SUBJECT || process.env.SITE_URL || 'https://shiny-meringue-5f782c.netlify.app'
  webpush.setVapidDetails(subject, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)

  const store = getStore('push-subscribers')
  const { blobs } = await store.list()
  const now = new Date()
  let sent = 0, removed = 0

  for (const { key } of blobs) {
    const rec = await store.get(key, { type: 'json' })
    if (!rec?.subscription) continue
    const { date, hour } = localParts(rec.timeZone || 'UTC', now)
    if (hour !== rec.hour || rec.lastSentDate === date) continue

    const loc = locales[rec.lang] || locales.en
    const list = loc.affirmations || locales.en.affirmations
    const payload = JSON.stringify({
      title: loc.push_title_text || 'BrightDay ☀️',
      body: list[dayOfYear(date) % list.length],
      url: '/?source=push',
    })

    try {
      await webpush.sendNotification(rec.subscription, payload, { TTL: 4 * 3600 })
      await store.setJSON(key, { ...rec, lastSentDate: date })
      sent++
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        await store.delete(key) // subscription expired or app removed
        removed++
      } else {
        console.error('[push] send failed:', err.statusCode, err.body || err.message)
      }
    }
  }

  console.log(`[push] checked ${blobs.length}, sent ${sent}, removed ${removed}`)
  return { statusCode: 200 }
})
