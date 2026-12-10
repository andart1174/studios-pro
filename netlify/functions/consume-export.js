/**
 * Studios-Pro Authoritative Server-Side Export Gate & Anti-Abuse Engine
 * =====================================================================
 * Policy (Option A):
 *  - Guest (not signed in): 0 exports (must sign in with Google or verified Email)
 *  - Verified Free Account: 1 standard trial export (e.g. monochrome STL), strictly enforced server-side:
 *      * Requires verified email (Google OAuth is auto-verified; email/password requires email link click)
 *      * Blocks disposable/temp-mail domains
 *      * Canonicalizes Gmail dot/+tag aliases (prevents name+1@gmail.com farming)
 *      * Limits trial grants per hashed IP+UA device fingerprint (max 2 per 30 days)
 *  - Pro-Only Features (`forcePremium: true`, e.g. Bambu AMS Multi-Color .3MF, Snap-Fit, Pro Bundles, VIP Avatars):
 *      * Strictly requires active Pro Subscription ($10/mo) or Admin-granted export credit
 *  - Active Pro / Admin: Unlimited exports across all 28+ studios
 */

const crypto = require('crypto');
const {
  getCorsHeaders,
  verifyFirebaseIdToken,
  parseServiceAccount,
  fsGetDoc,
  fsPatchDoc,
  fsCreateDoc,
  fsCommitTransforms,
  isUserCurrentlyPremium,
} = require('./_firebase-admin');

const FREE_TRIAL_LIMIT = 1;
const MAX_TRIALS_PER_IP_30D = 2;
const IP_WINDOW_MS = 30 * 86400 * 1000;

const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com', '10minutemail.net', 'tempmail.com', 'temp-mail.org', 'temp-mail.io',
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamail.biz', 'sharklasers.com',
  'yopmail.com', 'yopmail.fr', 'yopmail.net', 'mailinator.com', 'mailinator2.com',
  'trashmail.com', 'trashmail.net', 'dispostable.com', 'getnada.com', 'nada.email',
  'mohmal.com', 'maildrop.cc', 'burnermail.io', 'fakeinbox.com', 'mintemail.com',
  'throwawaymail.com', 'tempail.com', 'emailondeck.com', 'getairmail.com', 'mailnesia.com',
  'mytemp.email', 'tempr.email', 'dropmail.me', 'moakt.com', 'inboxbear.com',
  'guerrillamailblock.com', 'pokemail.net', 'spam4.me', 'grr.la', 'mailcatch.com',
]);

