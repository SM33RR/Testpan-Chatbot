// handlers/security.js
// Small, dependency-free helpers used by server.js. Kept separate so they can be unit tested.

// ---- Allowed origins -------------------------------------------------------
const SITE_ORIGINS = [
  'https://chatbot.bookmytestcenter.com',
  'https://bookmytestcenter.com',
  'https://www.bookmytestcenter.com',
  'https://testpanindia.com',
  'https://www.testpanindia.com',
  'https://manpowerx.co.in',
  'https://www.manpowerx.co.in'
];

const LOCALHOST_ORIGINS = [
  'http://localhost:8080',
  'http://127.0.0.1:8080'
];

// Accepts true / TRUE / True / 1 / yes / on (with or without quotes or spaces).
export function isTrue(value) {
  return /^(true|1|yes|on)$/i.test(String(value ?? '').trim().replace(/^["']|["']$/g, ''));
}

export function buildAllowedOrigins(env = process.env) {
  const extra = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  const site = new Set([...SITE_ORIGINS, ...extra]);
  const all = new Set(site);
  if (isTrue(env.ALLOW_LOCALHOST)) {
    LOCALHOST_ORIGINS.forEach(o => all.add(o));
  }
  return { all, site: [...site] };
}

// Browsers always send Origin on cross-site requests and WebSockets. Requests
// without an Origin (same-origin polling, server-to-server) are let through;
// the rate limits below are what protect against non-browser abuse.
export function isAllowedOrigin(origin, allowedSet, allowLocalhost = false) {
  if (!origin || allowedSet.has(origin)) return true;
  // Local development: any port on localhost / 127.0.0.1 (never enable on the live server).
  if (allowLocalhost && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin)) return true;
  return false;
}

// ---- Client IP -------------------------------------------------------------
// Hostinger sits behind a proxy, so the TCP address is the proxy's. With
// TRUSTED_PROXY_HOPS=1 we take the last X-Forwarded-For entry (the one the
// proxy itself appended, which the visitor cannot forge).
export function getClientIp(socket, hops = Number(process.env.TRUSTED_PROXY_HOPS) || 1) {
  const xff = socket.handshake.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const parts = xff.split(',').map(s => s.trim()).filter(Boolean);
    return parts[Math.max(0, parts.length - hops)] || socket.handshake.address;
  }
  return socket.handshake.address;
}

// ---- Rate limiter (sliding window) ----------------------------------------
export function createRateLimiter({ limit, windowMs }) {
  const hits = new Map();

  const sweeper = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, times] of hits) {
      const recent = times.filter(t => t > cutoff);
      if (recent.length) hits.set(key, recent);
      else hits.delete(key);
    }
  }, windowMs);
  if (typeof sweeper.unref === 'function') sweeper.unref();

  return {
    allow(key) {
      const now = Date.now();
      const recent = (hits.get(key) || []).filter(t => t > now - windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
    reset(key) {
      hits.delete(key);
    }
  };
}

// ---- Text cleaning ---------------------------------------------------------
export function cleanText(value, max = 200) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

// Validates and normalises a chat message coming from a socket.
export function normalizeIncomingMessage(raw, maxLength) {
  if (typeof raw !== 'string') return { ok: false, reason: 'invalid' };
  const text = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!text) return { ok: false, reason: 'empty' };
  if (text.length > maxLength) return { ok: false, reason: 'too_long' };
  return { ok: true, text };
}

// Re-validates a lead on the server. Returns null if it is not acceptable.
export function sanitizeLead(lead, fallbackWebsite = '') {
  if (!lead || typeof lead !== 'object') return null;

  const name = cleanText(lead.name, 50).replace(/[\[\]()`*_#|\\]/g, '').trim();
  const phoneDigits = String(lead.phone ?? '').replace(/\D/g, '').slice(-10);

  if (!name) return null;
  if (!/^[6-9]\d{9}$/.test(phoneDigits)) return null;

  return {
    name,
    phone: phoneDigits,
    purposeOfVisit: cleanText(lead.purposeOfVisit, 200),
    websiteVisited: cleanText(lead.websiteVisited, 100) || cleanText(fallbackWebsite, 100)
  };
}