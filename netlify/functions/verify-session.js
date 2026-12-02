const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const {
  getCorsHeaders,
  verifyFirebaseIdToken,
  parseServiceAccount,
  fsGetDoc,
  fsCreateDoc,
  fsPatchDoc,
  writeAuditLog,
} = require('./_firebase-admin');

function extractId(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && typeof val.id === 'string') return val.id;
  return '';
}

exports.handler = async (event) => {
  const headers = getCorsHeaders(event);

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ verified: false, error: 'Method Not Allowed' }),
    };
  }

  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ verified: false, error: 'Payment verification unavailable' }),
      };
    }

    // Fail loud if server admin DB credentials are missing — NEVER fake verified:true without persisting!
    if (!parseServiceAccount()) {
      console.error('[Verify-Session] Missing FIREBASE_SERVICE_ACCOUNT — refusing unpersisted activation');
      return {
        statusCode: 503,
        headers,
        body: JSON.stringify({ verified: false, error: 'Server account activation service temporarily unavailable' }),
      };
    }

    // Require authenticated Firebase user so paid sessions cannot be replayed or probed anonymously
    const auth = await verifyFirebaseIdToken(event);
    if (!auth.ok) {
      return {
        statusCode: auth.status || 401,
        headers,
        body: JSON.stringify({ verified: false, error: 'Sign in required to verify payment' }),
      };
    }

    let body = {};
    try {
      body = JSON.parse(event.body || '{}');
    } catch (_) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ verified: false, error: 'Invalid request body' }),
      };
    }

    const { sessionId } = body;
    if (!sessionId || typeof sessionId !== 'string' || !/^cs_(test|live)_[a-zA-Z0-9]+$/.test(sessionId)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ verified: false, error: 'Invalid Stripe session ID' }),
      };
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!session || session.payment_status !== 'paid' || session.mode !== 'subscription') {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          verified: false,
          payment_status: session ? session.payment_status : 'unknown',
          error: 'Payment has not been completed',
        }),
      };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const createdSec = session.created || nowSec;
    if (nowSec - createdSec > 86400) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ verified: false, error: 'Checkout session expired' }),
      };
    }

    // Enforce UID ownership when session was bound at checkout time
    const boundUid = session.client_reference_id || (session.metadata && session.metadata.uid) || null;
    if (boundUid && boundUid !== auth.uid) {
      console.warn(`[Verify-Session] UID mismatch: token=${auth.uid} session=${boundUid}`);
      return {
        statusCode: 403,
        headers,
        body: JSON.stringify({ verified: false, error: 'This checkout session belongs to another account' }),
      };
    }

    const subId = extractId(session.subscription);
    const custId = extractId(session.customer);

    // Atomic create-first replay guard (closes TOCTOU race between parallel requests & webhook)
    const createRes = await fsCreateDoc('redeemed_sessions', session.id, {
      uid: auth.uid,
      email: auth.email || '',
      redeemedAt: new Date().toISOString(),
      subscriptionId: subId,
      source: 'verify_session',
    });

    if (createRes && createRes.alreadyExists) {
      const existing = await fsGetDoc('redeemed_sessions', session.id);
      if (existing && existing.uid && existing.uid !== auth.uid) {
        console.warn(`[Verify-Session] Replay blocked: session=${session.id} already redeemed by ${existing.uid}`);
        return {
          statusCode: 409,
          headers,
          body: JSON.stringify({ verified: false, error: 'This checkout session has already been redeemed' }),
        };
      }
    }

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 35); // 30-day cycle + 5-day renewal buffer
    const premiumUntil = expiryDate.toISOString();

    const patchData = {
      email: auth.email || '',
      isPremium: true,
      premiumUntil,
      planType: 'stripe_monthly',
      subscriptionStatus: 'active',
      stripeSessionId: session.id,
      updatedAt: new Date().toISOString(),
    };
    if (subId) patchData.stripeSubscriptionId = subId;
    if (custId) patchData.stripeCustomerId = custId;

    await fsPatchDoc('users', auth.uid, patchData);

    await writeAuditLog('stripe_session_verified', auth.email || auth.uid, {
      uid: auth.uid,
      sessionId: session.id,
      subId,
      premiumUntil,
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        verified: true,
        payment_status: session.payment_status,
        mode: session.mode,
        premiumUntil,
      }),
    };
  } catch (error) {
    console.error('[Verify-Session] Error:', error.message);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ verified: false, error: 'Verification error. Please contact support.' }),
    };
  }
};
