const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const {
  resolveTrustedOrigin,
  getCorsHeaders,
  verifyFirebaseIdToken,
  parseServiceAccount,
  fsGetDoc,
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
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Payment service unavailable' }) };
    }

    // Require verified Firebase user so every Stripe checkout is reliably bound to a UID
    const auth = await verifyFirebaseIdToken(event);
    if (!auth.ok) {
      return {
        statusCode: auth.status || 401,
        headers,
        body: JSON.stringify({ error: 'Please sign in before upgrading to Pro.', code: 'AUTH_REQUIRED' }),
      };
    }

    let body = {};
    try {
      body = JSON.parse(event.body || '{}');
    } catch (_) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid request body' }) };
    }

    const { origin, refStudio } = body;
    const baseUrl = resolveTrustedOrigin(origin || event.headers.origin || event.headers.Origin);
    let successParams = `?payment_success=true&type=premium&session_id={CHECKOUT_SESSION_ID}`;
    const safeRef = refStudio ? String(refStudio).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) : '';
    if (safeRef) successParams += `&ref=${encodeURIComponent(safeRef)}`;

    // Reuse existing Stripe Customer ID if user previously subscribed (prevents duplicate customers)
    let existingCustomerId = null;
    if (parseServiceAccount()) {
      try {
        const userDoc = await fsGetDoc('users', auth.uid);
        if (userDoc && typeof userDoc.stripeCustomerId === 'string' && userDoc.stripeCustomerId.startsWith('cus_')) {
          existingCustomerId = userDoc.stripeCustomerId;
        }
      } catch (_) {}
    }

    // Single Pro Plan: $10.00/month (supports optional STRIPE_PRICE_ID_PRO env var or inline price_data)
    const configuredPriceId = (process.env.STRIPE_PRICE_ID_PRO || '').trim();
    const lineItems = configuredPriceId.startsWith('price_')
      ? [{ price: configuredPriceId, quantity: 1 }]
      : [{
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'Studios-Pro Unlimited (Monthly)',
              description: 'Unlimited 3D, 3MF, STL, OBJ, GLB, DXF & G-Code exports across all 24+ studios + commercial license.',
            },
            unit_amount: 1000,
            recurring: { interval: 'month' },
          },
          quantity: 1,
        }];

    // Automatic payment methods enabled (omitting payment_method_types allows Apple Pay, Google Pay, Link, Cards, etc.)
    const sessionConfig = {
      ...(existingCustomerId ? { customer: existingCustomerId } : { customer_email: auth.email || undefined }),
      client_reference_id: auth.uid,
      metadata: { uid: auth.uid, email: auth.email || '', plan: 'pro_monthly' },
      mode: 'subscription',
      allow_promotion_codes: true,
      subscription_data: {
        metadata: { uid: auth.uid, email: auth.email || '', plan: 'pro_monthly' },
      },
      line_items: lineItems,
      success_url: `${baseUrl}/${successParams}`,
      cancel_url: safeRef
        ? `${baseUrl}/?payment_cancel=true&ref=${encodeURIComponent(safeRef)}`
        : `${baseUrl}/?payment_cancel=true`,
    };

    const session = await stripe.checkout.sessions.create(sessionConfig);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ id: session.id, url: session.url }),
    };
  } catch (error) {
    console.error('[Create-Checkout] Stripe Error:', error.message);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Unable to initialize checkout session. Please try again.' }),
    };
  }
};
