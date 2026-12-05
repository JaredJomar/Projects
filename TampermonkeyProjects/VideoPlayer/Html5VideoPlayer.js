// ==UserScript==
// @name         HTML5 Video Player Speed Control
// @namespace    http://tampermonkey.net/
// @version      0.2.1
// @description  Control the playback speed of HTML5 video players with keyboard shortcuts.
// @author       JJJ
// @match        *://*/*
// @icon         https://logos-download.com/wp-content/uploads/2017/07/HTML5_logo.png
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    // Active video element
    let video = null;
    // Use localStorage to persist playback rate across reloads and videos
    const STORAGE_KEY = 'tm_html5_video_speed';
    let playbackRate = 1.0;
    try {
        const savedRate = Number(localStorage.getItem(STORAGE_KEY));
        if (Number.isFinite(savedRate) && savedRate > 0) playbackRate = savedRate;
    } catch {
        // Playback controls still work when storage is unavailable.
    }
    let previousPlaybackRate = playbackRate; // Previous rate for toggling
    const playbackEvents = ['canplay', 'play', 'playing', 'loadedmetadata'];

    // Speed indicator overlay setup
    const speedIndicator = document.createElement('div');
    speedIndicator.style.position = 'absolute';
    speedIndicator.style.top = '10px';
    speedIndicator.style.left = '10px';
    speedIndicator.style.backgroundColor = 'rgba(0, 0, 0, 0.5)';
    speedIndicator.style.color = '#fff';
    speedIndicator.style.padding = '5px';
    speedIndicator.style.fontFamily = 'Arial, sans-serif';
    speedIndicator.style.fontSize = '12px';
    speedIndicator.style.zIndex = '9999';
    speedIndicator.style.pointerEvents = 'none'; // Let clicks pass through
    speedIndicator.style.userSelect = 'none';    // No text selection
    speedIndicator.style.webkitUserSelect = 'none';
    speedIndicator.style.opacity = '0.6';

    // Show current speed and fade out after 2s
    function updateSpeedIndicator() {
        if (!video) return;
        playbackRate = video.playbackRate;
        // Persist the current playback rate
        try {
            localStorage.setItem(STORAGE_KEY, playbackRate);
        } catch {
            // Keep the selected rate in memory for this page.
        }
        speedIndicator.textContent = `Speed: ${playbackRate.toFixed(1)}x`;
        speedIndicator.style.opacity = '1';
        clearTimeout(speedIndicator.hideTimeout);
        speedIndicator.hideTimeout = setTimeout(() => {
            speedIndicator.style.opacity = '0.6';
        }, 2000);
    }

    // Place indicator as fixed in fullscreen, absolute otherwise
    function updateSpeedIndicatorPosition() {
        if (!video) return;
        const isFullscreen = document.fullscreenElement === video ||
            document.webkitFullscreenElement === video ||
            video.webkitDisplayingFullscreen === true ||
            (video.offsetWidth === window.innerWidth && video.offsetHeight === window.innerHeight);
        speedIndicator.style.position = isFullscreen ? 'fixed' : 'absolute';
    }

    function applyRate(rate) {
        if (!Number.isFinite(rate) || rate <= 0) return false;
        try {
            video.playbackRate = rate;
        } catch {
            // Browsers can reject rates outside their supported range.
            return false;
        }
        updateSpeedIndicator();
        return true;
    }

    function forcePlaybackRate() {
        applyRate(playbackRate);
    }

    // Toggle between a fixed speed and previous speed
    function toggleSpeed(fixedSpeed) {
        const oldRate = playbackRate;
        if (oldRate === fixedSpeed) applyRate(previousPlaybackRate);
        else if (applyRate(fixedSpeed)) previousPlaybackRate = oldRate;
    }

    // Increase speed by 0.1
    function speedUpVideo() {
        const oldRate = playbackRate;
        if (applyRate(Math.round((oldRate + 0.1) * 100) / 100)) previousPlaybackRate = oldRate;
    }

    // Decrease speed by 0.1
    function slowDownVideo() {
        const oldRate = playbackRate;
        if (applyRate(Math.round((oldRate - 0.1) * 100) / 100)) previousPlaybackRate = oldRate;
    }

    // Toggle 1.5x speed
    function setFastSpeed() { toggleSpeed(1.5); }
    // Toggle 1.8x speed
    function setFasterSpeed() { toggleSpeed(1.8); }
    // Toggle/reset 1.0x speed
    function resetSpeed() { toggleSpeed(1.0); }

    // Show or hide the speed indicator
    function toggleSpeedIndicator() {
        speedIndicator.style.display = speedIndicator.style.display === 'none' ? 'block' : 'none';
    }

    // Attach indicator and listeners to a video element
    function setupVideo(v) {
        if (video === v) return;
        if (video) {
            video.removeEventListener('ratechange', updateSpeedIndicator);
            for (const event of playbackEvents) video.removeEventListener(event, forcePlaybackRate);
        }
        video = v;
        if (!video) {
            speedIndicator.remove();
            return;
        }
        const container = video.parentElement;
        if (container && !container.contains(speedIndicator)) {
            container.style.position = 'relative';
            container.appendChild(speedIndicator);
        }
        video.addEventListener('ratechange', updateSpeedIndicator);
        for (const event of playbackEvents) video.addEventListener(event, forcePlaybackRate);
        forcePlaybackRate();
        updateSpeedIndicatorPosition();
    }

    // Watch for new video elements in the DOM
    const observer = new MutationObserver((mutations) => {
        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(node => {
                if (node.nodeType === 1 && node.isConnected) {
                    if (node.tagName === 'VIDEO') {
                        setupVideo(node);
                    } else {
                        const vid = node.querySelector && node.querySelector('video');
                        if (vid) setupVideo(vid);
                    }
                }
            });
        });
        if (video && !video.isConnected) setupVideo(document.querySelector('video'));
    });
    // Start observing for video elements in the DOM
    observer.observe(document, { childList: true, subtree: true });

    const initialVideo = document.querySelector('video');
    if (initialVideo) setupVideo(initialVideo);
    window.addEventListener('resize', updateSpeedIndicatorPosition);

    // Keyboard shortcuts for speed and indicator
    document.addEventListener('keydown', (event) => {
        if (!video?.isConnected || event.defaultPrevented || event.isComposing ||
            event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
        // Ignore if typing in input, textarea, or contenteditable
        const tag = event.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
        const key = event.key.toLowerCase();
        switch (key) {
            case 'd': speedUpVideo(); break;      // +0.1x
            case 's': slowDownVideo(); break;     // -0.1x
            case 'g': setFastSpeed(); break;      // 1.5x toggle
            case 'h': setFasterSpeed(); break;    // 1.8x toggle
            case 'r': resetSpeed(); break;        // 1.0x toggle/reset
            case 'v': toggleSpeedIndicator(); break; // Show/hide
        }
    });
})();
