import { createHmac } from 'node:crypto'

// Shared helpers for the newsletter functions (subscribe, send-daily-quote, unsubscribe).
// Lives outside netlify/functions so Netlify does not deploy it as its own function.

export const DEFAULT_SITE_URL = 'https://shiny-meringue-5f782c.netlify.app'
export const SEND_HOUR = 8 // local time for each subscriber

export function siteUrl() {
  return process.env.SITE_URL || process.env.URL || DEFAULT_SITE_URL
}

export function fromAddress() {
  return process.env.FROM_EMAIL || 'BrightDay <onboarding@resend.dev>'
}

export function subscriberKey(email) {
  return Buffer.from(email).toString('base64url')
}

// Signed token so only the person who got the email can unsubscribe that address.
function secret() {
  return process.env.UNSUBSCRIBE_SECRET || process.env.RESEND_API_KEY || 'brightday'
}
export function unsubscribeToken(email) {
  return createHmac('sha256', secret()).update(email).digest('base64url').slice(0, 24)
}
export function unsubscribeUrl(email) {
  const q = new URLSearchParams({ e: email, t: unsubscribeToken(email) })
  return `${siteUrl()}/.netlify/functions/unsubscribe?${q}`
}

export function isValidTimeZone(tz) {
  if (!tz || typeof tz !== 'string') return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

// Returns { date: 'YYYY-MM-DD', hour: 0-23 } for `now` in the given time zone.
export function localParts(tz, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: isValidTimeZone(tz) ? tz : 'UTC',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map(p => [p.type, p.value])
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) }
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

export const quotes = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { text: "You are never too old to set another goal.", author: "C.S. Lewis" },
  { text: "Start where you are. Use what you have. Do what you can.", author: "Arthur Ashe" },
  { text: "Act as if what you do makes a difference. It does.", author: "William James" },
  { text: "Success is not final, failure is not fatal: courage to continue counts.", author: "Winston Churchill" },
  { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt" },
  { text: "In the middle of every difficulty lies opportunity.", author: "Albert Einstein" },
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "Keep your face always toward the sunshine.", author: "Walt Whitman" },
  { text: "What you get by achieving your goals is not as important as what you become.", author: "Henry David Thoreau" },
  { text: "Energy and persistence conquer all things.", author: "Benjamin Franklin" },
  { text: "You are braver than you believe, stronger than you seem.", author: "A.A. Milne" },
  { text: "Each morning we are born again. What we do today matters most.", author: "Buddha" },
  { text: "The best time to plant a tree was 20 years ago. The second best time is now.", author: "Chinese Proverb" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "Your time is now. Start where you stand, never stop moving forward.", author: "Roy T. Bennett" },
  { text: "What lies within us is far greater than what lies ahead or behind.", author: "Ralph Waldo Emerson" },
  { text: "The only limit to our realization of tomorrow is our doubts of today.", author: "Franklin D. Roosevelt" },
  { text: "Hardships often prepare ordinary people for an extraordinary destiny.", author: "C.S. Lewis" },
  { text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
]

// Same quote for everyone on the same local date.
export function quoteForDate(isoDate) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  const dayOfYear = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000)
  return quotes[dayOfYear % quotes.length]
}

export function prettyDate(isoDate) {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
  })
}

export function dailyHtml(quote, date, siteUrl, unsubscribeUrl) {
  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:Inter,sans-serif;">
<div style="max-width:560px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
  <div style="background:linear-gradient(135deg,#FF6B35,#F15BB5,#9B5DE5);padding:28px;text-align:center;">
    <div style="font-size:2rem;">☀️</div>
    <h1 style="color:white;font-size:1.6rem;margin:6px 0 2px;font-weight:800;">BrightDay</h1>
    <p style="color:rgba(255,255,255,0.85);margin:0;font-size:0.85rem;">${date}</p>
  </div>
  <div style="padding:32px 28px;">
    <p style="color:#6b7280;font-size:0.9rem;margin:0 0 20px;">Good morning! Here's your daily spark of inspiration ✨</p>
    <div style="background:#fff8f5;border-left:4px solid #FF6B35;border-radius:12px;padding:24px 24px 20px;">
      <p style="font-style:italic;font-size:1.2rem;color:#1a1a2e;margin:0 0 14px;line-height:1.65;">"${quote.text}"</p>
      <p style="color:#9ca3af;font-size:0.88rem;margin:0;font-weight:500;">— ${quote.author}</p>
    </div>
    <div style="margin-top:28px;text-align:center;">
      <a href="${siteUrl}" style="display:inline-block;background:linear-gradient(135deg,#FF6B35,#F15BB5);color:white;text-decoration:none;padding:13px 28px;border-radius:50px;font-weight:700;font-size:0.95rem;">Open BrightDay ☀️</a>
    </div>
  </div>
  <div style="background:#f9fafb;padding:14px 28px;text-align:center;">
    <p style="color:#9ca3af;font-size:0.75rem;margin:0;">Don't want these anymore? <a href="${unsubscribeUrl}" style="color:#9ca3af;">Unsubscribe</a></p>
  </div>
</div>
</body></html>`
}

export function welcomeHtml(email, quote, siteUrl, unsubscribeUrl) {
  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:Inter,sans-serif;">
<div style="max-width:560px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
  <div style="background:linear-gradient(135deg,#FF6B35,#F15BB5,#9B5DE5);padding:32px 28px;text-align:center;">
    <div style="font-size:2.5rem;">☀️</div>
    <h1 style="color:white;font-size:1.8rem;margin:8px 0 4px;font-weight:800;">BrightDay</h1>
    <p style="color:rgba(255,255,255,0.9);margin:0;font-size:0.95rem;">Every day is a chance to shine brighter.</p>
  </div>
  <div style="padding:32px 28px;">
    <h2 style="color:#1a1a2e;font-size:1.3rem;margin:0 0 12px;">You're subscribed! 🎉</h2>
    <p style="color:#6b7280;line-height:1.7;margin:0 0 24px;">Welcome to BrightDay daily quotes. Every morning you'll wake up to a hand-picked spark of inspiration.</p>
    <div style="background:#fff8f5;border-left:4px solid #FF6B35;border-radius:12px;padding:20px 24px;margin-bottom:24px;">
      <p style="font-size:0.75rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#FF6B35;margin:0 0 10px;">Today's quote</p>
      <p style="font-style:italic;font-size:1.1rem;color:#1a1a2e;margin:0 0 10px;line-height:1.6;">"${quote.text}"</p>
      <p style="color:#9ca3af;font-size:0.85rem;margin:0;">— ${quote.author}</p>
    </div>
    <div style="text-align:center;">
      <a href="${siteUrl}" style="display:inline-block;background:linear-gradient(135deg,#FF6B35,#F15BB5);color:white;text-decoration:none;padding:13px 28px;border-radius:50px;font-weight:700;font-size:0.95rem;">Open BrightDay ☀️</a>
    </div>
  </div>
  <div style="background:#f9fafb;padding:16px 28px;text-align:center;">
    <p style="color:#9ca3af;font-size:0.78rem;margin:0;">You subscribed with ${escapeHtml(email)}. <a href="${unsubscribeUrl}" style="color:#9ca3af;">Unsubscribe</a></p>
  </div>
</div>
</body></html>`
}
