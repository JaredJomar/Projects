// ==UserScript==
// @name        YourUpload Auto Downloader
// @namespace    http://tampermonkey.net/
// @version      0.0.3
// @description  Automatically clicks the download button on YourUpload and subsequent page
// @author       JJJ      
// @match        https://www.yourupload.com/watch/*
// @match        https://www.yourupload.com/download*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=yourupload.com
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    const MAX_RETRIES = 5;
    const WATCH_ROUTE = /^\/watch\/[^/]+\/?$/;
    const DOWNLOAD_ROUTE = /^\/download\/?$/;
    const INITIAL_BUTTON_SELECTOR = 'a.btn.btn-success';
    const FINAL_BUTTON_SELECTOR = 'a#download[href], button#download';
    const page = new URL(window.location.href);
    const isWatch = WATCH_ROUTE.test(page.pathname);
    if (!isWatch && !DOWNLOAD_ROUTE.test(page.pathname)) return;

    // Without same-document navigation events, an away-and-back can go unnoticed.
    const navigation = window.navigation;
    if (!navigation) return;

    const buttonName = isWatch ? 'Initial download button' : 'Final download button';
    const selector = isWatch ? INITIAL_BUTTON_SELECTOR : FINAL_BUTTON_SELECTOR;
    const run = new AbortController();
    const { signal } = run;
    let timer;

    function stop() {
        clearTimeout(timer);
        run.abort();
    }

    // Cancel even when history leaves and returns before the next timer fires.
    navigation.addEventListener('currententrychange', () => {
        if (window.location.href !== page.href) stop();
    }, { signal });
    window.addEventListener('pagehide', stop, { signal });

    function attemptClick(attempt = 1) {
        if (window.location.href !== page.href) {
            stop();
            return;
        }

        const buttons = [...document.querySelectorAll(selector)].filter(button =>
            !button.matches(':disabled, [aria-disabled="true"]') &&
            (!button.matches('a') || (button.protocol === 'https:' && !button.username && !button.password)) &&
            (!isWatch || (button.origin === page.origin && DOWNLOAD_ROUTE.test(button.pathname)))
        );
        if (buttons.length === 1) {
            stop();
            console.log(`${buttonName} found on attempt ${attempt}, clicking automatically...`);
            buttons[0].click();
        } else if (attempt < MAX_RETRIES) {
            console.log(`${buttonName} not found or ambiguous. Retrying... (${attempt}/${MAX_RETRIES})`);
            timer = setTimeout(() => attemptClick(attempt + 1), 500 * attempt);
        } else {
            stop();
            console.log(`${buttonName} not uniquely identified after ${MAX_RETRIES} attempts.`);
        }
    }

    function autoDownload() {
        timer = setTimeout(attemptClick, 1000);
    }

    // Run when the page is loaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoDownload, { once: true, signal });
    } else {
        autoDownload();
    }
})();
