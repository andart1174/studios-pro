/**
 * Studios-Pro Unified Analytics, First-Party Funnel Beacon, Microsoft Clarity & Consent Mode v2
 * ==============================================================================================
 * - Privacy-first cookieless first-party beacon (`/.netlify/functions/track`) -> 0 cookies, 0 PII,
 *   ad-blocker resistant, powers the live Admin v2.0 Traffic & Conversion Funnel dashboard!
 * - Auto-loads Microsoft Clarity when a Project ID is configured in Admin v2.0 (respecting Consent)
 * - Initializes Google Consent Mode v2 with privacy-first defaults ('denied') for GA4 + Google Ads
 * - Exposes window.spTrackEvent(name, params), window.spTrackFunnel(ev, extra) & window.spOpenConsentSettings()
 */
(function () {
  'use strict';
  if (window.__spAnalyticsLoaded) return;
  window.__spAnalyticsLoaded = true;

  var GA4_ID = 'G-PG01CWHZDF';
  var ADS_ID = 'AW-18273639003';
  var STORAGE_KEY = 'sp_consent_v2';
  var TRACK_ENDPOINT = '/.netlify/functions/track';
  var CLARITY_CACHE_KEY = 'sp_clarity_cfg_v1';

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  var saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch (_) {}

  var initialGranted = saved === 'granted';

  // 1. Set Google Consent Mode v2 defaults BEFORE loading gtag.js
  gtag('consent', 'default', {
    ad_storage: initialGranted ? 'granted' : 'denied',
    ad_user_data: initialGranted ? 'granted' : 'denied',
    ad_personalization: initialGranted ? 'granted' : 'denied',
    analytics_storage: initialGranted ? 'granted' : 'denied',
    functionality_storage: 'granted',
    security_storage: 'granted',
    wait_for_update: 500
  });

  gtag('js', new Date());
  gtag('config', GA4_ID, { anonymize_ip: true, cookie_flags: 'SameSite=Lax;Secure' });
  gtag('config', ADS_ID);

  // 2. Load gtag.js asynchronously (avoid duplicate script tags)
  if (!document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA4_ID;
    document.head.appendChild(s);
  }

  // 3. First-Party Cookieless Traffic & Funnel Telemetry (0 cookies, 0 PII, ad-block resistant!)
  function detectDeviceType() {
    var ua = (navigator.userAgent || '').toLowerCase();
    if (/mobile|android|iphone|ipad|ipod/i.test(ua) || (window.innerWidth && window.innerWidth <= 820)) {
      return 'mobile';
    }
    return 'desktop';
  }

  function sendFirstPartyBeacon(payload) {
    try {
      // Skip localhost dev noise unless explicitly testing
      var host = window.location.hostname || '';
      if (host === 'localhost' || host === '127.0.0.1') return;
      var body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon(TRACK_ENDPOINT, blob)) return;
      }
      fetch(TRACK_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body,
        keepalive: true
      }).catch(function () {});
    } catch (_) {}
  }

  window.spTrackFunnel = function (ev, extra) {
    if (!ev) return;
    var payload = {
      ev: String(ev),
      page: window.location.pathname || '/',
      device: detectDeviceType()
    };
    if (extra && typeof extra === 'object') {
      if (extra.studio) payload.studio = String(extra.studio);
      if (extra.ref) payload.ref = String(extra.ref);
      if (extra.isNewSession) payload.isNewSession = true;
    }
    sendFirstPartyBeacon(payload);
  };

  // Record 1 clean top-level page_view (and standalone /apps/<studio>/ studio_open!)
  (function recordInitialVisit() {
    if (window.self !== window.top) return; // Avoid double-counting embedded studio iframes (host tracks studio_open)
    var isNewSession = false;
    try {
      if (!sessionStorage.getItem('sp_sess_v1')) {
        sessionStorage.setItem('sp_sess_v1', '1');
        isNewSession = true;
      }
    } catch (_) { isNewSession = true; }

    var path = window.location.pathname || '/';
    sendFirstPartyBeacon({
      ev: 'page_view',
      page: path,
      ref: document.referrer || '',
      device: detectDeviceType(),
      isNewSession: isNewSession
    });

    // If user landed directly on /apps/<studio>/ from Google or a direct link, count studio_open too!
    var m = path.match(/^\/apps\/([a-z0-9_-]+)/i);
    if (m && m[1]) {
      sendFirstPartyBeacon({
        ev: 'studio_open',
        studio: m[1].toLowerCase(),
        page: path,
        device: detectDeviceType()
      });
    }
  })();

  // 4. Microsoft Clarity Dynamic Loader (1-click Project ID configured in Admin v2.0!)
  function bootClarity(clarityId) {
    if (!clarityId || !/^[a-zA-Z0-9_-]{6,24}$/.test(clarityId)) return;
    if (window.self !== window.top) return; // Only attach on top-level window (never double-load inside iframes)
    if (window.__spClarityBooted) return;
    window.__spClarityBooted = true;
    try {
      (function (c, l, a, r, i, t, y) {
        c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
        t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
        y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
      })(window, document, 'clarity', 'script', clarityId);
      if (typeof window.clarity === 'function') {
        window.clarity('consent', initialGranted);
      }
    } catch (_) {}
  }

  (function loadClarityConfig() {
    if (window.self !== window.top) return;
    var host = window.location.hostname || '';
    if (host === 'localhost' || host === '127.0.0.1') return;

    // Fast session cache (avoids redundant GETs across internal navigations)
    try {
      var raw = sessionStorage.getItem(CLARITY_CACHE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && (Date.now() - (parsed.ts || 0)) < 30 * 60 * 1000) {
          if (parsed.clarityId) bootClarity(parsed.clarityId);
          return;
        }
      }
    } catch (_) {}

    fetch(TRACK_ENDPOINT + '?config=1')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (cfg) {
        var cid = (cfg && typeof cfg.clarityId === 'string') ? cfg.clarityId.trim() : '';
        try { sessionStorage.setItem(CLARITY_CACHE_KEY, JSON.stringify({ clarityId: cid, ts: Date.now() })); } catch (_) {}
        if (cid) bootClarity(cid);
      })
      .catch(function () {});
  })();

  function applyConsent(choice) {
    var granted = choice === 'granted';
    var val = granted ? 'granted' : 'denied';
    try { localStorage.setItem(STORAGE_KEY, val); } catch (_) {}
    gtag('consent', 'update', {
      ad_storage: val,
      ad_user_data: val,
      ad_personalization: val,
      analytics_storage: val
    });
    try {
      if (typeof window.clarity === 'function') window.clarity('consent', granted);
    } catch (_) {}
    var bar = document.getElementById('sp-consent-banner');
    if (bar) bar.remove();
  }

  window.spTrackEvent = function (eventName, params) {
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', String(eventName), params || {});
      }
    } catch (_) {}
  };

  function detectFr() {
    var docLang = (document.documentElement.lang || '').toLowerCase();
    if (docLang.startsWith('fr')) return true;
    if (window.location.pathname.startsWith('/fr')) return true;
    try {
      var pref = localStorage.getItem('sp_lang');
      if (pref === 'fr') return true;
      if (pref === 'en') return false;
    } catch (_) {}
    return (navigator.language || '').toLowerCase().startsWith('fr');
  }

  function renderConsentBanner() {
    if (window.self !== window.top) return;
    if (document.getElementById('sp-consent-banner')) return;

    var isFr = detectFr();
    var bar = document.createElement('div');
    bar.id = 'sp-consent-banner';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', isFr ? 'Préférences de confidentialité' : 'Privacy preferences');
    bar.style.cssText = [
      'position:fixed', 'left:16px', 'right:16px', 'bottom:16px', 'z-index:25000',
      'max-width:440px', 'margin-left:auto', 'padding:12px 15px', 'border-radius:14px',
      'background:rgba(15,23,42,0.96)', 'backdrop-filter:blur(12px)',
      'border:1px solid rgba(56,189,248,0.28)', 'box-shadow:0 12px 34px rgba(0,0,0,0.5)',
      'color:#e2e8f0', 'font-family:system-ui,-apple-system,sans-serif', 'font-size:12.5px',
      'display:flex', 'flex-wrap:wrap', 'align-items:center', 'justify-content:space-between', 'gap:10px'
    ].join(';');

    var text = document.createElement('div');
    text.style.cssText = 'flex:1 1 320px;line-height:1.45;';
    text.textContent = isFr
      ? 'Vos fichiers 3D restent 100 % locaux. Nous utilisons des cookies de mesure anonymisés pour améliorer Studios-Pro. '
      : 'Your 3D files stay 100% local in your browser. We use privacy-friendly analytics cookies to improve Studios-Pro. ';

    var link = document.createElement('a');
    link.href = isFr ? '/privacy.html?lang=fr' : '/privacy.html';
    link.textContent = isFr ? 'Confidentialité' : 'Privacy Policy';
    link.style.cssText = 'color:#38bdf8;text-decoration:underline;font-weight:600;';
    text.appendChild(link);

    var btns = document.createElement('div');
    btns.style.cssText = 'display:flex;gap:8px;flex-shrink:0;';

    var btnDecline = document.createElement('button');
    btnDecline.type = 'button';
    btnDecline.textContent = isFr ? 'Essentiel uniquement' : 'Essential Only';
    btnDecline.style.cssText = 'padding:7px 12px;border-radius:9px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:#cbd5e1;font-size:12px;font-weight:600;cursor:pointer;';
    btnDecline.onclick = function () { applyConsent('denied'); };

    var btnAccept = document.createElement('button');
    btnAccept.type = 'button';
    btnAccept.textContent = isFr ? 'Accepter' : 'Accept All';
    btnAccept.style.cssText = 'padding:7px 14px;border-radius:9px;border:none;background:linear-gradient(135deg,#06b6d4,#3b82f6);color:#020617;font-size:12px;font-weight:800;cursor:pointer;';
    btnAccept.onclick = function () { applyConsent('granted'); };

    btns.appendChild(btnDecline);
    btns.appendChild(btnAccept);
    bar.appendChild(text);
    bar.appendChild(btns);
    document.body.appendChild(bar);
  }

  window.spOpenConsentSettings = function () {
    renderConsentBanner();
  };

  if (saved !== 'granted' && saved !== 'denied') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', renderConsentBanner, { once: true });
    } else {
      renderConsentBanner();
    }
  }
})();
