// Keeps exercise progress (streak, XP, badges) safe across phones.
//
// How it works: each person gets a short random "sync code" (like a key).
// Progress is saved on the server under that code. On a new phone, typing
// the same code brings everything back. No account, no password, no email.

const CODE_KEY = 'brightday-sync-code'
const ENDPOINT = '/.netlify/functions/progress'
// No 0/O, 1/I/L — easy to read aloud and type on a phone.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function normalizeCode(input) {
  const raw = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (raw.length !== 10 || [...raw].some((c) => !ALPHABET.includes(c))) return null
  return `${raw.slice(0, 5)}-${raw.slice(5)}`
}

export function newCode() {
  const bytes = new Uint8Array(10)
  crypto.getRandomValues(bytes)
  const raw = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('')
  return `${raw.slice(0, 5)}-${raw.slice(5)}`
}

export function getSavedCode() {
  try { return normalizeCode(localStorage.getItem(CODE_KEY)) } catch { return null }
}

export function saveCode(code) {
  try { localStorage.setItem(CODE_KEY, code) } catch { /* private mode */ }
}

// Combine two copies of progress (e.g. this phone + the cloud) without losing anything.
export function mergeProgress(a, b) {
  if (!a || !a.lastDate) return b || a
  if (!b || !b.lastDate) return a
  const ta = Date.parse(a.lastDate) || 0
  const tb = Date.parse(b.lastDate) || 0
  const newer = ta > tb ? a : tb > ta ? b : ((a.total || 0) >= (b.total || 0) ? a : b)
  const merged = {
    ...newer,
    total: Math.max(a.total || 0, b.total || 0),
    points: Math.max(a.points || 0, b.points || 0),
    badges: [...new Set([...(a.badges || []), ...(b.badges || [])])],
  }
  if (ta === tb) {
    const ids = [...new Set([...(a.todayIds || []), ...(b.todayIds || [])])]
    merged.todayIds = ids
    merged.todayCount = Math.max(a.todayCount || 0, b.todayCount || 0, ids.length)
    merged.streak = Math.max(a.streak || 0, b.streak || 0)
  }
  return merged
}

export async function pullProgress(code) {
  const res = await fetch(`${ENDPOINT}?code=${encodeURIComponent(code)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`pull ${res.status}`)
  const data = await res.json()
  return data.progress || null
}

// Sends this phone's progress; the server merges it with its copy and returns the result.
export async function pushProgress(code, progress) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, progress }),
  })
  if (!res.ok) throw new Error(`push ${res.status}`)
  const data = await res.json()
  return data.progress || progress
}
