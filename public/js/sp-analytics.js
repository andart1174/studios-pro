/**
 * Studios-Pro Unified Analytics & GDPR / Quebec Law 25 Consent Mode v2 Loader
 * ============================================================================
 * - Initializes Google Consent Mode v2 with privacy-first defaults ('denied')
 * - Loads GA4 (G-PG01CWHZDF) & Google Ads (AW-18273639003) asynchronously
 * - Displays an unobtrusive bilingual EN/FR cookie consent bar on top-level pages only
 * - Exposes window.spTrackEvent(name, params) & window.spOpenConsentSettings()
 */
(function () {
  'use strict';
  if (window.__spAnalyticsLoaded) return;
  window.__spAnalyticsLoaded = true;

  var GA4_ID = 'G-PG01CWHZDF';
  var ADS_ID = 'AW-18273639003';
  var STORAGE_KEY = 'sp_consent_v2';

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

  function applyConsent(choice) {
    var val = choice === 'granted' ? 'granted' : 'denied';
    try { localStorage.setItem(STORAGE_KEY, val); } catch (_) {}
    gtag('consent', 'update', {
      ad_storage: val,
      ad_user_data: val,
      ad_personalization: val,
      analytics_storage: val
    });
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
    // Never show cookie banner inside embedded iframes or if already decided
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
