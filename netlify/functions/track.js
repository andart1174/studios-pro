/**
 * Studios-Pro First-Party Cookieless Traffic & Conversion Funnel Endpoint
 * =======================================================================
 * - Zero cookies, zero PII, 100% GDPR / Quebec Law 25 compliant, ad-blocker resistant
 * - Extracts visitor country automatically from Netlify's built-in `x-nf-geo` header
 * - Filters bots & crawlers so Admin v2.0 metrics reflect real human visitors
 * - Writes 1 atomic Firestore daily counter transform (`analytics_daily/YYYY-MM-DD`)
 * - Also serves `GET ?config=1` with cached public analytics config (`clarityId`)
 */

const {
  getCorsHeaders,
  parseServiceAccount,
  fsGetDoc,
  fsCommitTransforms,
} = require('./_firebase-admin');

const ALLOWED_EVENTS = new Set([
  'page_view',
  'studio_open',
  'export_click',
  'export_allowed',
  'auth_prompt',
  'signup',
  'paywall_shown',
  'checkout_start',
  'purchase',
]);

const BOT_UA_RE = /bot|crawl|spider|slurp|mediapartners|bingpreview|lighthouse|headlesschrome|phantomjs|puppeteer|playwright|ahrefs|semrush|yandex|baidu|duckduckbot|facebookexternalhit|twitterbot|whatsapp|applebot|petalbot|bytespider/i;

function sanitizeKey(raw, fallback = 'other', maxLen = 32) {
  const s = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLen);
  return s || fallback;
}

function classifyReferrer(refStr) {
  if (!refStr || typeof refStr !== 'string') return 'direct';
  let host = '';
  try {
    host = new URL(refStr).hostname.toLowerCase();
  } catch (_) {
    return 'direct';
  }
  if (!host || host.includes('studios-pro.com')) return 'internal';
  if (host.includes('google.')) return 'google';
  if (host.includes('bing.') || host.includes('msn.')) return 'bing';
  if (host.includes('duckduckgo.')) return 'duckduckgo';
  if (host.includes('yahoo.')) return 'yahoo';
  if (host.includes('reddit.')) return 'reddit';
  if (host.includes('youtube.') || host.includes('youtu.be')) return 'youtube';
  if (host.includes('tiktok.')) return 'tiktok';
  if (host.includes('facebook.') || host.includes('fb.com')) return 'facebook';
  if (host.includes('instagram.')) return 'instagram';
  if (host.includes('twitter.') || host === 't.co' || host.includes('x.com')) return 'x_twitter';
  if (host.includes('pinterest.')) return 'pinterest';
  if (host.includes('makerworld.') || host.includes('printables.') || host.includes('thingiverse.') || host.includes('cults3d.')) return '3d_community';
  if (host.includes('alternativeto.')) return 'alternativeto';
  if (host.includes('chatgpt.') || host.includes('perplexity.') || host.includes('claude.')) return 'ai_search';
  return sanitizeKey(host.replace(/^www\./, '').split('.')[0], 'other', 24);
}

function extractCountryCode(headers) {
  if (!headers) return 'XX';
  const nfGeo = headers['x-nf-geo'] || headers['X-Nf-Geo'];
  if (nfGeo) {
    try {
      const decoded = JSON.parse(Buffer.from(String(nfGeo), 'base64').toString('utf8'));
      const code = decoded && decoded.country && decoded.country.code;
      if (code && /^[A-Z]{2}$/i.test(code)) return code.toUpperCase();
    } catch (_) {}
  }
  const xc = headers['x-country'] || headers['cf-ipcountry'] || '';
  if (xc && /^[A-Z]{2}$/i.test(String(xc).trim())) return String(xc).trim().toUpperCase();
  return 'XX';
}

function normalizePageKey(rawPath) {
  let p = String(rawPath || '/').split('?')[0].split('#')[0].trim().toLowerCase();
  if (!p || p === '/' || p === '/index.html') return 'home_en';
  if (p === '/fr' || p === '/fr/' || p === '/fr/index.html') return 'home_fr';
  p = p.replace(/^\/+|\/+$/g, '').replace(/\/index\.html$/, '').replace(/\.html$/, '');
  return sanitizeKey(p.replace(/\//g, '__'), 'other', 40);
}

exports.handler = async (event) => {
  const headers = getCorsHeaders(event);
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };

  // Lightweight cached public config read (`GET ?config=1`) for Microsoft Clarity ID
  if (event.httpMethod === 'GET') {
    let clarityId = (process.env.VITE_CLARITY_ID || process.env.CLARITY_PROJECT_ID || '').trim();
    if (!clarityId && parseServiceAccount()) {
      try {
        const cfg = await fsGetDoc('site_config', 'analytics');
        if (cfg && typeof cfg.clarityId === 'string') clarityId = cfg.clarityId.trim();
      } catch (_) {}
    }
    return {
      statusCode: 200,
      headers: {
        ...headers,
        'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
      },
      body: JSON.stringify({ clarityId: /^[a-zA-Z0-9_-]{6,24}$/.test(clarityId) ? clarityId : '' }),
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  const ua = String((event.headers && (event.headers['user-agent'] || event.headers['User-Agent'])) || '');
  if (!ua || BOT_UA_RE.test(ua)) {
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, ignored: 'bot' }) };
  }

  let body = {};
  try {
    body = JSON.parse(event.body || '{}');
  } catch (_) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  const ev = String(body.ev || '').trim();
  if (!ALLOWED_EVENTS.has(ev)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Unsupported event' }) };
  }

  if (!parseServiceAccount()) {
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, skipped: 'no_db' }) };
  }

  try {
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
    const increments = {};
    increments[`funnel.${ev}`] = 1;

    if (ev === 'page_view') {
      increments.visits = 1;
      const pageKey = normalizePageKey(body.page);
      increments[`pages.${pageKey}`] = 1;

      if (body.isNewSession) {
        increments.sessions = 1;
        const country = extractCountryCode(event.headers);
        increments[`countries.${country}`] = 1;
        const refBucket = classifyReferrer(body.ref);
        if (refBucket !== 'internal') {
          increments[`referrers.${refBucket}`] = 1;
        }
        const dev = body.device === 'mobile' ? 'mobile' : 'desktop';
        increments[`devices.${dev}`] = 1;
      }
    }

    if (body.studio) {
      const stKey = sanitizeKey(body.studio, 'unknown', 32);
      if (ev === 'studio_open') {
        increments[`studios.${stKey}`] = 1;
      } else if (ev === 'export_click' || ev === 'export_allowed') {
        increments[`studio_exports.${stKey}`] = 1;
      } else if (ev === 'paywall_shown') {
        increments[`studio_paywalls.${stKey}`] = 1;
      }
    }

    await fsCommitTransforms('analytics_daily', today, increments, { date: today });
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.warn('[Track] write warning:', err.message);
    return { statusCode: 200, headers, body: JSON.stringify({ ok: false }) };
  }
};
