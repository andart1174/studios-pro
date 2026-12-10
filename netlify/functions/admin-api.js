/**
 * Studios-Pro Admin Command Center API (v2.0)
 * ===========================================
 * Authenticated server-side endpoint for Admin operations & safe user VIP migration:
 *  - User actions (any authenticated user): `migrate_vip`, `consume_export_credit`
 *  - Admin actions (verified owner/admin only):
 *      `health`, `list_users`, `grant_premium`, `revoke_premium`, `set_export_credit`,
 *      `preregister_vip`, `toggle_ban`, `delete_user`, `list_newsletter`,
 *      `delete_newsletter`, `set_maintenance`, `list_audit_logs`
 */

const stripe = process.env.STRIPE_SECRET_KEY ? require('stripe')(process.env.STRIPE_SECRET_KEY) : null;
const {
  getCorsHeaders,
  verifyFirebaseIdToken,
  requireAdmin,
  parseServiceAccount,
  fsGetDoc,
  fsPatchDoc,
  fsCreateDoc,
  fsDeleteDoc,
  fsQueryByField,
  fsListCollection,
  authDeleteUser,
  authSetDisabled,
  writeAuditLog,
  isUserCurrentlyPremium,
} = require('./_firebase-admin');

const SAFE_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function isValidDocId(id) {
  return typeof id === 'string' && SAFE_DOC_ID_RE.test(id);
}

