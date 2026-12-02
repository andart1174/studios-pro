(function() {
    const STUDIO_REF = 'filament-painting-studio';
    const channel = new BroadcastChannel('studios_pro_channel');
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
        // Never duplicate multi-MB OPEN_AR_VIEWER payloads over BOTH BroadcastChannel AND parent.postMessage!
        if (inIframe && msg && msg.type === 'OPEN_AR_VIEWER') {
            try { window.parent.postMessage(envelope, '*'); } catch (e) {}
            return;
        }
        try { channel.postMessage(envelope); } catch (e) {}
        if (inIframe) {
            try { window.parent.postMessage(envelope, '*'); } catch (e) {}
        }
    }
    window.studiosProPostToHost = postToHost;

    // Request status from parent Studios-Pro site; if third-party iframe doesn't reply in 600ms, fall back to standalone mode
    postToHost({ type: 'GET_USER_STATUS' });
    if (window.self !== window.top) {
        setTimeout(() => { hostProbeDone = true; }, 600);
    }

    function runExportWithConsumption(act, isStandaloneFree = false) {
        if (typeof act !== 'function') return;
        if (_exportInFlight) return;
        _exportInFlight = true;
        Promise.resolve()
            .then(() => act())
            .then((result) => {
                // Only consume an export credit AFTER the export actually succeeds (result !== false)
                if (result !== false && !isPremiumUser && !window.isPremiumUser) {
                    if (isStandaloneFree) {
                        const used = parseInt(localStorage.getItem('freeExportsUsed') || '0', 10) + 1;
                        localStorage.setItem('freeExportsUsed', String(used));
                        const remaining = Math.max(0, 5 - used);
                        if (typeof showToast === 'function') {
                            showToast((typeof currentLang !== 'undefined' && currentLang === 'fr')
                                ? `Export réussi ! (${remaining} export(s) gratuit(s) restant(s))`
                                : `Export complete! (${remaining} free export(s) remaining)`);
                        }
                    } else {
                        postToHost({ type: 'EXPORT_COMPLETED' });
                    }
                    isAllowed = false;
                }
            })
            .catch((err) => {
                console.error('[Bridge] Export action failed (credit not consumed):', err);
            })
            .finally(() => {
                // Always clear single-use allowance flag so a failed export can never bypass quota later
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
        } else if (msg.type === 'USER_STATUS_RESPONSE' || msg.type === 'USER_STATUS_CHANGED') {
            hasFirstPartyHost = true;
            hostProbeDone = true;
            isPremiumUser = !!(msg.payload && msg.payload.isPremium);
            window.isPremiumUser = isPremiumUser;
        } else if (msg.type === 'SET_LANGUAGE' && msg.payload && (msg.payload.lang === 'fr' || msg.payload.lang === 'en')) {
            hasFirstPartyHost = true;
            if (typeof window.setLang === 'function') window.setLang(msg.payload.lang);
        }
    }

    channel.onmessage = function(e) {
        if (e && e.data) handleHostMessage(e.data);
    };
    window.addEventListener('message', function(e) {
        if (e.origin !== window.location.origin) return;
        if (e && e.data) handleHostMessage(e.data);
    });

    // Back button handling (hidden cleanly in ?embed=true mode)
    const backBtn = document.getElementById('back-btn');
    if (backBtn) {
        if (isEmbedMode) {
            backBtn.style.display = 'none';
        }
        backBtn.onclick = function(e) {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            postToHost({ type: 'CLOSE_STUDIO' });
            if (window.self === window.top) {
                window.location.href = '/';
            }
        };
    }

    // Local fallback modal handlers
    const localModal = document.getElementById('local-payment-modal');
    const closeLocalBtn = document.getElementById('close-local-pricing-modal');
    const startFreeBtn = document.getElementById('btn-local-start-free');
    const upgradeProBtn = document.getElementById('btn-local-upgrade-pro');

    if (closeLocalBtn) {
        closeLocalBtn.onclick = () => { if (localModal) localModal.style.display = 'none'; pendingAction = null; };
    }
    if (startFreeBtn) {
        startFreeBtn.onclick = () => { if (localModal) localModal.style.display = 'none'; pendingAction = null; };
    }
    if (localModal) {
        localModal.addEventListener('click', (e) => {
            if (e.target === localModal) { localModal.style.display = 'none'; pendingAction = null; }
        });
    }
    if (upgradeProBtn) {
        upgradeProBtn.onclick = () => {
            postToHost({
                type: 'START_STRIPE_PAYMENT',
                payload: { type: 'premium', ref: STUDIO_REF }
            });
            if (window.self === window.top || !hasFirstPartyHost) {
                window.open('https://studios-pro.com/?ref=' + STUDIO_REF + '&upgrade=pro', '_blank', 'noopener');
            }
        };
    }

    function runStandaloneFallback(actionCallback, forcePremium) {
        if (!forcePremium) {
            const used = parseInt(localStorage.getItem('freeExportsUsed') || '0', 10);
            if (used < 5) {
                isAllowed = true;
                pendingAction = null;
                runExportWithConsumption(actionCallback, true);
                return;
            }
        }
        if (localModal) localModal.style.display = 'flex';
    }

    window.triggerStudiosProPaywall = function(actionCallback, forcePremium) {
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
            postToHost({
                type: 'TRIGGER_PAYMENT_MODAL',
                payload: { ref: STUDIO_REF, forcePremium: !!forcePremium }
            });
            // If third-party iframe host never answers within 650ms, fall back cleanly to standalone allowance!
            if (!hasFirstPartyHost) {
                setTimeout(() => {
                    if (!hasFirstPartyHost && typeof pendingAction === 'function') {
                        const act = pendingAction;
                        pendingAction = null;
                        runStandaloneFallback(act, forcePremium);
                    }
                }, 650);
            }
        } else {
            runStandaloneFallback(actionCallback, forcePremium);
        }
    };

    // Paywalled PRODUCTION exports ONLY:
    // (.3mf, .stl, Split ZIP, Mural ZIP, LED Lightbox, Publishing Pack, 4K Model-Only PNG, 4K Studio Mockup, Recipe Card PNG, Standalone HTML 3D, Slicer Script)
    // Utility actions remain 100% FREE: Save .spfp, TD Calibration Wedge STL, Watermarked Share Snapshot, AR Preview, Spool Rack Backup!
    const wrapPaywalled = (fnName) => {
        const orig = window[fnName];
        if (typeof orig === 'function') {
            window[fnName] = function(...args) {
                window.triggerStudiosProPaywall(() => orig.apply(this, args));
            };
        }
    };

    wrapPaywalled('executeExport');
    wrapPaywalled('downloadRecipeCardPNG');
    wrapPaywalled('downloadModelOnlyPNG');
    wrapPaywalled('downloadStudioMockupPNG');
    wrapPaywalled('downloadStandaloneHTML3D');
    wrapPaywalled('downloadSlicerGcodeScript');
    wrapPaywalled('copySlicerGcodeScript');
    // Note: executeExport('led_box') & executeExport('creator_pack') are already gated via wrapPaywalled('executeExport').
    // Calling internal helpers avoids _exportInFlight re-entry deadlock!
    wrapPaywalled('exportLedLightboxHousing');
    wrapPaywalled('exportMakerWorldPublishingPack');

    // Anchor download interceptor (respects dataset.bypassed for free utilities & post-paywall downloads)
    const origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() {
        if (this.download && this.href && !this.dataset.bypassed) {
            if (!isPremiumUser && !window.isPremiumUser && !isAllowed) {
                const selfAnchor = this;
                window.triggerStudiosProPaywall(() => {
                    selfAnchor.dataset.bypassed = 'true';
                    selfAnchor.click();
                    setTimeout(() => delete selfAnchor.dataset.bypassed, 1000);
                });
                return;
            }
        }
        return origAnchorClick.apply(this, arguments);
    };

    // Close mobile Tools drawer on outside click or Escape key
    document.addEventListener('click', (e) => {
        const menu = document.getElementById('mobile-more-menu');
        if (!menu || !menu.classList.contains('open')) return;
        if (!menu.contains(e.target) && !(e.target && e.target.closest && e.target.closest('#btn-mobile-more-tools'))) {
            menu.classList.remove('open');
        }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const menu = document.getElementById('mobile-more-menu');
            if (menu) menu.classList.remove('open');
        }
    });
})();
