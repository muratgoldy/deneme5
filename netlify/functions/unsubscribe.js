import { getStore } from '@netlify/blobs'
import { subscriberKey, unsubscribeToken, siteUrl, escapeHtml } from '../lib/newsletter.js'

const page = (title, msg) => new Response(`<!DOCTYPE html><html><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>BrightDay</title></head>
<body style="font-family:Inter,sans-serif;max-width:480px;margin:60px auto;padding:0 20px;text-align:center;color:#1a1a2e">
<div style="font-size:2.5rem">☀️</div><h1 style="font-size:1.4rem">${title}</h1>
<p style="color:#6b7280;line-height:1.6">${msg}</p>
<p><a href="${siteUrl()}" style="color:#FF6B35;font-weight:700">Open BrightDay</a></p>
</body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })

export default async (req) => {
  const url = new URL(req.url)
  const email = (url.searchParams.get('e') || '').trim().toLowerCase()
  const token = url.searchParams.get('t') || ''
  if (!email || token !== unsubscribeToken(email)) {
    return page('Link not valid', 'This unsubscribe link looks incomplete. Please use the link from your latest email.')
  }
  const store = getStore('subscribers')
  const key = subscriberKey(email)
  const existing = await store.get(key, { type: 'json' })
  if (existing) await store.setJSON(key, { ...existing, active: false, unsubscribedAt: new Date().toISOString() })
  return page('You are unsubscribed', `${escapeHtml(email)} will no longer receive daily quotes. You can subscribe again any time on the site.`)
}