function sanitizeEmailId(email) {
  return String(email || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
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

  const action = String(body.action || '').trim();
  const hasServiceAccount = !!parseServiceAccount();

  // ── USER-SCOPED SAFE SERVER ACTIONS (Authenticated Regular Users) ─────────
  if (action === 'migrate_vip' || action === 'consume_export_credit') {
    const auth = await verifyFirebaseIdToken(event);
    if (!auth.ok) return { statusCode: auth.status || 401, headers, body: JSON.stringify({ error: auth.error }) };
    if (!hasServiceAccount) {
      return { statusCode: 200, headers, body: JSON.stringify({ ok: false, skipped: 'no_service_account' }) };
    }

    try {
      if (action === 'consume_export_credit') {
        const userDoc = await fsGetDoc('users', auth.uid);
        if (userDoc && userDoc.hasExportCredit) {
          await fsPatchDoc('users', auth.uid, { hasExportCredit: false, updatedAt: new Date().toISOString() });
          return { statusCode: 200, headers, body: JSON.stringify({ ok: true, consumed: true }) };
        }
        return { statusCode: 200, headers, body: JSON.stringify({ ok: true, consumed: false }) };
      }

      if (action === 'migrate_vip') {
        if (!auth.emailVerified || !auth.email) {
          return { statusCode: 200, headers, body: JSON.stringify({ ok: false, reason: 'email_not_verified' }) };
        }
        const safeId = sanitizeEmailId(auth.email);
        if (!safeId || safeId === auth.uid) {
          return { statusCode: 200, headers, body: JSON.stringify({ ok: true, migrated: false }) };
        }
        const vipDoc = await fsGetDoc('users', safeId);
        if (!vipDoc || !vipDoc.preRegistered) {
          return { statusCode: 200, headers, body: JSON.stringify({ ok: true, migrated: false }) };
        }

        const isActive = isUserCurrentlyPremium(vipDoc);
        await fsPatchDoc('users', auth.uid, {
          email: auth.email,
          isPremium: isActive,
          premiumUntil: vipDoc.premiumUntil || null,
          planType: vipDoc.planType || (vipDoc.premiumUntil ? 'vip_timed' : 'vip_lifetime'),
          hasExportCredit: !!vipDoc.hasExportCredit,
          migratedFromVip: true,
          updatedAt: new Date().toISOString(),
        });
        await fsDeleteDoc('users', safeId);
        await writeAuditLog('vip_migrated', auth.email, { uid: auth.uid, premiumUntil: vipDoc.premiumUntil || 'lifetime' });
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({
            ok: true,
            migrated: true,
            isPremium: isActive,
            premiumUntil: vipDoc.premiumUntil || null,
          }),
        };
      }
    } catch (err) {
      console.error(`[AdminAPI:${action}] error:`, err.message);
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Server operation failed' }) };
    }
  }

  // ── ADMIN-ONLY ACTIONS ────────────────────────────────────────────────────
  const admin = await requireAdmin(event);
  if (!admin.ok) {
    return { statusCode: admin.status || 403, headers, body: JSON.stringify({ error: admin.error }) };
  }

  try {
    if (action === 'health') {
      let firestoreOk = false;
      if (hasServiceAccount) {
        try {
          await fsGetDoc('site_config', 'maintenance');
          firestoreOk = true;
        } catch (_) {}
      }
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          ok: true,
          adminEmail: admin.email,
          serviceAccountConfigured: hasServiceAccount,
          firestoreAdminOk: firestoreOk,
          stripeConfigured: !!process.env.STRIPE_SECRET_KEY,
          stripeWebhookConfigured: !!process.env.STRIPE_WEBHOOK_SECRET,
          bingApiConfigured: !!process.env.BING_WEBMASTER_API_KEY,
          timestamp: new Date().toISOString(),
        }),
      };
    }

    if (!hasServiceAccount) {
      return {
        statusCode: 503,
        headers,
        body: JSON.stringify({
          error: 'FIREBASE_SERVICE_ACCOUNT is not configured in Netlify environment variables.',
          code: 'MISSING_SERVICE_ACCOUNT',
        }),
      };
    }

    if (action === 'list_users') {
      const rawUsers = await fsListCollection('users', 500);
      const now = Date.now();
      const sevenDaysMs = 7 * 86400 * 1000;
      const thirtyDaysMs = 30 * 86400 * 1000;

      const users = rawUsers.map((u) => {
        const activePremium = isUserCurrentlyPremium(u, now);
        const isExpiredPro = !!(u.isPremium && u.premiumUntil && new Date(u.premiumUntil).getTime() <= now);
        return { ...u, activePremium, isExpiredPro };
      });

      const activePro = users.filter((u) => u.activePremium).length;
      const expiredPro = users.filter((u) => u.isExpiredPro).length;
      const stripeActive = users.filter((u) => u.activePremium && u.stripeSubscriptionId).length;
      const new7d = users.filter((u) => u.createdAt && (now - new Date(u.createdAt).getTime()) <= sevenDaysMs).length;
      const new30d = users.filter((u) => u.createdAt && (now - new Date(u.createdAt).getTime()) <= thirtyDaysMs).length;
      const expiring7d = users.filter((u) => {
        if (!u.activePremium || !u.premiumUntil) return false;
        const diff = new Date(u.premiumUntil).getTime() - now;
        return diff > 0 && diff <= sevenDaysMs;
      }).length;

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          ok: true,
          users,
          stats: {
            total: users.length,
            activePro,
            expiredPro,
            free: users.length - activePro,
            stripeActive,
            mrrUsd: stripeActive * 10,
            new7d,
            new30d,
            expiring7d,
          },
        }),
      };
    }

    if (action === 'grant_premium') {
      const { userId, days } = body;
      if (!isValidDocId(userId)) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid userId' }) };
      const d = Number(days) || 0;
      let premiumUntil = null;
      if (d > 0) {
        const exp = new Date();
        exp.setDate(exp.getDate() + d);
        premiumUntil = exp.toISOString();
      }
      await fsPatchDoc('users', userId, {
        isPremium: true,
        premiumUntil,
        planType: d > 0 ? `admin_${d}d` : 'admin_lifetime',
        updatedAt: new Date().toISOString(),
      });
      await writeAuditLog('admin_grant_premium', admin.email, { userId, days: d, premiumUntil: premiumUntil || 'lifetime' });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, premiumUntil }) };
    }

    if (action === 'revoke_premium') {
      const { userId, cancelStripe } = body;
      if (!isValidDocId(userId)) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid userId' }) };
      const existing = await fsGetDoc('users', userId);
      let stripeCanceled = false;
      if (cancelStripe && stripe && existing && existing.stripeSubscriptionId) {
        try {
          await stripe.subscriptions.cancel(existing.stripeSubscriptionId);
          stripeCanceled = true;
        } catch (e) {
          console.warn('[AdminAPI] Stripe cancel warning:', e.message);
        }
      }
      await fsPatchDoc('users', userId, {
        isPremium: false,
        premiumUntil: null,
        subscriptionStatus: stripeCanceled ? 'canceled_by_admin' : 'revoked_by_admin',
        updatedAt: new Date().toISOString(),
      });
      await writeAuditLog('admin_revoke_premium', admin.email, { userId, stripeCanceled });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, stripeCanceled }) };
    }

    if (action === 'set_export_credit') {
      const { userId, grant } = body;
      if (!isValidDocId(userId)) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid userId' }) };
      await fsPatchDoc('users', userId, { hasExportCredit: !!grant, updatedAt: new Date().toISOString() });
      await writeAuditLog('admin_set_export_credit', admin.email, { userId, grant: !!grant });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
    }

    if (action === 'preregister_vip') {
      const cleanEmail = String(body.email || '').trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid email address' }) };
      }
      const d = Number(body.days) || 0;
      let premiumUntil = null;
      if (d > 0) {
        const exp = new Date();
        exp.setDate(exp.getDate() + d);
        premiumUntil = exp.toISOString();
      }
      // Indexed email lookup first (works beyond 3,000 users!), fallback to collection scan
      let existing = null;
      try {
        const matched = await fsQueryByField('users', 'email', cleanEmail, 5);
        existing = matched.find((u) => !u.preRegistered) || matched[0] || null;
      } catch (_) {
        const allUsers = await fsListCollection('users', 500);
        existing = allUsers.find((u) => (u.email || '').toLowerCase().trim() === cleanEmail) || null;
      }
      const targetId = existing ? existing.id : sanitizeEmailId(cleanEmail);
      const payload = {
        email: cleanEmail,
        isPremium: true,
        premiumUntil,
        planType: d > 0 ? `vip_${d}d` : 'vip_lifetime',
        preRegistered: !existing,
        updatedAt: new Date().toISOString(),
      };
      if (!existing) payload.createdAt = new Date().toISOString();

      await fsPatchDoc('users', targetId, payload);
      await writeAuditLog('admin_preregister_vip', admin.email, { email: cleanEmail, targetId, updatedExisting: !!existing, days: d });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, targetId, updatedExisting: !!existing, premiumUntil }) };
    }

    if (action === 'toggle_ban') {
      const { userId, banned } = body;
      if (!isValidDocId(userId)) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid userId' }) };
      if (userId === admin.uid) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Cannot ban your own admin account' }) };
      }
      await fsPatchDoc('users', userId, { banned: !!banned, updatedAt: new Date().toISOString() });
      const authRes = await authSetDisabled(userId, !!banned);
      await writeAuditLog(banned ? 'admin_ban_user' : 'admin_unban_user', admin.email, { userId, authUpdated: authRes.ok });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, authUpdated: authRes.ok }) };
    }

    if (action === 'delete_user') {
      const { userId, cancelStripe } = body;
      if (!isValidDocId(userId)) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid userId' }) };
      if (userId === admin.uid) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Cannot delete your own admin account' }) };
      }
      const existing = await fsGetDoc('users', userId);
      let stripeCanceled = false;
      if (cancelStripe !== false && stripe && existing && existing.stripeSubscriptionId) {
        try {
          await stripe.subscriptions.cancel(existing.stripeSubscriptionId);
          stripeCanceled = true;
        } catch (_) {}
      }
      const authDel = await authDeleteUser(userId);
      await fsDeleteDoc('users', userId);
      await writeAuditLog('admin_delete_user', admin.email, {
        userId,
        email: existing ? existing.email : '',
        authDeleted: authDel.ok,
        stripeCanceled,
      });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, authDeleted: authDel.ok, stripeCanceled }) };
    }

    if (action === 'list_newsletter') {
      const subs = await fsListCollection('newsletter', 500);
      subs.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, subscribers: subs }) };
    }

    if (action === 'delete_newsletter') {
      const { subId } = body;
      if (!isValidDocId(subId)) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid subId' }) };
      await fsDeleteDoc('newsletter', subId);
      await writeAuditLog('admin_delete_newsletter', admin.email, { subId });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
    }

    if (action === 'set_maintenance') {
      const payload = {
        enabled: !!body.enabled,
        messageEn: String(body.messageEn || 'Scheduled maintenance in progress. We will be right back!').slice(0, 400),
        messageFr: String(body.messageFr || 'Maintenance planifiée en cours. Nous revenons très vite !').slice(0, 400),
        updatedAt: new Date().toISOString(),
        updatedBy: admin.email,
      };
      await fsPatchDoc('site_config', 'maintenance', payload);
      await writeAuditLog('admin_set_maintenance', admin.email, { enabled: payload.enabled });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, maintenance: payload }) };
    }

    if (action === 'list_audit_logs') {
      const logs = await fsListCollection('audit_logs', 150);
      logs.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, logs: logs.slice(0, 100) }) };
    }

    if (action === 'get_analytics') {
      const days = Math.min(90, Math.max(1, parseInt(body.days, 10) || 30));
      let rawDocs = [];
      try {
        rawDocs = await fsListCollection('analytics_daily', 120);
      } catch (_) {}

      const cutoffDate = new Date(Date.now() - (days - 1) * 86400 * 1000).toISOString().slice(0, 10);
      const todayStr = new Date().toISOString().slice(0, 10);
      const filtered = rawDocs
        .filter((d) => d && (d.date || d.id) >= cutoffDate)
        .sort((a, b) => String(a.date || a.id).localeCompare(String(b.date || b.id)));

      const mergeMap = (target, src) => {
        if (!src || typeof src !== 'object') return;
        for (const [k, v] of Object.entries(src)) {
          const n = Number(v) || 0;
          if (n > 0) target[k] = (target[k] || 0) + n;
        }
      };

      const totals = { visits: 0, sessions: 0, todayVisits: 0, todaySessions: 0 };
      const funnel = {};
      const studios = {};
      const studioExports = {};
      const studioPaywalls = {};
      const countries = {};
      const referrers = {};
      const devices = {};
      const pages = {};
      const dailySeries = [];

      for (const d of filtered) {
        const dt = d.date || d.id;
        const v = Number(d.visits) || 0;
        const s = Number(d.sessions) || 0;
        totals.visits += v;
        totals.sessions += s;
        if (dt === todayStr) {
          totals.todayVisits += v;
          totals.todaySessions += s;
        }
        mergeMap(funnel, d.funnel);
        mergeMap(studios, d.studios);
        mergeMap(studioExports, d.studio_exports);
        mergeMap(studioPaywalls, d.studio_paywalls);
        mergeMap(countries, d.countries);
        mergeMap(referrers, d.referrers);
        mergeMap(devices, d.devices);
        mergeMap(pages, d.pages);
        dailySeries.push({
          date: dt,
          visits: v,
          sessions: s,
          studiosOpened: Number(d.funnel && d.funnel.studio_open) || 0,
          exports: Number(d.funnel && d.funnel.export_click) || 0,
          paywalls: Number(d.funnel && d.funnel.paywall_shown) || 0,
        });
      }

      const toSortedList = (mapObj, limit = 15) =>
        Object.entries(mapObj)
          .map(([key, count]) => ({ key, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, limit);

      let clarityId = '';
      try {
        const cfg = await fsGetDoc('site_config', 'analytics');
        if (cfg && typeof cfg.clarityId === 'string') clarityId = cfg.clarityId.trim();
      } catch (_) {}

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          ok: true,
          days,
          totals,
          funnel: {
            page_view: funnel.page_view || totals.visits,
            studio_open: funnel.studio_open || 0,
            export_click: funnel.export_click || 0,
            auth_prompt: funnel.auth_prompt || 0,
            signup: funnel.signup || 0,
            paywall_shown: funnel.paywall_shown || 0,
            checkout_start: funnel.checkout_start || 0,
            purchase: funnel.purchase || 0,
          },
          topStudios: toSortedList(studios, 28).map((item) => ({
            ...item,
            exports: studioExports[item.key] || 0,
            paywalls: studioPaywalls[item.key] || 0,
          })),
          topCountries: toSortedList(countries, 15),
          topReferrers: toSortedList(referrers, 12),
          topPages: toSortedList(pages, 15),
          devices: { mobile: devices.mobile || 0, desktop: devices.desktop || 0 },
          dailySeries,
          clarityId,
        }),
      };
    }

    if (action === 'set_analytics_config') {
      const clarityId = String(body.clarityId || '').trim();
      if (clarityId && !/^[a-zA-Z0-9_-]{6,24}$/.test(clarityId)) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid Microsoft Clarity Project ID format (6-24 alphanumeric chars).' }) };
      }
      await fsPatchDoc('site_config', 'analytics', {
        clarityId,
        updatedAt: new Date().toISOString(),
        updatedBy: admin.email,
      });
      await writeAuditLog('admin_set_analytics_config', admin.email, { clarityId: clarityId || '(disabled)' });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, clarityId }) };
    }

    return { statusCode: 400, headers, body: JSON.stringify({ error: `Unknown action: ${action}` }) };
  } catch (err) {
    console.error(`[AdminAPI:${action}] Fatal:`, err.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Admin action failed on server' }) };
  }
};
