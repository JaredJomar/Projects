// ==UserScript==
// @name Delete Thread
// @namespace http://tampermonkey.net/
// @version 0.1.4
// @description Delete thread on Perplexity by pressing the Delete key and confirming with Enter
// @author JJJ
// @match https://www.perplexity.ai/*
// @icon https://www.google.com/s2/favicons?sz=64&domain=perplexity.ai
// @grant none
// @license MIT
// ==/UserScript==

(function () {
    'use strict';

    const menuButton = '[data-testid="thread-dropdown-menu"]';
    const deleteAction = '[data-testid="thread-delete"]';
    const confirmButton = '[data-testid="thread-delete-confirm"]';
    const cancelButton = '[data-testid="thread-delete-nevermind"]';
    const dialogSelector = 'dialog, [role="dialog"], [role="alertdialog"]';
    let pending;

    function visible(element) {
        return element.getClientRects().length > 0 &&
            !element.closest('[hidden], [aria-hidden="true"], [inert]') &&
            (element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ??
                getComputedStyle(element).visibility === 'visible');
    }

    function visibleMatches(selector, root = document) {
        return [...root.querySelectorAll(selector)].filter(visible);
    }

    function usable(element) {
        return !element.matches(':disabled, [aria-disabled="true"], [data-disabled]');
    }

    function reset() {
        pending?.observer?.disconnect();
        pending = undefined;
    }

    function current(flow) {
        if (!flow || pending !== flow) return false;
        if (flow.url === location.href && (!flow.dialog || visible(flow.dialog))) return true;
        reset();
        return false;
    }

    function afterClick(flow, trigger, find, next, waitForRender = true) {
        const before = new Set(find());
        const deadline = performance.now() + 250;
        trigger.click();
        function check() {
            if (!current(flow)) return;
            const matches = find();
            if (matches.length === 1 && !before.has(matches[0])) {
                next(matches[0]);
            } else if (waitForRender && performance.now() < deadline) {
                setTimeout(check, 10);
            } else {
                reset();
            }
        }
        if (waitForRender) setTimeout(check, 0);
        else check();
    }

    function controls(trigger) {
        return trigger.getAttribute('aria-controls')?.trim().split(/\s+/).filter(Boolean) ?? [];
    }

    function wasClosed(records, dialog) {
        let cssChanges = 0;
        return records.some(record => {
            if (record.type === 'childList') {
                return [...record.removedNodes].some(node => node.contains(dialog));
            }
            if (!record.target.contains(dialog)) return false;
            // Prior values show semantic closes. Two style changes can hide and
            // reopen the dialog before its computed visibility can be checked.
            switch (record.attributeName) {
                case 'hidden':
                case 'inert': return record.oldValue !== null;
                case 'aria-hidden': return record.oldValue === 'true';
                case 'open': return record.oldValue === null && record.target.matches('dialog');
                case 'class':
                case 'style': return ++cssChanges > 1;
                default: return false;
            }
        });
    }

    function openDeletion(trigger) {
        const flow = pending = { url: location.href };
        const menuIds = controls(trigger);
        afterClick(flow, trigger, () => visibleMatches(deleteAction).filter(action => {
            if (menuIds.length) return menuIds.some(id => document.getElementById(id)?.contains(action));
            const menu = action.closest('[role="menu"]');
            return trigger.id && menu?.getAttribute('aria-labelledby')?.split(/\s+/).includes(trigger.id);
        }), action => {
            if (!usable(action)) {
                reset();
                return;
            }
            const dialogIds = controls(action);
            // An unlinked dialog must appear during the exact native Delete click.
            // A later opening is attributable only when the action names its dialog.
            afterClick(flow, action, () => visibleMatches(dialogSelector).filter(dialog =>
                !dialogIds.length || dialogIds.includes(dialog.id)), dialog => {
                if (visibleMatches(confirmButton, dialog).length !== 1) {
                    reset();
                    return;
                }
                flow.dialog = dialog;
                flow.observer = new MutationObserver(records => {
                    if (!current(flow)) return;
                    if (wasClosed(records, dialog)) {
                        reset();
                    }
                });
                flow.observer.observe(document.body, {
                    subtree: true, childList: true, attributes: true, attributeOldValue: true,
                    attributeFilter: ['hidden', 'aria-hidden', 'inert', 'class', 'style', 'open'],
                });
            }, dialogIds.length > 0);
        });
    }

    function consume(event) {
        event.preventDefault();
        event.stopImmediatePropagation();
    }

    window.navigation?.addEventListener('currententrychange', reset);
    window.addEventListener('popstate', reset);
    window.addEventListener('hashchange', reset);
    window.addEventListener('click', event => {
        if (event.isTrusted && pending && (!pending.dialog ||
            event.target.closest?.(confirmButton + ', ' + cancelButton))) reset();
    }, true);

    window.addEventListener('keydown', event => {
        const active = current(pending);
        const target = event.composedPath()[0];
        if (event.defaultPrevented || event.repeat || event.isComposing ||
            event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
            target.isContentEditable || target.closest?.('input, textarea, select, [role="textbox"]')) return;

        if (event.key === 'Delete') {
            if (active || visibleMatches(dialogSelector).length) return;
            const triggers = visibleMatches(menuButton);
            if (triggers.length !== 1 || !usable(triggers[0]) ||
                triggers[0].getAttribute('aria-expanded') === 'true') return;
            consume(event);
            openDeletion(triggers[0]);
        } else if (active && pending.dialog && (event.key === 'Enter' || event.key === 'Escape')) {
            const dialogs = visibleMatches(dialogSelector);
            if (dialogs.length !== 1 || dialogs[0] !== pending.dialog) return;
            const selector = event.key === 'Enter' ? confirmButton : cancelButton;
            const buttons = visibleMatches(selector, pending.dialog);
            const focusedButton = target.closest?.('button, [role="button"]');
            if (buttons.length !== 1 || !usable(buttons[0]) ||
                (event.key === 'Enter' && focusedButton && pending.dialog.contains(focusedButton) &&
                    focusedButton !== buttons[0])) return;
            consume(event);
            reset();
            buttons[0].click();
        }
    }, true);
})();
