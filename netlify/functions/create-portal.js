/**
 * Stripe Customer Billing Portal Session Creator
 * ==============================================
 * Allows authenticated Pro subscribers to manage payment methods, view invoices,
 * or cancel their $10/month subscription self-service via Stripe Billing Portal.
 */

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const {
  resolveTrustedOrigin,
  getCorsHeaders,
  verifyFirebaseIdToken,
  parseServiceAccount,
  fsGetDoc,
  fsPatchDoc,
} = require('./_firebase-admin');

exports.handler = async (event) => {
  const headers = getCorsHeaders(event);
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Billing portal unavailable' }) };
    }

    const auth = await verifyFirebaseIdToken(event);
    if (!auth.ok) {
      return { statusCode: auth.status || 401, headers, body: JSON.stringify({ error: 'Sign in required' }) };
    }

    let body = {};
    try {
      body = JSON.parse(event.body || '{}');
    } catch (_) {}

    let customerId = null;
    if (parseServiceAccount()) {
      const userDoc = await fsGetDoc('users', auth.uid);
      if (userDoc && typeof userDoc.stripeCustomerId === 'string' && userDoc.stripeCustomerId.startsWith('cus_')) {
        customerId = userDoc.stripeCustomerId;
      }
    }

    // Fallback lookup by verified email if customerId was not yet persisted
    if (!customerId && auth.email) {
      try {
        const list = await stripe.customers.list({ email: auth.email, limit: 1 });
        if (list && Array.isArray(list.data) && list.data[0] && list.data[0].id) {
          customerId = list.data[0].id;
          if (parseServiceAccount()) {
            await fsPatchDoc('users', auth.uid, { stripeCustomerId: customerId }).catch(() => {});
          }
        }
      } catch (_) {}
    }

    if (!customerId) {
      return {
        statusCode: 404,
        headers,
        body: JSON.stringify({
          error: 'No Stripe billing profile found for this account (VIP or manual Pro accounts have no recurring card charge).',
          code: 'NO_STRIPE_CUSTOMER',
        }),
      };
    }

    const returnUrl = resolveTrustedOrigin(body.origin || event.headers.origin || event.headers.Origin);
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${returnUrl}/`,
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ url: portalSession.url }),
    };
  } catch (err) {
    console.error('[Create-Portal] Stripe Error:', err.message);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Unable to open Stripe billing portal. Please try again.' }),
    };
  }
};
