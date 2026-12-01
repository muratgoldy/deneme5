import { getStore } from '@netlify/blobs'
import { Resend } from 'resend'
import {
  SEND_HOUR, siteUrl, fromAddress, localParts, quoteForDate, prettyDate, dailyHtml, unsubscribeUrl,
} from '../lib/newsletter.js'

// Runs at the start of every hour. Each subscriber gets the email when it is
// 08:00 in their own time zone (UTC if we don't know it), at most once per local day.
export const config = { schedule: '@hourly' }

export default async () => {
  if (!process.env.RESEND_API_KEY) {
    console.error('[daily] RESEND_API_KEY not set — skipping (add it in Netlify > Project configuration > Environment variables)')
    return new Response('RESEND_API_KEY missing', { status: 200 })
  }

  const store = getStore('subscribers')
  const { blobs } = await store.list()
  const records = (await Promise.all(blobs.map(async b => ({ key: b.key, data: await store.get(b.key, { type: 'json' }) }))))
    .filter(r => r.data?.active && r.data?.email)

  const now = new Date()
  const due = records.filter(({ data }) => {
    const { date, hour } = localParts(data.timeZone, now)
    // hour >= SEND_HOUR (not ===) so a missed hourly run still sends later that morning.
    return hour >= SEND_HOUR && data.lastSentDate !== date
  })
  console.log(`[daily] ${records.length} active, ${due.length} due this hour`)
  if (due.length === 0) return new Response('nothing due')

  const resend = new Resend(process.env.RESEND_API_KEY)
  let sent = 0
  for (const { key, data } of due) {
    const { date } = localParts(data.timeZone, now)
    const pretty = prettyDate(date)
    const { error } = await resend.emails.send({
      from: fromAddress(),
      to: data.email,
      subject: `✨ BrightDay — ${pretty}`,
      html: dailyHtml(quoteForDate(date), pretty, siteUrl(), unsubscribeUrl(data.email)),
      headers: { 'List-Unsubscribe': `<${unsubscribeUrl(data.email)}>` },
    })
    if (error) {
      // Resend returns errors instead of throwing (e.g. unverified domain, bad key).
      console.error(`[daily] failed for ${data.email}: ${error.name}: ${error.message}`)
      continue
    }
    await store.setJSON(key, { ...data, lastSentDate: date })
    sent++
  }

  console.log(`[daily] sent ${sent}/${due.length}`)
  return new Response(`sent ${sent}/${due.length}`)
}
