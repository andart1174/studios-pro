/**
 * Studios-Pro Host Bridge for Avatar 3D Studio
 * --------------------------------------------------------------------
 *  - Back Button (`CLOSE_STUDIO` -> parent App.jsx, hidden in ?embed=true)
 *  - Bilingual Language Sync (`?lang=en|fr` + `SET_LANGUAGE` postMessage)
 *  - Unified Studios-Pro Paywall & Free Trial Quota (`TRIGGER_PAYMENT_MODAL` -> `EXPORT_ALLOWED` / `EXPORT_BLOCKED` -> `EXPORT_COMPLETED`)
 *  - Clean Standalone Fallback Modal if opened directly outside the Studios-Pro iframe
 *  - Zero duplicate cloning of multi-MB AR / Peinture binary payloads
 */
(function () {
  const STUDIO_REF = 'avatar-3d-studio';
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('studios_pro_channel') : null;
  const urlParams = new URLSearchParams(window.location.search);
  const isEmbedMode = urlParams.get('embed') === 'true';

  let isAllowed = false;
  let isPremiumUser = false;
  let hasFirstPartyHost = false;
  let hostProbeDone = (window.self === window.top);
  let pendingAction = null;
  let msgSeq = 0;
  let _exportInFlight = false;
  window.isPremiumUser = false;

  function postToHost(msg) {
    const envelope = {
      ...msg,
      _msgId: `${STUDIO_REF}_${Date.now()}_${++msgSeq}`
    };
    const inIframe = (window.parent && window.parent !== window);
    // Never duplicate multi-MB binary payloads over BOTH BroadcastChannel AND parent.postMessage!
    if (inIframe && msg && (msg.type === 'OPEN_AR_VIEWER' || msg.type === 'OPEN_PAINTER_WITH_FILE')) {
      try { window.parent.postMessage(envelope, '*'); } catch (_) {}
      return;
    }
    if (channel) {
      try { channel.postMessage(envelope); } catch (_) {}
    }
    if (inIframe) {
      try { window.parent.postMessage(envelope, '*'); } catch (_) {}
    }
  }
  window.studiosProPostToHost = postToHost;

  // Probe parent Studios-Pro host for user status (Premium / Admin / Guest)
  postToHost({ type: 'GET_USER_STATUS' });
  if (window.self !== window.top) {
    setTimeout(() => { hostProbeDone = true; }, 650);
  }

  function runExportWithConsumption(act, isStandaloneFree = false) {
    if (typeof act !== 'function') return;
    if (_exportInFlight) return;
    _exportInFlight = true;
    Promise.resolve()
      .then(() => act())
      .then((result) => {
        if (result !== false && !isPremiumUser && !window.isPremiumUser) {
          if (isStandaloneFree) {
            try {
              const used = parseInt(localStorage.getItem('freeExportsUsed') || '0', 10) + 1;
              localStorage.setItem('freeExportsUsed', String(used));
            } catch (_) {}
          } else {
            postToHost({ type: 'EXPORT_COMPLETED' });
          }
          isAllowed = false;
        }
      })
      .catch((err) => {
        console.error('[AvatarBridge] Export action failed (credit not consumed):', err);
      })
      .finally(() => {
        if (!isPremiumUser && !window.isPremiumUser) isAllowed = false;
        _exportInFlight = false;
      });
  }

  function handleHostMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'EXPORT_ALLOWED') {
      hasFirstPartyHost = true;
      hostProbeDone = true;
      isAllowed = true;
      isPremiumUser = !!(msg.payload && msg.payload.isPremium);
      window.isPremiumUser = isPremiumUser;
      const modal = document.getElementById('local-payment-modal');
      if (modal) modal.style.display = 'none';

      if (typeof pendingAction === 'function') {
        const act = pendingAction;
        pendingAction = null;
        runExportWithConsumption(act, false);
      }
    } else if (msg.type === 'EXPORT_BLOCKED') {
      hasFirstPartyHost = true;
      hostProbeDone = true;
      pendingAction = null;
      isAllowed = false;
    } else if (msg.type === 'USER_STATUS_RESPONSE' || msg.type === 'USER_STATUS_CHANGED') {
      hasFirstPartyHost = true;
      hostProbeDone = true;
      isPremiumUser = !!(msg.payload && msg.payload.isPremium);
      window.isPremiumUser = isPremiumUser;
    } else if (msg.type === 'SET_LANGUAGE') {
      const nextLang = (msg.payload && msg.payload.lang) || msg.lang;
      if (nextLang === 'fr' || nextLang === 'en') {
        hasFirstPartyHost = true;
        if (typeof window.setAvatarStudioLang === 'function') window.setAvatarStudioLang(nextLang);
      }
    }
  }

  if (channel) {
    channel.onmessage = (e) => { if (e && e.data) handleHostMessage(e.data); };
  }
  window.addEventListener('message', (e) => {
    if (e.origin !== window.location.origin && window.location.origin !== 'null') return;
    if (e && e.data) handleHostMessage(e.data);
  });

  function runStandaloneFallback(actionCallback, forcePremium) {
    // Option A Strict Anti-Bypass: NEVER grant anonymous localStorage free exports in standalone/Incognito!
    // Always guide standalone visitors to sign in / upgrade through Studios-Pro host.
    pendingAction = null;
    const modal = document.getElementById('local-payment-modal');
    if (modal) modal.style.display = 'flex';
    else window.open('https://studios-pro.com/?ref=' + STUDIO_REF + (forcePremium ? '&upgrade=pro' : ''), '_blank', 'noopener');
  }

  window.triggerStudiosProPaywall = function (actionCallback, forcePremium = false, meta = null) {
    if (_exportInFlight) return;
    if (isAllowed || isPremiumUser || window.isPremiumUser) {
      if (typeof actionCallback === 'function') {
        runExportWithConsumption(actionCallback, false);
      }
      return;
    }

    pendingAction = actionCallback;
    const inIframe = (window.self !== window.top);
    if (inIframe && (hasFirstPartyHost || !hostProbeDone)) {
      const payload = {
        ref: STUDIO_REF,
        forcePremium: !!forcePremium
      };
      if (meta && typeof meta === 'object') {
        if (meta.format) payload.format = String(meta.format);
        if (meta.previewImage) payload.previewImage = meta.previewImage;
        if (meta.previewLabel) payload.previewLabel = meta.previewLabel;
      }
      postToHost({
        type: 'TRIGGER_PAYMENT_MODAL',
        payload
      });
      if (!hasFirstPartyHost) {
        setTimeout(() => {
          if (!hasFirstPartyHost && typeof pendingAction === 'function') {
            const act = pendingAction;
            pendingAction = null;
            runStandaloneFallback(act, forcePremium);
          }
        }, 700);
      }
    } else {
      runStandaloneFallback(actionCallback, forcePremium);
    }
  };

  function wireDomBindings() {
    // 1. Back to Studios-Pro button (hidden in ?embed=true mode)
    const backBtn = document.getElementById('back-btn');
    if (backBtn) {
      if (isEmbedMode) backBtn.style.display = 'none';
      backBtn.onclick = (e) => {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        postToHost({ type: 'CLOSE_STUDIO' });
        if (window.self === window.top) {
          window.location.href = '/';
        }
      };
    }

    // 2. Local standalone fallback modal buttons
    const localModal = document.getElementById('local-payment-modal');
    const closeLocalBtn = document.getElementById('close-local-pricing-modal');
    const cancelLocalBtn = document.getElementById('btn-local-cancel-pay');
    const upgradeProBtn = document.getElementById('btn-local-upgrade-pro');
    const hideModal = () => { if (localModal) localModal.style.display = 'none'; pendingAction = null; };
    if (closeLocalBtn) closeLocalBtn.onclick = hideModal;
    if (cancelLocalBtn) cancelLocalBtn.onclick = hideModal;
    if (localModal) localModal.addEventListener('click', (e) => { if (e.target === localModal) hideModal(); });
    if (upgradeProBtn) {
      upgradeProBtn.onclick = () => {
        postToHost({ type: 'START_STRIPE_PAYMENT', payload: { type: 'premium', ref: STUDIO_REF } });
        if (window.self === window.top || !hasFirstPartyHost) {
          window.open('https://studios-pro.com/?ref=' + STUDIO_REF + '&upgrade=pro', '_blank', 'noopener');
        }
      };
    }

    // 3. Apply initial ?lang=fr|en URL query param once studio initializes
    const qLang = (urlParams.get('lang') || '').toLowerCase();
    if ((qLang === 'fr' || qLang === 'en') && typeof window.setAvatarStudioLang === 'function') {
      window.setAvatarStudioLang(qLang);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireDomBindings);
  } else {
    wireDomBindings();
  }
})();
