import { getStore } from '@netlify/blobs'
import { createHash } from 'node:crypto'

// Stores Web Push subscriptions for the daily morning notification.
// GET    -> { publicKey }   (the VAPID public key the browser needs)
// POST   -> { subscription, timeZone, hour, lang }  save / update
// DELETE -> { endpoint }    remove

const headers = { 'Content-Type': 'application/json' }
const json = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) })
const keyFor = (endpoint) => createHash('sha256').update(endpoint).digest('base64url')
const LANGS = ['en', 'es', 'tr', 'zh']

function validTimeZone(tz) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true } catch { return false }
}

export const handler = async (event) => {
  const publicKey = process.env.VAPID_PUBLIC_KEY
  if (!publicKey || !process.env.VAPID_PRIVATE_KEY) {
    return json(503, { error: 'Push not configured' })
  }

  if (event.httpMethod === 'GET') return json(200, { publicKey })

  let body = {}
  try { body = JSON.parse(event.body || '{}') } catch { return json(400, { error: 'Invalid JSON' }) }
  if (event.httpMethod === 'DELETE') {
    if (!body.endpoint) return json(400, { error: 'endpoint required' })
    await getStore('push-subscribers').delete(keyFor(body.endpoint))
    return json(200, { success: true })
  }

  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' })

  const sub = body.subscription
  if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub?.keys?.p256dh || !sub?.keys?.auth) {
    return json(400, { error: 'Valid subscription required' })
  }
  const hour = Number.isInteger(body.hour) && body.hour >= 0 && body.hour <= 23 ? body.hour : 8
  const timeZone = validTimeZone(body.timeZone) ? body.timeZone : 'UTC'
  const lang = LANGS.includes(body.lang) ? body.lang : 'en'

  const store = getStore('push-subscribers')
  const key = keyFor(sub.endpoint)
  const existing = await store.get(key, { type: 'json' })
  await store.setJSON(key, {
    subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
    timeZone,
    hour,
    lang,
    createdAt: existing?.createdAt || new Date().toISOString(),
    lastSentDate: existing?.lastSentDate || null,
  })
  return json(200, { success: true })
}
