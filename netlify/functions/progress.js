import { getStore } from '@netlify/blobs'
import { mergeProgress, normalizeCode } from '../../src/progressSync.js'

// Cloud copy of exercise progress, keyed by a private sync code.
// GET  ?code=XXXXX-XXXXX           -> { progress } or 404
// POST { code, progress }          -> merges with the saved copy, returns { progress }

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-store',
}

const json = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) })

const num = (v) => (Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), 1e7) : 0)

// Only keep the fields the app uses, with sane sizes, so the store can't be abused.
function clean(p) {
  if (!p || typeof p !== 'object') return null
  const lastDate = typeof p.lastDate === 'string' && p.lastDate.length <= 40 && !Number.isNaN(Date.parse(p.lastDate))
    ? p.lastDate : null
  return {
    streak: num(p.streak),
    lastDate,
    total: num(p.total),
    points: num(p.points),
    badges: Array.isArray(p.badges)
      ? [...new Set(p.badges.filter((b) => typeof b === 'string' && /^[a-z0-9]{1,20}$/.test(b)))].slice(0, 50)
      : [],
    todayIds: Array.isArray(p.todayIds)
      ? [...new Set(p.todayIds.filter((n) => Number.isInteger(n) && n > 0 && n < 1000))].slice(0, 50)
      : [],
    todayCount: num(p.todayCount),
  }
}

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: { ...headers, 'Access-Control-Allow-Headers': 'Content-Type' }, body: '' }
  }

  const store = getStore('progress')

  if (event.httpMethod === 'GET') {
    const code = normalizeCode(event.queryStringParameters?.code)
    if (!code) return json(400, { error: 'Invalid code' })
    const saved = await store.get(code, { type: 'json' })
    if (!saved) return json(404, { error: 'Not found' })
    return json(200, { progress: saved.progress })
  }

  if (event.httpMethod === 'POST') {
    if ((event.body || '').length > 5000) return json(413, { error: 'Too large' })
    let body
    try { body = JSON.parse(event.body || '{}') } catch { return json(400, { error: 'Bad JSON' }) }
    const code = normalizeCode(body.code)
    const incoming = clean(body.progress)
    if (!code || !incoming) return json(400, { error: 'Invalid code or progress' })

    const saved = await store.get(code, { type: 'json' })
    const merged = clean(mergeProgress(saved?.progress, incoming))
    await store.setJSON(code, {
      progress: merged,
      createdAt: saved?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    return json(200, { progress: merged })
  }

  return json(405, { error: 'Method not allowed' })
}
