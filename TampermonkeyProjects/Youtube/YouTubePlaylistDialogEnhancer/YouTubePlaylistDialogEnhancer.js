// ==UserScript==
// @name         YouTube Playlist Dialog Enhancer
// @namespace    http://tampermonkey.net/
// @author       JJJ
// @version      0.0.5
// @description  Adds a search bar to the YouTube "Save to playlist" dialog and auto-fills the channel name
// @match        https://www.youtube.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=youtube.com
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    const SHEET = 'yt-contextual-sheet-layout';
    const FORM = 'yt-create-playlist-dialog-form-view-model';
    const ROW = 'toggleable-list-item-view-model';
    const HIDDEN_ROW = 'yt-playlist-search-filtered';
    const POSITIONED = 'yt-playlist-search-positioned';
    let pendingContext = null;
    let lastDialogContext = null;

    function clearChannelContext() {
        pendingContext = null;
        lastDialogContext = null;
    }

    GM_addStyle(`
        .yt-playlist-search-container {
            padding: 10px 24px;
            background-color: #2f2554;
            border-bottom: 1px solid rgba(255,255,255,0.1);
            width: 100%;
            box-sizing: border-box;
            position: relative;
            z-index: 2;
        }
        .yt-playlist-search-input {
            width: 100%;
            padding: 8px 36px 8px 12px;
            background-color: rgba(255,255,255,0.1);
            border: 1px solid rgba(255,255,255,0.2);
            border-radius: 4px;
            color: #fff;
            font-size: 14px;
            outline: none;
            box-sizing: border-box;
        }
        .yt-playlist-search-input:focus {
            background-color: rgba(255,255,255,0.15);
            border-color: rgba(255,255,255,0.35);
        }
        .yt-playlist-search-clear {
            position: absolute;
            right: 30px;
            top: 50%;
            transform: translateY(-50%);
            background: none;
            border: none;
            color: #aaa;
            font-size: 16px;
            cursor: pointer;
            padding: 4px 8px;
            display: none;
            line-height: 1;
        }
        .yt-playlist-search-clear:hover { color: #fff; }
        .yt-playlist-search-active .yt-playlist-search-filtered { display: none !important; }
        tp-yt-iron-dropdown.yt-playlist-search-positioned {
            position: fixed !important;
            left: 50% !important;
            top: 50% !important;
            transform: translate(-50%, -50%) !important;
            width: min(700px, calc(100vw - 24px)) !important;
            max-width: calc(100vw - 24px) !important;
            min-width: 0 !important;
            margin: 0 !important;
            z-index: 9999 !important;
        }
        tp-yt-iron-dropdown.yt-playlist-search-positioned :is(yt-sheet-view-model, #contentWrapper, yt-contextual-sheet-layout) {
            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;
        }
        .yt-playlist-search-list { min-height: min(320px, 50vh) !important; }
    `);

    function captureChannelFromActionTrigger(trigger) {
        // Look around the clicked card/lockup where the 3-dots menu was opened.
        const container = trigger.closest(
            '.ytLockupViewModelMetadata, ytd-rich-item-renderer, ytd-rich-grid-media, ytd-compact-video-renderer, ytd-video-renderer, ytd-grid-video-renderer'
        );

        if (!container) return null;

        const channelLink = container.querySelector(
            'a[href^="/@"], a[href*="/channel/"], a[href*="/user/"], a[href*="/c/"]'
        );
        const fromLink = channelLink?.textContent?.trim();

        if (fromLink) return { href: location.href, name: fromLink };

        const avatarButton = container.querySelector('[aria-label^="Ir al canal"], [aria-label^="Go to channel"]');
        const label = avatarButton?.getAttribute('aria-label') || '';
        const match = label.match(/(?:Ir al canal|Go to channel)\s+(.+)/i);
        return { href: location.href, name: match?.[1]?.trim() || null };
    }

    // ─── DETECTION ──────────────────────────────────────────────────────────────

    // A "playlist dropdown" must be the real Save-to-playlist panel,
    // not generic action/context menus.
    function getHeaderText(container) {
        const header = container.querySelector('yt-panel-header-view-model');
        if (!header) return '';

        const specific = header.querySelector('yt-formatted-string#title, [role="heading"], h1, h2, h3');
        return (specific?.textContent || header.textContent || '').trim().replace(/\s+/g, ' ');
    }

    function isSaveToHeader(text) {
        const t = (text || '').trim().toLowerCase();
        // Must match the actual playlist dialog header.
        return /^(guardar en|save to)\b/.test(t);
    }

    function isPlaylistSheet(sheet) {
        return !!sheet.querySelector(ROW) && isSaveToHeader(getHeaderText(sheet));
    }

    function isOpen(dialog) {
        if (!dialog.isConnected) return false;
        for (let el = dialog; el; el = el.parentElement) {
            if (el.hidden || el.getAttribute('aria-hidden') === 'true'
                || (el.matches('tp-yt-iron-dropdown') && el.opened === false)) return false;
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
        }
        return true;
    }

    // ─── CHANNEL NAME ───────────────────────────────────────────────────────────

    function getChannelName(context) {
        function normalize(raw) {
            if (!raw) return null;
            let s = raw.trim().replace(/\s+/g, ' ');
            const parts = s.split(/[\u00B7\u2022|·•—]/).map(p => p.trim()).filter(Boolean);
            const bad = /suscripto|suscrib|videos?|vídeos?|subscrip|subscribers|views?|vistas?/i;
            let out = null;
            for (const p of parts) {
                if (bad.test(p)) continue;
                if (p.replace(/[0-9.,\sMKmk]+/g, '').trim().length >= 1) { out = p; break; }
            }
            if (!out) out = parts[0] || s;
            out = out.replace(/\b\d[0-9.,\s]*\s*[MKk]?\b(\s*(de)?\s*(suscriptores|subscribers|vistas|views))?/i, '')
                     .replace(/^@+/, '').trim();
            if (out.length > 60) out = out.split('\n')[0].split(',')[0].trim();
            return out || null;
        }

        function isGoodName(name) {
            if (!name) return false;
            const t = name.trim();
            if (!t) return false;
            if (/^(youtube|home|shorts|playlists?|videos?|inicio|explorar)$/i.test(t)) return false;
            if (/^[0-9.,\s]+$/.test(t)) return false;
            return true;
        }

        function tryNormalize(raw) {
            const n = normalize(raw);
            return isGoodName(n) ? n : null;
        }

        const contextName = context?.href === location.href ? tryNormalize(context.name) : null;
        if (contextName) return contextName;

        const selectors = [
            'ytd-tabbed-page-header h1.dynamicTextViewModelH1 > span.ytAttributedStringHost',
            'ytd-tabbed-page-header .ytPageHeaderViewModelTitle h1 > span.ytAttributedStringHost',
            'ytd-tabbed-page-header h1[aria-label] > span.ytAttributedStringHost',
            'ytd-tabbed-page-header h1.dynamicTextViewModelH1',
            'ytd-watch-metadata #owner ytd-channel-name a',
            'ytd-watch-metadata #owner a[href^="/@"]',
            'ytd-watch-metadata #owner a[href*="/channel/"]',
            'ytd-watch-metadata #channel-name a',
            'ytd-video-owner-renderer ytd-channel-name yt-formatted-string#text a',
            'ytd-video-owner-renderer ytd-channel-name yt-formatted-string#text',
            'ytd-video-owner-renderer yt-formatted-string#text a',
            'ytd-video-owner-renderer yt-formatted-string#text',
            'ytd-channel-name yt-formatted-string#text a',
            'ytd-channel-name yt-formatted-string#text',
            'ytd-c4-tabbed-header-renderer yt-formatted-string#text a',
            'ytd-c4-tabbed-header-renderer yt-formatted-string#text',
            '#channel-name yt-formatted-string#text a',
            '#channel-name yt-formatted-string#text',
        ];

        for (const sel of selectors) {
            try {
                const el = document.querySelector(sel);
                if (!el || !el.textContent.trim()) continue;
                if (el.tagName === 'A') {
                    const href = el.getAttribute('href') || '';
                    if (!/\/@|\/channel\/|\/user\/|\/c\//.test(href)) continue;
                    if (/^(videos?|vídeos?|inicio|shorts|about|playlists?)$/i.test(el.textContent.trim())) continue;
                }
                const name = tryNormalize(el.textContent.trim());
                if (name) return name;
            } catch (_) {}
        }

        // Fallback: pull owner name from watch metadata text when links/selectors shift.
        try {
            const owner = document.querySelector('ytd-watch-metadata #owner');
            if (owner) {
                const ownerName = owner.querySelector('#channel-name, ytd-channel-name, a[href^="/@"], a[href*="/channel/"]');
                const text = ownerName?.textContent?.trim() || owner.textContent?.trim();
                const normalized = tryNormalize(text);
                if (normalized) return normalized;
            }
        } catch (_) {}

        // Fallback: JSON-LD author metadata injected by YouTube.
        try {
            const authorMeta = document.querySelector('meta[itemprop="author"]');
            const content = authorMeta?.getAttribute('content');
            const normalized = tryNormalize(content);
            if (normalized) return normalized;
        } catch (_) {}

        // Fallback: watch page runtime objects.
        try {
            const data = window.ytInitialPlayerResponse
                || window.ytplayer?.config?.args?.raw_player_response
                || null;
            const raw = data?.videoDetails?.author
                || data?.microformat?.playerMicroformatRenderer?.ownerChannelName
                || null;
            const normalized = tryNormalize(raw);
            if (normalized) return normalized;
        } catch (_) {}

        // Fallback: currently visible video owner links (cards/feed/watch).
        try {
            const ownerLink = document.querySelector('a[href^="/@"][aria-label], ytd-video-owner-renderer a[href^="/@"], ytd-rich-grid-media a[href^="/@"]');
            const text = ownerLink?.textContent || ownerLink?.getAttribute('aria-label');
            const normalized = tryNormalize(text);
            if (normalized) return normalized;
        } catch (_) {}

        // Fallback: derive from channel handle in URL (/@handle).
        try {
            const match = window.location.pathname.match(/^\/@([^\/?#]+)/);
            if (match?.[1]) {
                const fromHandle = tryNormalize(match[1].replace(/[-_]+/g, ' '));
                if (fromHandle) return fromHandle;
            }
        } catch (_) {}

        // Fallback: OpenGraph title usually contains "ChannelName - YouTube".
        try {
            const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content');
            const raw = ogTitle ? ogTitle.replace(/\s*-\s*youtube\s*$/i, '').trim() : null;
            const normalized = tryNormalize(raw);
            if (normalized) return normalized;
        } catch (_) {}

        return null;
    }

    function fillSearchWithChannel(sheet, input, clearBtn, context) {
        if (!isOpen(sheet) || !input.isConnected || input.value || input.dataset.ytEnhancerUserEdited) return false;
        const name = getChannelName(context);
        if (!name) return false;
        input.value = name;
        clearBtn.style.display = 'block';
        filterPlaylists(name, sheet);
        return true;
    }

    // ─── SEARCH BAR ─────────────────────────────────────────────────────────────

    function addSearchBar(sheet, contentContainer, context) {
        const dropdown = sheet.closest('tp-yt-iron-dropdown');
        const list = sheet.querySelector(ROW)?.closest('yt-list-view-model')?.parentElement;
        sheet.classList.add('yt-playlist-search-active');
        dropdown?.classList.add(POSITIONED);
        list?.classList.add('yt-playlist-search-list');

        const container = document.createElement('div');
        container.className = 'yt-playlist-search-container';

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'yt-playlist-search-input';
        input.placeholder = 'Search playlists...';
        input.autocomplete = 'off';
        input.spellcheck = false;

        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'yt-playlist-search-clear';
        clearBtn.textContent = '✕';

        ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach(type => {
            container.addEventListener(type, event => event.stopPropagation());
        });

        const updateSearch = target => {
            if (!target?.matches?.('input.yt-playlist-search-input')) return;
            target.dataset.ytEnhancerUserEdited = 'true';
            const currentClearBtn = container.querySelector('.yt-playlist-search-clear');
            if (currentClearBtn) currentClearBtn.style.display = target.value ? 'block' : 'none';
            filterPlaylists(target.value, sheet);
        };

        input.addEventListener('input', () => updateSearch(input));
        container.addEventListener('input', event => {
            const target = event.target;
            if (target !== input) updateSearch(target);
        });
        clearBtn.addEventListener('click', () => {
            input.dataset.ytEnhancerUserEdited = 'true';
            input.value = '';
            clearBtn.style.display = 'none';
            input.focus();
            filterPlaylists('', sheet);
        });

        container.appendChild(input);
        container.appendChild(clearBtn);
        contentContainer.prepend(container);

        const href = location.href;
        const retry = fillSearchWithChannel(sheet, input, clearBtn, context) ? null : setTimeout(() => {
            if (href === location.href) fillSearchWithChannel(sheet, input, clearBtn, context);
        }, 600);
        input.focus();
        return {
            href,
            node: container,
            refresh: () => filterPlaylists(input.value, sheet),
            dispose() {
                clearTimeout(retry);
                container.remove();
                filterPlaylists('', sheet);
                sheet.classList.remove('yt-playlist-search-active');
                dropdown?.classList.remove(POSITIONED);
                list?.classList.remove('yt-playlist-search-list');
            }
        };
    }

    function filterPlaylists(term, sheet) {
        const lower = normalizePlaylistSearchText(term);
        sheet.querySelectorAll(ROW).forEach(item => {
            const searchText = [
                item.textContent,
                item.getAttribute('aria-label'),
                item.getAttribute('title')
            ].filter(Boolean).join(' ');
            const matches = !lower || normalizePlaylistSearchText(searchText).includes(lower);
            item.classList.toggle(HIDDEN_ROW, !matches);
        });
    }

    function normalizePlaylistSearchText(text) {
        return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();
    }

    // ─── NEW PLAYLIST TITLE ──────────────────────────────────────────────────────

    function fillNewPlaylistTitle(dialog, context) {
        const textarea = dialog.querySelector('textarea.ytStandardsTextareaShapeTextarea');
        if (!textarea) return null;

        if (!textarea.dataset.ytEnhancerOwnershipListener) {
            textarea.addEventListener('input', function (event) {
                if (event.isTrusted) this.dataset.ytEnhancerUserEdited = 'true';
            });
            textarea.dataset.ytEnhancerOwnershipListener = 'true';
        }

        const href = location.href;
        function tryFill() {
            if (href !== location.href || !isOpen(dialog) || !textarea.isConnected || textarea.value
                || textarea.dataset.ytEnhancerUserEdited) return false;
            const name = getChannelName(context);
            if (!name) return false;
            textarea.value = name;
            textarea.dispatchEvent(new Event('input', { bubbles: true }));
            const placeholder = dialog.querySelector('.ytStandardsTextareaShapePlaceholder');
            if (placeholder) placeholder.classList.remove('ytStandardsTextareaShapePlaceholderVisible');
            textarea.focus();
            return true;
        }
        const retry = tryFill() ? null : setTimeout(tryFill, 500);
        return { href, node: textarea, dispose: () => clearTimeout(retry) };
    }

    // ─── OBSERVER ───────────────────────────────────────────────────────────────

    const DIALOGS = `${SHEET}, ${FORM}`;
    let knownDialogs = [];
    const sessions = new Map();

    function syncDialogs() {
        knownDialogs = Array.from(document.querySelectorAll(DIALOGS));
        const open = new Set(knownDialogs.filter(dialog =>
            (dialog.matches(FORM) || isPlaylistSheet(dialog)) && isOpen(dialog)));

        for (const [dialog, session] of sessions) {
            if (!open.has(dialog) || !dialog.contains(session.node) || session.href !== location.href) {
                session.dispose();
                sessions.delete(dialog);
            }
        }

        for (const dialog of open) {
            const session = sessions.get(dialog);
            if (session) {
                session.refresh?.();
                continue;
            }
            if (dialog.matches(FORM)) {
                const form = fillNewPlaylistTitle(dialog, lastDialogContext);
                if (form) sessions.set(dialog, form);
                continue;
            }

            const content = dialog.querySelector('.ytContextualSheetLayoutContentContainer');
            if (!content) continue; // Its arrival will be observed.
            lastDialogContext = pendingContext?.href === location.href ? pendingContext : null;
            pendingContext = null;
            sessions.set(dialog, addSearchBar(dialog, content, lastDialogContext));
        }
    }

    function affectsDialog({ type, target, addedNodes, removedNodes }) {
        if (type === 'attributes') return knownDialogs.some(dialog => target.contains(dialog));
        const element = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
        if (element?.closest(DIALOGS)) return true;
        return [...addedNodes, ...removedNodes].some(node =>
            node.nodeType === Node.ELEMENT_NODE && (node.matches(DIALOGS) || node.querySelector(DIALOGS)));
    }

    const observer = new MutationObserver(mutations => {
        if (mutations.some(affectsDialog)) syncDialogs();
    });

    function init() {
        if (!document.body) { setTimeout(init, 100); return; }

        document.addEventListener('click', (event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;

            const actionTrigger = target.closest(
                'button[aria-label*="Más acciones"], button[aria-label*="More actions"], button[aria-label*="acciones"], button[aria-label*="actions"]'
            );
            if (actionTrigger) {
                pendingContext = captureChannelFromActionTrigger(actionTrigger);
                lastDialogContext = null;
            } else if (!target.closest(`${DIALOGS}, tp-yt-iron-dropdown, ytd-menu-popup-renderer`)) {
                clearChannelContext();
            }
        }, true);

        window.addEventListener('keydown', event => {
            if (event.key === 'Escape') clearChannelContext();
        }, true);
        window.addEventListener('yt-navigate-start', clearChannelContext, true);
        observer.observe(document.body, {
            childList: true, subtree: true, characterData: true, attributes: true,
            attributeFilter: ['hidden', 'aria-hidden', 'style', 'class', 'opened']
        });
        syncDialogs();
    }

    document.readyState === 'loading'
        ? document.addEventListener('DOMContentLoaded', init)
        : init();

})();