function normalizeEmailForAntiAbuse(email) {
  const clean = String(email || '').trim().toLowerCase();
  const at = clean.indexOf('@');
  if (at === -1) return { canonical: '', domain: '' };
  let local = clean.slice(0, at);
  let domain = clean.slice(at + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  const plusIdx = local.indexOf('+');
  if (plusIdx !== -1) local = local.slice(0, plusIdx);
  if (domain === 'gmail.com') local = local.replace(/\./g, '');
  return { canonical: `${local}@${domain}`, domain };
}

function sha256Key(prefix, raw) {
  const salt = process.env.ANALYTICS_SALT || process.env.STRIPE_WEBHOOK_SECRET || 'sp_guard_v2_2026';
  const h = crypto.createHash('sha256').update(`${salt}:${prefix}:${raw}`).digest('hex').slice(0, 32);
  return `${prefix}_${h}`;
}

function extractClientIp(event) {
  const h = (event && event.headers) || {};
  const raw = h['x-nf-client-connection-ip'] || h['client-ip'] || h['x-forwarded-for'] || '';
  return String(raw).split(',')[0].trim().slice(0, 64);
}

function safeKey(str, fallback = 'unknown') {
  const s = String(str || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
  return s || fallback;
}

exports.handler = async (event) => {
  const headers = getCorsHeaders(event);
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  let body = {};
  try {
    body = JSON.parse(event.body || '{}');
  } catch (_) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid JSON body' }) };
  }

  const studio = safeKey(body.studio || body.ref || 'general');
  const format = safeKey(body.format || 'model');
  const forcePremium = !!body.forcePremium;

  // 1. Strict Firebase Authentication Check (0 exports for unauthenticated guests!)
  const auth = await verifyFirebaseIdToken(event);
  if (!auth.ok) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        allowed: false,
        reason: 'auth_required',
        remaining: 0,
      }),
    };
  }

  // 2. Site Owner / Admin always unlimited
  if (auth.isAdmin) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ allowed: true, isPremium: true, remaining: 999 }),
    };
  }

  if (!parseServiceAccount()) {
    return {
      statusCode: 503,
      headers,
      body: JSON.stringify({ allowed: false, reason: 'service_unavailable', error: 'Export verification unavailable' }),
    };
  }

  try {
    const userDoc = (await fsGetDoc('users', auth.uid)) || {};

    if (userDoc.banned) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ allowed: false, reason: 'banned', remaining: 0 }),
      };
    }

    // 3. Active Pro Subscriber -> Unlimited exports
    if (isUserCurrentlyPremium(userDoc)) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ allowed: true, isPremium: true, remaining: 999 }),
      };
    }

    // 4. Admin-granted Single Pro Export Credit (+1 Cr) works for any export including Pro features
    if (userDoc.hasExportCredit) {
      await fsPatchDoc('users', auth.uid, {
        hasExportCredit: false,
        updatedAt: new Date().toISOString(),
      });
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          allowed: true,
          isPremium: false,
          consumedCredit: true,
          remaining: 0,
          freeExportsUsed: userDoc.freeExportsUsed || 0,
        }),
      };
    }

    // 5. Pro-Only features (Bambu AMS Multi-Color 3MF, Snap-Fit, Pro Packs, VIP Avatars) require Pro!
    if (forcePremium) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          allowed: false,
          reason: 'premium_feature',
          remaining: Math.max(0, FREE_TRIAL_LIMIT - (userDoc.freeExportsUsed || 0)),
        }),
      };
    }

    // 6. Require Verified Email for Free Trial Export (blocks fake123@fake.com signups!)
    if (!auth.emailVerified || !auth.email) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          allowed: false,
          reason: 'email_unverified',
          remaining: Math.max(0, FREE_TRIAL_LIMIT - (userDoc.freeExportsUsed || 0)),
        }),
      };
    }

    // 7. Block Disposable / Temp-Mail Domains
    const { canonical, domain } = normalizeEmailForAntiAbuse(auth.email);
    if (!canonical || DISPOSABLE_DOMAINS.has(domain)) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          allowed: false,
          reason: 'disposable_email',
          remaining: 0,
        }),
      };
    }

    // 8. Enforce Strict 1-Free-Trial Limit on User Doc
    const currentUsed = Number(userDoc.freeExportsUsed) || 0;
    if (currentUsed >= FREE_TRIAL_LIMIT) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          allowed: false,
          reason: 'free_limit',
          remaining: 0,
          freeExportsUsed: currentUsed,
        }),
      };
    }

    // 9. Anti-Multi-Account Check via Canonical Email Hash (blocks Gmail +1 / dot farming & delete+recreate)
    const emailKey = sha256Key('em', canonical);
    const emailGrant = await fsGetDoc('trial_grants', emailKey);
    if (emailGrant) {
      await fsPatchDoc('users', auth.uid, {
        freeExportsUsed: Math.max(FREE_TRIAL_LIMIT, currentUsed),
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          allowed: false,
          reason: 'free_limit',
          remaining: 0,
          freeExportsUsed: FREE_TRIAL_LIMIT,
        }),
      };
    }

    // 10. Anti-Incognito / Multi-Account IP+UA Rate Limit (max 2 trials per IP+UA per 30 days)
    const ip = extractClientIp(event);
    const ua = String((event.headers && (event.headers['user-agent'] || event.headers['User-Agent'])) || '').slice(0, 140);
    const ipKey = ip ? sha256Key('ip', `${ip}|${ua}`) : null;
    if (ipKey) {
      const ipGrant = await fsGetDoc('trial_grants', ipKey);
      if (ipGrant) {
        const lastMs = ipGrant.lastUsedAt ? new Date(ipGrant.lastUsedAt).getTime() : 0;
        const withinWindow = Number.isFinite(lastMs) && (Date.now() - lastMs) < IP_WINDOW_MS;
        if (withinWindow && (Number(ipGrant.count) || 0) >= MAX_TRIALS_PER_IP_30D) {
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
              allowed: false,
              reason: 'free_limit',
              remaining: 0,
              freeExportsUsed: currentUsed,
            }),
          };
        }
      }
    }

    // 11. Grant the 1 Free Trial Export & Record Server-Side Atomically!
    const nextUsed = Math.max(FREE_TRIAL_LIMIT, currentUsed + 1);
    const nowIso = new Date().toISOString();

    await fsPatchDoc('users', auth.uid, {
      email: auth.email,
      isPremium: false,
      freeExportsUsed: nextUsed,
      lastExportStudio: studio,
      lastExportFormat: format,
      updatedAt: nowIso,
    });

    await fsCreateDoc('trial_grants', emailKey, {
      uid: auth.uid,
      studio,
      format,
      usedAt: nowIso,
    }).catch(() => {});

    if (ipKey) {
      await fsCommitTransforms('trial_grants', ipKey, { count: 1 }, { lastUsedAt: nowIso }).catch(() => {});
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        allowed: true,
        isPremium: false,
        remaining: 0,
        freeExportsUsed: nextUsed,
        trialUsed: true,
      }),
    };
  } catch (err) {
    console.error('[ConsumeExport] Error:', err.message);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ allowed: false, reason: 'server_error', error: 'Export verification failed' }),
    };
  }
};
