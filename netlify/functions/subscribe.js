import { getStore } from '@netlify/blobs'
import { Resend } from 'resend'
import {
  subscriberKey, isValidTimeZone, localParts, quoteForDate, welcomeHtml, siteUrl, fromAddress, unsubscribeUrl,
} from '../lib/newsletter.js'

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers })

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response('', { headers })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const params = new URLSearchParams(await req.text())
  const email = (params.get('email') || '').trim().toLowerCase()
  const tzParam = params.get('timeZone')
  const timeZone = isValidTimeZone(tzParam) ? tzParam : 'UTC'

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: 'Valid email required' }, 400)
  }

  let isNew = false
  try {
    const store = getStore('subscribers')
    const key = subscriberKey(email)
    const existing = await store.get(key, { type: 'json' })
    if (!existing) {
      // The welcome email already carries today's quote, so start daily emails tomorrow.
      const today = localParts(timeZone).date
      await store.setJSON(key, { email, timeZone, subscribedAt: new Date().toISOString(), active: true, lastSentDate: today })
      isNew = true
    } else {
      // Re-subscribing turns emails back on and refreshes the time zone.
      await store.setJSON(key, { ...existing, timeZone, active: true })
    }
    console.log(`[subscribe] ${isNew ? 'saved' : 'updated'}: ${email} (${timeZone})`)
  } catch (err) {
    console.error('[subscribe] blob error:', err.message)
    return json({ error: 'Could not save subscription' }, 500)
  }

  if (isNew && process.env.RESEND_API_KEY) {
    const resend = new Resend(process.env.RESEND_API_KEY)
    const { error } = await resend.emails.send({
      from: fromAddress(),
      to: email,
      subject: '✨ Welcome to BrightDay — your daily spark starts now',
      html: welcomeHtml(email, quoteForDate(localParts(timeZone).date), siteUrl(), unsubscribeUrl(email)),
    })
    if (error) console.error(`[subscribe] welcome email failed: ${error.name}: ${error.message}`)
    else console.log('[subscribe] welcome email sent:', email)
  }

  return json({ success: true, saved: true })
}
