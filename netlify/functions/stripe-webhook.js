/**
 * Stripe Authoritative Subscription Lifecycle Webhook (Stripe SDK v20+ / Clover API Compatible)
 * =============================================================================================
 * Endpoint: https://studios-pro.com/.netlify/functions/stripe-webhook
 * Env vars required: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, FIREBASE_SERVICE_ACCOUNT
 *
 * Handles:
 *  - checkout.session.completed   -> activates Pro + binds Stripe IDs + records redeemed session
 *  - invoice.paid                 -> extends premiumUntil on every monthly renewal (supports parent.subscription_details!)
 *  - customer.subscription.updated-> syncs active/trialing/past_due/unpaid/canceled transitions
 *  - customer.subscription.deleted-> revokes Pro cleanly at cancellation/end of billing
 *  - invoice.payment_failed       -> marks past_due without prematurely revoking access during Smart Retries
 */

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const {
  parseServiceAccount,
  fsQueryByField,
  fsListCollection,
  fsPatchDoc,
  fsCreateDoc,
  writeAuditLog,
} = require('./_firebase-admin');

function extractId(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && typeof val.id === 'string') return val.id;
  return '';
}

function extractInvoiceSubId(inv) {
  if (!inv || typeof inv !== 'object') return '';
  // Stripe API >= 2025-03-31 (Clover / Basil) moved subscription under parent.subscription_details.subscription
  const fromParent = inv.parent && inv.parent.subscription_details && inv.parent.subscription_details.subscription;
  const fromLine = inv.lines && Array.isArray(inv.lines.data) && inv.lines.data[0] &&
    inv.lines.data[0].parent && inv.lines.data[0].parent.subscription_item_details &&
    inv.lines.data[0].parent.subscription_item_details.subscription;
  return extractId(fromParent) || extractId(inv.subscription) || extractId(fromLine) || '';
}

function extractInvoiceUidHint(inv) {
  if (!inv || typeof inv !== 'object') return null;
  return (
    (inv.parent && inv.parent.subscription_details && inv.parent.subscription_details.metadata && inv.parent.subscription_details.metadata.uid) ||
    (inv.subscription_details && inv.subscription_details.metadata && inv.subscription_details.metadata.uid) ||
    (inv.metadata && inv.metadata.uid) ||
    null
  );
}

