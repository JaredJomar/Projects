// ==UserScript==
// @name         Outlook Smart Email Filter Manager
// @namespace    http://tampermonkey.net/
// @version      0.0.5
// @description  Manage Outlook Web App email filters with a popup. Features:
//               - Press F2 to open filter selection
//               - Left/Right arrows to navigate between emails
//               - Automatic filter application with robust retry
//               - Account switcher (Alt+S)
// @author       JJJ
// @match        https://outlook.office.com/mail/*
// @match        https://outlook.live.com/mail/*
// @match        https://outlook.cloud.microsoft/mail/*
// @match        https://outlook.live.com/mail/?login_hint=*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=office.com
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    // =====================================
    // Constants
    // =====================================
    const STORAGE_KEY = "outlookFilter";
    const MAX_RETRIES = 5;
    const OBSERVE_TIMEOUT = 30000;
    const FILTER_COOLDOWN = 2000;
    const POLL_INTERVAL = 150;
    const POLL_TIMEOUT = 4000;
    const FILTER_ITEM = '[role="menuitemradio"][name="viewFilter"]';
    const MENU = '[role="menu"]';
    const SVG_NS = "http://www.w3.org/2000/svg";

    // =====================================
    // SVG icon builder -- createElementNS only, zero HTML strings
    // Outlook Trusted Types blocks innerHTML AND DOMParser for HTML.
    // SVG namespace elements are exempt.
    // =====================================
    function mksvg(w, h, ...paths) {
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("width", w);
        svg.setAttribute("height", h);
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");
        paths.forEach(([tag, attrs]) => {
            const el = document.createElementNS(SVG_NS, tag);
            Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
            svg.appendChild(el);
        });
        return svg;
    }

    function cloneIcon(builder) { return builder(); }

    const ICONS = {
        filter: () => mksvg(15, 15,
            ["path", { d: "M4 6h16M7 12h10M10 18h4" }]
        ),
        x: () => mksvg(15, 15,
            ["path", { d: "M18 6L6 18M6 6l12 12" }]
        ),
        check: () => mksvg(13, 13,
            ["circle", { cx: "12", cy: "12", r: "10" }],
            ["path", { d: "m9 12 2 2 4-4" }]
        ),
        alert: () => mksvg(13, 13,
            ["circle", { cx: "12", cy: "12", r: "10" }],
            ["line", { x1: "12", y1: "8", x2: "12", y2: "12" }],
            ["line", { x1: "12", y1: "16", x2: "12.01", y2: "16" }]
        ),
        loader: () => mksvg(13, 13,
            ["path", { d: "M21 12a9 9 0 1 1-6.219-8.56" }]
        ),
        mail: () => mksvg(15, 15,
            ["rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }],
            ["path", { d: "m3 7 9 6 9-6" }]
        ),
        inbox: () => mksvg(15, 15,
            ["path", { d: "M22 12h-6l-2 3h-4l-2-3H2" }],
            ["path", { d: "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" }]
        ),
        flag: () => mksvg(15, 15,
            ["path", { d: "M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" }],
            ["line", { x1: "4", y1: "22", x2: "4", y2: "15" }]
        ),
        user: () => mksvg(15, 15,
            ["path", { d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" }],
            ["circle", { cx: "12", cy: "7", r: "4" }]
        ),
        clip: () => mksvg(15, 15,
            ["path", { d: "m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" }]
        ),
        at: () => mksvg(15, 15,
            ["circle", { cx: "12", cy: "12", r: "4" }],
            ["path", { d: "M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94" }]
        ),
    };

    const FILTER_OPTIONS = [
        { label: "Unread", icon: ICONS.mail },
        { label: "All", icon: ICONS.inbox },
        { label: "Flagged", icon: ICONS.flag },
        { label: "To me", icon: ICONS.user },
        { label: "Has files", icon: ICONS.clip },
        { label: "Mentions me", icon: ICONS.at }
    ];

    const ROUTES = {
        INBOX: '/mail',
        EXCLUDED_PATHS: ['/sentitems', '/drafts', '/message', '/viewmessage', 'popout'],
        MAIL_ID_PATTERN: /\/id\/[A-Za-z0-9%]+/
    };

    const SELECTORS = {
        ACCOUNT_BUTTON: 'button[id="mectrl_main_trigger"]',
        ACCOUNT_LIST: [
            '.mectrl_accountList .mectrl_accountItem a.switchTo',
            '.mectrl_accountList li a[id*="switch"]',
            '.mectrl_accountList .mectrl_accountItem a.signIn',
            '.mectrl_accountList .mectrl_accountItem a'
        ]
    };

    // =====================================
    // State
    // =====================================
    let selectedFilter = localStorage.getItem(STORAGE_KEY) || "Unread";
    let currentRoute = location.href;
    let lastFilterApplied = Date.now();
    let popup = null;
    let isPopupOpen = false;
    let filterAttempt = null;
    let outgoingOpening = null;

    // =====================================
    // Logging
    // =====================================
    function log(msg) { console.log("[OutlookFilter] " + msg); }

    // =====================================
    // Safe DOM helper -- createElement only
    // =====================================
    function el(tag, attrs, children) {
        const node = document.createElement(tag);
        if (attrs) {
            Object.entries(attrs).forEach(([k, v]) => {
                if (k === 'style' && typeof v === 'object') {
                    Object.assign(node.style, v);
                } else if (k === 'class') {
                    node.className = v;
                } else if (k === 'data') {
                    Object.entries(v).forEach(([dk, dv]) => node.dataset[dk] = dv);
                } else {
                    node.setAttribute(k, v);
                }
            });
        }
        (children || []).forEach(c => {
            if (typeof c === 'string') node.appendChild(document.createTextNode(c));
            else if (c) node.appendChild(c);
        });
        return node;
    }

    // =====================================
    // Styles -- textContent only, no innerHTML
    // =====================================
    function injectStyles() {
        const css = [
            "#ofm-popup{position:fixed;top:60px;right:20px;z-index:999999;width:284px;",
            "background:#fff;border:1px solid rgba(0,0,0,.12);border-radius:12px;",
            "box-shadow:0 4px 24px rgba(0,0,0,.13);font-family:'Segoe UI',system-ui,sans-serif;",
            "display:none;opacity:0;transform:translateY(-6px) scale(.98);",
            "transition:opacity .15s ease,transform .15s ease;overflow:hidden}",
            "#ofm-popup.ofm-visible{display:block}",
            "#ofm-popup.ofm-open{opacity:1;transform:translateY(0) scale(1)}",
            "#ofm-header{display:flex;align-items:center;justify-content:space-between;",
            "padding:13px 15px 11px;border-bottom:1px solid rgba(0,0,0,.07)}",
            "#ofm-title{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:600;",
            "color:#1a1a1a;letter-spacing:-.01em}",
            "#ofm-title svg{color:#0078d4;flex-shrink:0}",
            "#ofm-close{background:none;border:none;cursor:pointer;color:#888;width:26px;height:26px;",
            "border-radius:6px;display:flex;align-items:center;justify-content:center;",
            "transition:background .12s,color .12s;padding:0}",
            "#ofm-close:hover{background:#f0f0f0;color:#1a1a1a}",
            "#ofm-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:11px}",
            ".ofm-chip{display:flex;align-items:center;gap:7px;padding:9px 11px;border-radius:8px;",
            "border:1px solid rgba(0,0,0,.09);background:#fff;cursor:pointer;font-size:13px;",
            "color:#444;font-family:inherit;font-weight:400;",
            "transition:background .12s,border-color .12s,color .12s,transform .1s;text-align:left}",
            ".ofm-chip svg{color:#888;flex-shrink:0;transition:color .12s}",
            ".ofm-chip:hover{background:#f4f4f4;border-color:rgba(0,0,0,.15);color:#1a1a1a}",
            ".ofm-chip:hover svg{color:#555}",
            ".ofm-chip:active{transform:scale(.97)}",
            ".ofm-chip.ofm-active{background:#e8f2fd;border-color:#90bde8;color:#0c3f6e;font-weight:500}",
            ".ofm-chip.ofm-active svg{color:#0078d4}",
            "#ofm-footer{display:flex;align-items:center;justify-content:space-between;",
            "padding:9px 13px;border-top:1px solid rgba(0,0,0,.07);background:#fafafa}",
            "#ofm-shortcut{font-size:11px;color:#999;display:flex;align-items:center;gap:4px}",
            "#ofm-shortcut kbd{font-family:'Segoe UI',monospace;font-size:10px;background:#f0f0f0;",
            "border:1px solid #ddd;border-radius:4px;padding:1px 5px;color:#555;line-height:1.5}",
            "#ofm-status{font-size:11px;color:#999;display:flex;align-items:center;gap:4px}",
            "#ofm-status.ofm-ok{color:#1a7f37}#ofm-status.ofm-ok svg{color:#1a7f37}",
            "#ofm-status.ofm-err{color:#c0392b}#ofm-status.ofm-err svg{color:#c0392b}",
            "@media(prefers-color-scheme:dark){",
            "#ofm-popup{background:#1e1e1e;border-color:rgba(255,255,255,.1);box-shadow:0 4px 24px rgba(0,0,0,.45)}",
            "#ofm-header{border-bottom-color:rgba(255,255,255,.07)}",
            "#ofm-title{color:#f0f0f0}",
            "#ofm-close{color:#888}#ofm-close:hover{background:#2a2a2a;color:#f0f0f0}",
            ".ofm-chip{background:#252525;border-color:rgba(255,255,255,.1);color:#ccc}",
            ".ofm-chip svg{color:#777}",
            ".ofm-chip:hover{background:#2e2e2e;border-color:rgba(255,255,255,.18);color:#f0f0f0}",
            ".ofm-chip:hover svg{color:#aaa}",
            ".ofm-chip.ofm-active{background:#0c2d4a;border-color:#1a5b9a;color:#90bde8}",
            ".ofm-chip.ofm-active svg{color:#4fa3e8}",
            "#ofm-footer{border-top-color:rgba(255,255,255,.07);background:#1a1a1a}",
            "#ofm-shortcut{color:#666}",
            "#ofm-shortcut kbd{background:#2a2a2a;border-color:#444;color:#888}",
            "#ofm-status{color:#666}}",
            "#ofm-toast{position:fixed;bottom:28px;right:20px;z-index:999999;",
            "padding:9px 14px;border-radius:9px;font-size:12px;font-family:'Segoe UI',system-ui,sans-serif;",
            "display:flex;align-items:center;gap:7px;pointer-events:none;",
            "opacity:0;transform:translateY(6px);transition:opacity .2s ease,transform .2s ease}",
            "#ofm-toast.ofm-toast-show{opacity:1;transform:translateY(0)}",
            "#ofm-toast.ofm-toast-info{background:#1a1a1a;color:#f0f0f0}",
            "#ofm-toast.ofm-toast-warn{background:#7a4f00;color:#ffe8a0}",
            "#ofm-toast svg{flex-shrink:0}",
            "@media(prefers-color-scheme:dark){",
            "#ofm-toast.ofm-toast-info{background:#e0e0e0;color:#1a1a1a}",
            "#ofm-toast.ofm-toast-warn{background:#ffe8a0;color:#7a4f00}}"
        ].join('');

        try {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync(css);
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        } catch (_) {
            const style = document.createElement('style');
            style.textContent = css;
            document.head.appendChild(style);
        }
    }

    // =====================================
    // UI -- zero innerHTML, zero DOMParser
    // =====================================
    function createFilterPopup() {
        const wrap = el('div', {
            id: 'ofm-popup',
            role: 'dialog',
            'aria-label': 'Email filter'
        });

        // Header
        const titleSpan = el('span', { id: 'ofm-title' }, [
            cloneIcon(ICONS.filter),
            'Filter emails'
        ]);
        const closeBtn = el('button', {
            id: 'ofm-close',
            'aria-label': 'Close filter panel'
        }, [cloneIcon(ICONS.x)]);
        closeBtn.addEventListener('click', closePopup);

        wrap.appendChild(el('div', { id: 'ofm-header' }, [titleSpan, closeBtn]));

        // Grid
        const grid = el('div', { id: 'ofm-grid' });
        FILTER_OPTIONS.forEach(({ label, icon }) => {
            const chip = el('button', {
                class: 'ofm-chip' + (label === selectedFilter ? ' ofm-active' : ''),
                data: { filter: label }
            }, [cloneIcon(icon), label]);
            chip.addEventListener('click', () => selectFilter(label));
            grid.appendChild(chip);
        });
        wrap.appendChild(grid);

        // Footer
        const shortcut = el('span', { id: 'ofm-shortcut' }, [
            el('kbd', {}, ['F2']), ' to toggle'
        ]);
        const statusEl = el('span', { id: 'ofm-status', class: 'ofm-ok' }, [
            cloneIcon(ICONS.check), ' ' + selectedFilter
        ]);
        wrap.appendChild(el('div', { id: 'ofm-footer' }, [shortcut, statusEl]));

        wrap.addEventListener('keydown', e => { if (e.key === 'Escape') closePopup(); });
        return wrap;
    }

    function selectFilter(filter) {
        selectedFilter = filter;
        localStorage.setItem(STORAGE_KEY, filter);
        updateChipStyles();
        setStatus('ok', filter);
        closePopup();
        applyFilter(filter);
    }

    function updateChipStyles() {
        popup.querySelectorAll('.ofm-chip').forEach(chip => {
            chip.classList.toggle('ofm-active', chip.dataset.filter === selectedFilter);
        });
    }

    function setStatus(type, label) {
        const s = popup?.querySelector('#ofm-status');
        if (!s) return;
        while (s.firstChild) s.removeChild(s.firstChild);
        if (type === 'ok') {
            s.className = 'ofm-ok';
            s.appendChild(cloneIcon(ICONS.check));
            s.appendChild(document.createTextNode(' ' + label));
        } else if (type === 'err') {
            s.className = 'ofm-err';
            s.appendChild(cloneIcon(ICONS.alert));
            s.appendChild(document.createTextNode(' Failed'));
        } else {
            s.className = '';
            s.appendChild(cloneIcon(ICONS.loader));
            s.appendChild(document.createTextNode(' Applying...'));
        }
    }

    function openPopup() {
        if (!popup.isConnected) {
            cancelFilterAttempt();
            document.getElementById('ofm-popup')?.remove();
            popup = createFilterPopup();
            document.body.appendChild(popup);
        }
        const panel = popup;
        panel.classList.add('ofm-visible');
        requestAnimationFrame(() => requestAnimationFrame(() => {
            if (popup === panel && isPopupOpen) panel.classList.add('ofm-open');
        }));
        isPopupOpen = true;
        panel.querySelector('#ofm-close').focus();
    }

    function closePopup() {
        if (!popup) return;
        const panel = popup;
        panel.classList.remove('ofm-open');
        isPopupOpen = false;
        setTimeout(() => {
            if (popup === panel && !isPopupOpen) panel.classList.remove('ofm-visible');
        }, 160);
    }

    function togglePopup() { isPopupOpen ? closePopup() : openPopup(); }

    // =====================================
    // Route helpers
    // =====================================
    function isValidRoute() {
        const path = window.location.pathname.toLowerCase();
        const hash = window.location.hash.toLowerCase();
        if (ROUTES.MAIL_ID_PATTERN.test(path)) return false;
        if (ROUTES.EXCLUDED_PATHS.some(p => path.includes(p) || hash.includes(p))) return false;
        return path.includes(ROUTES.INBOX) && !path.includes('/id/');
    }

    function handleRouteChange() {
        const newRoute = location.href;
        if (newRoute !== currentRoute) {
            if (filterAttempt?.opening) {
                outgoingOpening = filterAttempt.opening;
                outgoingOpening.menu ||= findFilterMenu(outgoingOpening.button);
            }
            cancelFilterAttempt();
            currentRoute = newRoute;
            if (isValidRoute() && Date.now() - lastFilterApplied > FILTER_COOLDOWN) {
                lastFilterApplied = Date.now();
                applyFilter(selectedFilter, true);
            }
        }
    }

    // =====================================
    // Filter application
    // =====================================
    function cancelFilterAttempt() {
        if (!filterAttempt) return;
        clearTimeout(filterAttempt.timer);
        filterAttempt = null;
    }

    function attemptIsCurrent(attempt) {
        if (filterAttempt !== attempt) return false;
        if (attempt.route === location.href && attempt.panel === popup && popup.isConnected
            && (!attempt.opening || attempt.opening.button === document.getElementById('mailListFilterMenu'))) {
            return true;
        }
        cancelFilterAttempt();
        return false;
    }

    function isVisibleMenu(menu) {
        return menu.isConnected && menu.getClientRects().length && !menu.closest('[aria-hidden="true"]');
    }

    function menuItems(menu) {
        return [...menu.querySelectorAll(FILTER_ITEM)].filter(item => item.closest(MENU) === menu);
    }

    function findFilterMenu(button) {
        const ids = [button.getAttribute('aria-controls'), button.getAttribute('aria-owns')]
            .filter(Boolean).join(' ').split(/\s+/);
        const menus = [...document.querySelectorAll(MENU)].filter(isVisibleMenu);
        const owned = menus.filter(menu => menu.id && ids.includes(menu.id));
        if (owned.length) return owned.length === 1 ? owned[0] : undefined;
        const labelled = menus.filter(menu => menu.getAttribute('aria-labelledby')?.split(/\s+/).includes(button.id));
        return labelled.length === 1 ? labelled[0] : undefined;
    }

    function routeFilterButtonReady(button) {
        if (outgoingOpening) {
            // A replaced trigger can still share the ID of a portal that
            // has not mounted yet. Wait for the old portal to come and go.
            outgoingOpening.menu ||= findFilterMenu(outgoingOpening.button);
            if (!outgoingOpening.menu || isVisibleMenu(outgoingOpening.menu)) return false;
            outgoingOpening = null;
        }
        return Boolean(button);
    }

    function trackFilterMenu(attempt) {
        const opening = attempt.opening;
        if (opening && !opening.closing) {
            const menu = findFilterMenu(opening.button);
            if (opening.menu && opening.menu !== menu) {
                cancelFilterAttempt();
                return false;
            }
            opening.menu = menu;
        }
        return true;
    }

    function openFilterMenu(opening) {
        opening.closing = false;
        opening.deadline = Date.now() + POLL_TIMEOUT;
        opening.button.click();
    }

    function applyFilter(filter, waitForButton = false) {
        // Keep an already pending menu opening for the new choice, but never
        // keep the previous selection's timer or its callback.
        const previous = filterAttempt;
        const opening = previous && attemptIsCurrent(previous) && trackFilterMenu(previous)
            ? previous.opening : null;
        cancelFilterAttempt();
        if (!isValidRoute() || !popup.isConnected) return;
        const attempt = filterAttempt = { filter, route: location.href, panel: popup, opening, waitForButton, retries: 0 };
        advanceFilter(attempt);
    }

    function advanceFilter(attempt) {
        if (!attemptIsCurrent(attempt)) return;
        const button = document.getElementById('mailListFilterMenu');
        const ready = routeFilterButtonReady(button);
        if ((attempt.waitForButton || outgoingOpening) && !ready) {
            attempt.waitForButton = true;
            attempt.timer = setTimeout(cancelFilterAttempt, OBSERVE_TIMEOUT);
            return;
        }
        attempt.waitForButton = false;
        if (!button) {
            retryFilter(attempt, 1500);
            return;
        }
        if (!attempt.opening) {
            const menu = findFilterMenu(button);
            const closing = !menu && button.getAttribute('aria-expanded') === 'true';
            const opening = attempt.opening = { button, menu, closing, deadline: Date.now() + POLL_TIMEOUT };
            if (closing) button.click();
            else if (!menu) openFilterMenu(opening);
        }
        if (!attemptIsCurrent(attempt)) return;
        setStatus('loading');
        attempt.timer = setTimeout(() => pollFilter(attempt), POLL_INTERVAL);
    }

    function pollFilter(attempt) {
        if (!attemptIsCurrent(attempt) || !trackFilterMenu(attempt)) return;
        if (attempt.opening.closing && attempt.opening.button.getAttribute('aria-expanded') === 'false') {
            openFilterMenu(attempt.opening);
            if (!attemptIsCurrent(attempt) || !trackFilterMenu(attempt)) return;
        }
        const { menu, deadline } = attempt.opening;
        const target = menu && menuItems(menu).find(item => item.title === attempt.filter);
        if (target) {
            cancelFilterAttempt();
            setStatus('ok', attempt.filter);
            if (target.getAttribute('aria-checked') !== 'true') target.click();
            else target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        } else if (Date.now() >= deadline) {
            attempt.opening = null;
            if (menu) menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            if (attemptIsCurrent(attempt)) retryFilter(attempt, 1000);
        } else {
            attempt.timer = setTimeout(() => pollFilter(attempt), POLL_INTERVAL);
        }
    }

    function retryFilter(attempt, delay) {
        if (attempt.retries++ < MAX_RETRIES) {
            attempt.timer = setTimeout(() => advanceFilter(attempt), delay);
        } else {
            cancelFilterAttempt();
            setStatus('err');
        }
    }

    // =====================================
    // Keyboard events
    // =====================================
    function handleKeyboardEvents(e) {
        switch (e.key) {
            case "F2":
                e.preventDefault();
                togglePopup();
                break;
            case "Escape":
                if (isPopupOpen) closePopup();
                break;
            case "ArrowLeft":
                if (!isPopupOpen) clickNavigationButton("previous");
                break;
            case "ArrowRight":
                if (!isPopupOpen) clickNavigationButton("next");
                break;
        }
    }

    function clickNavigationButton(direction) {
        const btns = document.querySelectorAll('button[title*="Open the ' + direction + ' item"]');
        const btn = [...btns].find(b => !b.disabled);
        if (btn) btn.click();
    }

    // =====================================
    // Toast notification -- no innerHTML
    // =====================================
    let toastTimer = null;

    function showToast(msg, type) {
        let toast = document.getElementById('ofm-toast');
        if (!toast) {
            toast = el('div', { id: 'ofm-toast' });
            document.body.appendChild(toast);
        }

        // Clear children
        while (toast.firstChild) toast.removeChild(toast.firstChild);

        const iconFn = type === 'warn' ? ICONS.alert : ICONS.check;
        toast.appendChild(cloneIcon(iconFn));
        toast.appendChild(document.createTextNode(msg));
        toast.className = 'ofm-toast-' + type;

        // Force reflow then show
        void toast.offsetWidth;
        toast.classList.add('ofm-toast-show');

        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.classList.remove('ofm-toast-show');
        }, 3000);
    }

    // =====================================
    // Account switcher
    // =====================================
    function switchToNextAccount() {
        cancelFilterAttempt();
        const accountButton =
            document.querySelector(SELECTORS.ACCOUNT_BUTTON) ||
            document.querySelector('[aria-label*="Account manager"]');

        if (!accountButton) {
            showToast('Account button not found', 'warn');
            log("No account button found");
            return;
        }

        // If menu is already open, try to act on it directly
        const existingContainer = document.querySelector('.mectrl_accountList_container, .mectrl_accountList');
        if (existingContainer) {
            handleAccountMenu(existingContainer);
            return;
        }

        accountButton.click();

        const menuObs = new MutationObserver((_, observer) => {
            const container = document.querySelector('.mectrl_accountList_container, .mectrl_accountList');
            if (!container) return;
            observer.disconnect();
            handleAccountMenu(container);
        });
        menuObs.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => menuObs.disconnect(), 5000);
    }

    function handleAccountMenu(container) {
        cancelFilterAttempt();
        // Priority 1: a real switchTo link (second account already signed in)
        // From the live.com HTML: <a class="primaryAction switchTo" href="...outlook.office.com...login_hint=jared.cruz@upr.edu">
        const switchLink = container.querySelector('a.switchTo');
        if (switchLink) {
            const label = switchLink.getAttribute('aria-label') || switchLink.href || 'account';
            log("Switching to: " + label);
            showToast('Switching account...', 'info');
            switchLink.click();
            return;
        }

        // Priority 2: detect what accounts exist and navigate to the other one directly
        // We know from the HTML the two login_hint values: jared.cruz@upr.edu and Jared60.colon@hotmail.com
        // Detect current domain and navigate to the other
        const isOnOffice = window.location.hostname.includes('outlook.office.com');
        const isOnLive = window.location.hostname.includes('outlook.live.com');

        if (isOnOffice) {
            // Currently on UPR (office.com), go to hotmail (live.com)
            showToast('Switching to Hotmail...', 'info');
            window.location.href = 'https://outlook.live.com/mail/';
            return;
        }

        if (isOnLive) {
            // Currently on hotmail (live.com), go to UPR (office.com)
            showToast('Switching to UPR...', 'info');
            window.location.href = 'https://outlook.office.com/mail/?login_hint=jared.cruz%40upr.edu';
            return;
        }

        // Fallback: click first available account link
        const anyLink = container.querySelector('a[class*="primaryAction"], a[class*="switchTo"], a[class*="signIn"]');
        if (anyLink) {
            log("Fallback: clicking " + (anyLink.getAttribute('aria-label') || anyLink.href));
            showToast('Opening account menu...', 'info');
            anyLink.click();
            return;
        }

        showToast('No switchable account found', 'warn');
        log("No account link found in menu");
    }

    // =====================================
    // Ad removal
    // =====================================
    function removeAdElement() {
        const adSelectors = ['.GssDD', '.z0duZ', 'div[class*="OutlookLogo"]'];
        const removeAds = () => {
            adSelectors.forEach(selector => {
                try {
                    document.querySelectorAll(selector).forEach(node => {
                        const parent = node.closest('.GssDD') || node.parentElement;
                        if (parent && parent !== document.body) parent.remove();
                        else node.remove();
                    });
                } catch (e) { log("Ad selector error: " + e.message); }
            });
        };
        removeAds();
        const adObs = new MutationObserver(mutations => {
            for (const m of mutations) { if (m.addedNodes.length) { removeAds(); break; } }
        });
        adObs.observe(document.body, { childList: true, subtree: true });
        setInterval(removeAds, 5000);
    }

    // =====================================
    // Initialization
    // =====================================
    function initialize() {
        injectStyles();
        popup = createFilterPopup();
        document.body.appendChild(popup);

        document.addEventListener("keydown", handleKeyboardEvents, true);
        document.addEventListener("keydown", e => {
            if (e.altKey && (e.key === "s" || e.key === "S")) {
                e.preventDefault();
                switchToNextAccount();
            }
        }, true);
        document.addEventListener("mousedown", e => {
            if (isPopupOpen && popup && !popup.contains(e.target)) closePopup();
        }, true);

        const urlObs = new MutationObserver(() => {
            handleRouteChange();
            if (!popup.isConnected) isPopupOpen = false;
            const ready = routeFilterButtonReady(document.getElementById('mailListFilterMenu'));
            const attempt = filterAttempt;
            if (!attempt || !attemptIsCurrent(attempt)) return;
            if (attempt.waitForButton && ready) {
                clearTimeout(attempt.timer);
                advanceFilter(attempt);
            } else {
                trackFilterMenu(attempt);
            }
        });
        urlObs.observe(document.body, {
            subtree: true, childList: true, attributes: true,
            attributeFilter: ['id', 'role', 'aria-controls', 'aria-owns', 'aria-labelledby', 'aria-expanded', 'aria-hidden', 'hidden']
        });

        const _push = history.pushState.bind(history);
        const _replace = history.replaceState.bind(history);
        history.pushState = (...a) => { _push(...a); handleRouteChange(); };
        history.replaceState = (...a) => { _replace(...a); handleRouteChange(); };
        window.addEventListener("popstate", handleRouteChange);
        window.addEventListener("hashchange", handleRouteChange);
        window.addEventListener("pagehide", cancelFilterAttempt);

        removeAdElement();
        log("Initialized");
        if (isValidRoute()) applyFilter(selectedFilter, true);
    }

    initialize();
})();
