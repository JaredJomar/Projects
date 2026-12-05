// ==UserScript==
// @name         ShhhYT 
// @namespace    http://tampermonkey.net/
// @version      0.0.2
// @description  Efficiently set all channel notification settings to 'None/Ninguna' and paint buttons red, with batch processing and smart auto-scroll
// @author       JJJ
// @match        https://www.youtube.com/feed/channels
// @icon         https://www.google.com/s2/favicons?sz=64&domain=youtube.com
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const suscritoLabels = ["Suscrito", "Subscribed"];
    const ningunaLabels = ["ninguna", "none"];
    const batchSize = 10; // Channels to process per batch
    const maxAttempts = 2;
    const channels = new Map();
    let activeBatch;
    let started = false;
    let paused = false; // For manual control
    let nextBatch;

    // UI Status Bar with Pause/Resume button
    function createStatusBar() {
        let bar = document.createElement('div');
        bar.id = 'shhhyt-status-bar';
        bar.style.position = 'fixed';
        bar.style.bottom = '16px';
        bar.style.right = '16px';
        bar.style.background = 'rgba(20,20,20,0.95)';
        bar.style.color = '#fff';
        bar.style.padding = '10px 16px';
        bar.style.borderRadius = '12px';
        bar.style.zIndex = 99999;
        bar.style.fontSize = '16px';
        bar.style.boxShadow = '0 2px 16px 0 rgba(0,0,0,0.25)';
        bar.innerHTML = `<img src="https://www.google.com/s2/favicons?sz=32&domain=youtube.com" style="vertical-align:middle; width:20px; height:20px; margin-right:10px;">
            <span id="shhhyt-status-msg">ShhhYT loaded. Click Start to begin.</span>
            <button id="shhhyt-start-btn" style="margin-left:20px; background:#2d7d46; color:#fff; border:none; border-radius:8px; padding:5px 12px; cursor:pointer;">Start</button>
            <button id="shhhyt-toggle-btn" style="margin-left:10px; background:#444; color:#fff; border:none; border-radius:8px; padding:5px 12px; cursor:pointer;">Pause</button>`;
        document.body.appendChild(bar);
        document.getElementById('shhhyt-toggle-btn').onclick = function () {
            if (!started) return;
            paused = !paused;
            this.textContent = paused ? "Resume" : "Pause";
            if (paused) {
                clearTimeout(nextBatch);
                activeBatch?.abort();
                report('PAUSED');
            } else {
                processBatch();
            }
        };
        document.getElementById('shhhyt-start-btn').onclick = function () {
            started = true;
            paused = false;
            document.getElementById('shhhyt-toggle-btn').textContent = "Pause";
            processBatch();
        };
        return bar;
    }
    if (!document.getElementById('shhhyt-status-bar')) createStatusBar();
    function report(state = '') {
        let completed = 0;
        let failed = 0;
        for (const channel of channels.values()) {
            if (channel.done) completed++;
            else if (channel.attempts >= maxAttempts) failed++;
        }
        const span = document.getElementById('shhhyt-status-msg');
        if (span) span.textContent = `ShhhYT: ${completed} completed. ${failed} failed. ${state}`;
    }

    function waitFor(find, root, timeout, signal) {
        return new Promise(resolve => {
            const found = signal?.aborted ? null : find();
            if (found || signal?.aborted) return resolve(found);
            const finish = value => {
                clearTimeout(timer);
                observer.disconnect();
                signal?.removeEventListener('abort', cancel);
                resolve(value);
            };
            const cancel = () => finish(null);
            const observer = new MutationObserver(() => {
                const match = find();
                if (match) finish(match);
            });
            const timer = setTimeout(cancel, timeout);
            signal?.addEventListener('abort', cancel);
            observer.observe(root, { childList: true, subtree: true, attributes: true, characterData: true });
        });
    }

    async function setNone(btn, signal) {
        try {
            btn.click();
            // Finish waiting for an opening menu so Pause can still close it.
            const popup = await waitFor(() =>
                Array.from(document.querySelectorAll('ytd-menu-popup-renderer[role="menu"]'))
                    .find(menu => menu.getClientRects().length && getComputedStyle(menu).visibility === 'visible'),
            document.body, 5000);
            if (!popup || signal.aborted) return false;

            const ninguna = await waitFor(() =>
                Array.from(popup.querySelectorAll('tp-yt-paper-item, yt-formatted-string'))
                    .find(option => ningunaLabels.includes(option.textContent.trim().toLowerCase())),
            popup, 4000, signal);
            if (!ninguna || signal.aborted) return false;

            const selected = '[aria-selected="true"], .iron-selected';
            const item = ninguna.closest('tp-yt-paper-item');
            const service = ninguna.closest('ytd-menu-service-item-renderer');
            if (!item?.matches(selected) && !service?.matches(selected)) ninguna.click();
            return true;
        } finally {
            document.body.click();
        }
    }

    // Batch processor
    async function processBatch() {
        if (!started || activeBatch || paused) return;
        clearTimeout(nextBatch);
        activeBatch = new AbortController();
        const { signal } = activeBatch;
        try {
            const batch = new Map();
            for (const span of document.querySelectorAll('ytd-channel-renderer yt-button-shape button span')) {
                if (!suscritoLabels.includes(span.textContent.trim())) continue;
                const btn = span.closest('button');
                const key = btn.closest('ytd-channel-renderer').querySelector('a#main-link[href]')?.getAttribute('href');
                if (!key) continue;
                const channel = channels.get(key);
                if (channel?.done) markDone(btn);
                else if (!channel || channel.attempts < maxAttempts) batch.set(key, btn);
                if (batch.size === batchSize) break;
            }

            for (const [key, btn] of batch) {
                if (signal.aborted) break;
                if (!btn.isConnected) continue;
                btn.scrollIntoView({ behavior: "smooth", block: "center" });
                const done = await setNone(btn, signal);
                if (!done && signal.aborted) break;
                channels.set(key, { done, attempts: (channels.get(key)?.attempts || 0) + 1 });
                if (done) markDone(btn);
                report(paused ? 'PAUSED' : '');
            }

            if (!paused && batch.size) {
                window.scrollTo(0, document.body.scrollHeight);
                scheduleBatch(800);
            }
            report(paused ? 'PAUSED' : batch.size ? '' : 'FINISHED');
        } finally {
            activeBatch = undefined;
        }
    }

    function markDone(btn) {
        btn.style.backgroundColor = "red";
        btn.style.color = "#fff";
        btn.style.borderRadius = "20px";
        btn.dataset.shhhytDone = "true";
    }

    function scheduleBatch(delay) {
        clearTimeout(nextBatch);
        nextBatch = setTimeout(processBatch, delay);
    }

    // Watch late-loaded channels without reacting to the status bar or menus.
    const observer = new MutationObserver(records => {
        if (!started || paused || activeBatch) return;
        if (records.some(record => record.target.closest?.('ytd-channel-renderer') ||
            Array.from(record.addedNodes).some(node =>
                node.matches?.('ytd-channel-renderer') || node.querySelector?.('ytd-channel-renderer')))) {
            scheduleBatch(500);
        }
    });
    observer.observe(document.body, { childList: true, subtree: true, attributeFilter: ['href'] });

})();