async function findUidForStripeEvent(uidHint, customerId, subscriptionId, emailHint) {
  if (uidHint && typeof uidHint === 'string') return uidHint;

  // 1. Fast indexed Firestore structured queries (scales beyond 3,000+ users!)
  try {
    if (subscriptionId) {
      const bySub = await fsQueryByField('users', 'stripeSubscriptionId', subscriptionId, 3);
      if (bySub.length > 0) return bySub[0].id;
    }
    if (customerId) {
      const byCust = await fsQueryByField('users', 'stripeCustomerId', customerId, 3);
      if (byCust.length > 0) return byCust[0].id;
    }
    if (emailHint) {
      const norm = String(emailHint).toLowerCase().trim();
      const byMail = await fsQueryByField('users', 'email', norm, 3);
      if (byMail.length > 0) return byMail[0].id;
    }
  } catch (qErr) {
    console.warn('[StripeWebhook] Indexed query fallback triggered:', qErr.message);
  }

  // 2. Legacy scan fallback if case-mismatched email
  try {
    const users = await fsListCollection('users', 500);
    if (subscriptionId) {
      const bySub = users.find((u) => u.stripeSubscriptionId === subscriptionId);
      if (bySub) return bySub.id;
    }
    if (customerId) {
      const byCust = users.find((u) => u.stripeCustomerId === customerId);
      if (byCust) return byCust.id;
    }
    if (emailHint) {
      const norm = String(emailHint).toLowerCase().trim();
      const byMail = users.find((u) => (u.email || '').toLowerCase().trim() === norm);
      if (byMail) return byMail.id;
    }
  } catch (_) {}
  return null;
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    console.error('[StripeWebhook] Missing STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET');
    return { statusCode: 500, body: 'Webhook not configured' };
  }
  if (!parseServiceAccount()) {
    console.error('[StripeWebhook] Missing FIREBASE_SERVICE_ACCOUNT');
    return { statusCode: 500, body: 'Database admin credentials missing' };
  }

  const sig = event.headers['stripe-signature'] || event.headers['Stripe-Signature'];
  if (!sig) {
    return { statusCode: 400, body: 'Missing Stripe-Signature header' };
  }

  let stripeEvent;
  try {
    const rawBody = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    stripeEvent = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('[StripeWebhook] Signature verification failed:', err.message);
    return { statusCode: 400, body: 'Webhook signature invalid' };
  }

  try {
    const type = stripeEvent.type;
    const obj = stripeEvent.data.object;

    if (type === 'checkout.session.completed' && obj.payment_status === 'paid') {
      const custId = extractId(obj.customer);
      const subId = extractId(obj.subscription);
      const uid = await findUidForStripeEvent(
        obj.client_reference_id || (obj.metadata && obj.metadata.uid),
        custId,
        subId,
        obj.customer_details && obj.customer_details.email
      );
      if (uid) {
        const exp = new Date();
        exp.setDate(exp.getDate() + 35);
        const patch = {
          isPremium: true,
          premiumUntil: exp.toISOString(),
          planType: 'stripe_monthly',
          subscriptionStatus: 'active',
          stripeSessionId: obj.id,
          updatedAt: new Date().toISOString(),
        };
        if (custId) patch.stripeCustomerId = custId;
        if (subId) patch.stripeSubscriptionId = subId;

        await fsPatchDoc('users', uid, patch);
        await fsCreateDoc('redeemed_sessions', obj.id, {
          uid,
          redeemedAt: new Date().toISOString(),
          subscriptionId: subId,
          source: 'webhook',
        });
        await writeAuditLog('webhook_checkout_completed', 'stripe', { uid, sessionId: obj.id, subId });
      }
    } else if (type === 'invoice.paid' || type === 'invoice.payment_succeeded') {
      const subId = extractInvoiceSubId(obj);
      const custId = extractId(obj.customer);
      const uid = await findUidForStripeEvent(
        extractInvoiceUidHint(obj),
        custId,
        subId,
        obj.customer_email
      );
      if (uid) {
        const periodEndSec = (obj.lines && obj.lines.data && obj.lines.data[0] && obj.lines.data[0].period && obj.lines.data[0].period.end) || null;
        const exp = periodEndSec ? new Date((periodEndSec + 3 * 86400) * 1000) : new Date(Date.now() + 35 * 86400 * 1000);
        const patch = {
          isPremium: true,
          premiumUntil: exp.toISOString(),
          subscriptionStatus: 'active',
          updatedAt: new Date().toISOString(),
        };
        // NEVER overwrite stored IDs with empty strings!
        if (custId) patch.stripeCustomerId = custId;
        if (subId) patch.stripeSubscriptionId = subId;

        await fsPatchDoc('users', uid, patch);
        await writeAuditLog('webhook_invoice_paid', 'stripe', { uid, subId, premiumUntil: exp.toISOString() });
      }
    } else if (type === 'customer.subscription.updated') {
      const subId = extractId(obj.id);
      const custId = extractId(obj.customer);
      const status = String(obj.status || '');
      const uid = await findUidForStripeEvent(
        obj.metadata && obj.metadata.uid,
        custId,
        subId,
        null
      );
      if (uid) {
        const itemPeriodEnd = obj.items && Array.isArray(obj.items.data) && obj.items.data[0] && obj.items.data[0].current_period_end;
        const periodEndSec = obj.current_period_end || itemPeriodEnd || null;
        const patch = {
          subscriptionStatus: status || 'updated',
          updatedAt: new Date().toISOString(),
        };
        if (custId) patch.stripeCustomerId = custId;
        if (subId) patch.stripeSubscriptionId = subId;

        if (status === 'active' || status === 'trialing') {
          const exp = periodEndSec ? new Date((periodEndSec + 3 * 86400) * 1000) : new Date(Date.now() + 35 * 86400 * 1000);
          patch.isPremium = true;
          patch.premiumUntil = exp.toISOString();
        } else if (status === 'canceled' || status === 'unpaid' || status === 'incomplete_expired') {
          patch.isPremium = false;
          patch.premiumUntil = null;
        }
        // For 'past_due', keep existing isPremium/premiumUntil during Stripe Smart Retries!

        await fsPatchDoc('users', uid, patch);
        await writeAuditLog('webhook_subscription_updated', 'stripe', { uid, subId, status });
      }
    } else if (type === 'invoice.payment_failed') {
      const subId = extractInvoiceSubId(obj);
      const custId = extractId(obj.customer);
      const uid = await findUidForStripeEvent(
        extractInvoiceUidHint(obj),
        custId,
        subId,
        obj.customer_email
      );
      if (uid) {
        // Mark past_due without instantly revoking Pro on the first transient retry failure
        await fsPatchDoc('users', uid, {
          subscriptionStatus: 'past_due',
          updatedAt: new Date().toISOString(),
        });
        await writeAuditLog('webhook_invoice_payment_failed', 'stripe', { uid, subId });
      }
    } else if (type === 'customer.subscription.deleted') {
      const subId = extractId(obj.id);
      const custId = extractId(obj.customer);
      const uid = await findUidForStripeEvent(
        obj.metadata && obj.metadata.uid,
        custId,
        subId,
        null
      );
      if (uid) {
        await fsPatchDoc('users', uid, {
          isPremium: false,
          premiumUntil: null,
          subscriptionStatus: 'canceled',
          updatedAt: new Date().toISOString(),
        });
        await writeAuditLog('webhook_subscription_deleted', 'stripe', { uid, subId });
      }
    }

    return { statusCode: 200, body: JSON.stringify({ received: true }) };
  } catch (err) {
    console.error('[StripeWebhook] Handler error:', err.message);
    return { statusCode: 500, body: 'Webhook processing failed' };
  }
};
