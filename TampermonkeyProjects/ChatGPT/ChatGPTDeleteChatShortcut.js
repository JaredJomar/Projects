// ==UserScript==
// @name         ChatGPT Delete Chat Shortcut
// @namespace    http://tampermonkey.net/
// @version      0.0.3
// @description  Map Delete key to Ctrl+Shift+Delete for ChatGPT chat deletion
// @author       JJJ
// @match        https://chatgpt.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=chatgpt.com
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    // Configuration
    const CONFIG = {
        debugMode: false // Enable console logging for debugging
    };

    // Utility functions
    const log = (...args) => {
        if (CONFIG.debugMode) {
            console.log('[ChatGPT Delete Shortcut]', ...args);
        }
    };

    // Function to simulate Ctrl+Shift+Delete key combination
    const simulateCtrlShiftDelete = () => {
        // Create a synthetic keyboard event for Ctrl+Shift+Delete
        const event = new KeyboardEvent('keydown', {
            key: 'Delete',
            code: 'Delete',
            keyCode: 46,
            which: 46,
            ctrlKey: true,
            shiftKey: true,
            bubbles: true,
            cancelable: true
        });

        // One dispatch reaches body, document, and window through bubbling.
        document.body.dispatchEvent(event);
        log('Ctrl+Shift+Delete event dispatched');
    };

    // Keyboard event handler
    const handleKeyDown = (event) => {
        // Only trigger on the initial Delete keydown.
        if (event.defaultPrevented || event.isComposing || event.repeat || (event.key !== 'Delete' && event.keyCode !== 46)) {
            return;
        }

        // Don't trigger if modifiers are already pressed (to avoid conflicts)
        if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) {
            return;
        }

        const editing = element => element?.isContentEditable ||
            element?.closest?.('input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"]');
        if (editing(document.activeElement) || event.composedPath().some(editing) ||
            document.querySelector('dialog[open], [aria-modal="true"]:not([aria-hidden="true"])')) return;

        // Prevent default delete behavior
        event.preventDefault();
        event.stopPropagation();

        log('Delete key pressed, simulating Ctrl+Shift+Delete');
        simulateCtrlShiftDelete();
    };

    document.addEventListener('keydown', handleKeyDown, true);
})();
