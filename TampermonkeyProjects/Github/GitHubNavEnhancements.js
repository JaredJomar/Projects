// ==UserScript==
// @name         GitHub Nav Enhancements
// @namespace    http://tampermonkey.net/
// @version      0.0.4
// @description  Add Home, Explorer, Dashboard, Repositories, and Stars buttons to GitHub navigation breadcrumbs
// @author       JJJ
// @match        https://github.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=github.com
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    const STYLE_ID = 'gh-nav-enhancements-style';
    const TOOLBAR_SELECTOR = 'nav[aria-label="Breadcrumbs"]';
    const CONTAINER_ID = 'gh-nav-enhancements-container';
    const CONTAINER_SELECTOR = '#' + CONTAINER_ID;
    const BUTTON_IDS = ['home', 'explorer', 'dashboard', 'repo', 'stars'].map(name => 'gh-nav-' + name + '-button');
    const toolbars = new Set(document.querySelectorAll(TOOLBAR_SELECTOR));
    let activeToolbar = null;

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #gh-nav-enhancements-container {
                display: flex;
                gap: 8px;
                margin-left: 12px;
                align-items: center;
                flex-wrap: nowrap;
                flex-shrink: 1;
                min-width: 0;
                overflow: hidden;
            }
            .gh-nav-btn {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 6px 12px;
                font-size: 12px;
                font-weight: 500;
                color: var(--fgColor-default);
                text-decoration: none;
                background-color: transparent;
                border: 1px solid var(--borderColor-default);
                border-radius: var(--borderRadius-medium);
                cursor: pointer;
                transition: all 0.2s;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .gh-nav-btn:hover {
                background-color: var(--color-action-list-item-default-hover-bg);
                border-color: var(--borderColor-muted);
            }
            .gh-nav-btn svg {
                flex-shrink: 0;
                vertical-align: text-bottom;
            }

            /* Below this width: icon-only mode, no text labels */
            @media (max-width: 1400px) {
                #gh-nav-enhancements-container { gap: 4px; }
                .gh-nav-btn { padding: 6px 8px; }
                .gh-nav-btn span.gh-nav-label { display: none; }
            }

            /* Below this width: drop the least essential buttons to avoid overlap */
            @media (max-width: 1150px) {
                #gh-nav-repo-button,
                #gh-nav-stars-button { display: none; }
            }

            /* Below this width: only keep Home, hide the rest */
            @media (max-width: 950px) {
                #gh-nav-explorer-button,
                #gh-nav-dashboard-button { display: none; }
            }

            /* Very narrow: hide the whole block, same breakpoint GitHub itself
               uses to collapse its own nav into the hamburger menu */
            @media (max-width: 768px) {
                #gh-nav-enhancements-container { display: none; }
            }
        `;
        document.head.appendChild(style);
    }

    function getCurrentUsername() {
        const userHeader = document.querySelector('#global-nav-user-menu-header');
        if (userHeader) {
            const titleElement = userHeader.querySelector('[title]');
            if (titleElement && titleElement.title) {
                return titleElement.title.trim();
            }
        }

        const metaUser = document.querySelector('meta[name="user-login"]');
        if (metaUser && metaUser.content) {
            return metaUser.content.trim();
        }

        return null;
    }

    function addNavButtons(breadcrumbsNav) {
        const username = getCurrentUsername();
        if (!username) return;

        injectStyles();

        const buttonContainer = document.createElement('div');
        buttonContainer.id = CONTAINER_ID;

        function createNavButton(id, href, svgPath, label) {
            const btn = document.createElement('a');
            btn.id = id;
            btn.href = href;
            btn.className = 'btn btn-sm gh-nav-btn';
            btn.innerHTML = `
                <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="14" height="14"
                    fill="currentColor" display="inline-block" overflow="visible">
                    <path d="${svgPath}"></path>
                </svg>
                <span class="gh-nav-label">${label}</span>
            `;
            return btn;
        }

        const homePath = 'M7.25 2.359a1 1 0 0 1 1.5 0l5.25 5.896a.75.75 0 1 1-1.12.99L12.75 9.1V13.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1-.75-.75V11a.25.25 0 0 0-.25-.25h-1a.25.25 0 0 0-.25.25v2.5a.75.75 0 0 1-.75.75H4a.75.75 0 0 1-.75-.75V9.1l-.13.145a.75.75 0 0 1-1.12-.99Z';
        const explorerPath = 'M8.177.677A.75.75 0 0 1 8.75 0h4.5A1.75 1.75 0 0 1 15 1.75v4.5a.75.75 0 0 1-1.5 0V1.5h-4a.75.75 0 0 1-.677-.823ZM1.75 2h4.5a.75.75 0 0 1 0 1.5h-4a.25.25 0 0 0-.25.25v10c0 .138.112.25.25.25h10a.25.25 0 0 0 .25-.25v-4a.75.75 0 0 1 1.5 0v4A1.75 1.75 0 0 1 12.25 15h-10A1.75 1.75 0 0 1 .5 13.25v-10A1.75 1.75 0 0 1 2.25 1.5Zm11.78 1.72a.75.75 0 0 1 0 1.06L8.81 9.5a.75.75 0 1 1-1.06-1.06l4.72-4.72a.75.75 0 0 1 1.06 0Z';
        const dashboardPath = 'M2.5 1A1.5 1.5 0 0 0 1 2.5v3A1.5 1.5 0 0 0 2.5 7h3A1.5 1.5 0 0 0 7 5.5v-3A1.5 1.5 0 0 0 5.5 1h-3Zm0 1.5h3v3h-3v-3Zm8-1.5A1.5 1.5 0 0 0 9 2.5v3A1.5 1.5 0 0 0 10.5 7h3A1.5 1.5 0 0 0 15 5.5v-3A1.5 1.5 0 0 0 13.5 1h-3Zm0 1.5h3v3h-3v-3Zm-8 6A1.5 1.5 0 0 0 1 10v3A1.5 1.5 0 0 0 2.5 14.5h3A1.5 1.5 0 0 0 7 13v-3A1.5 1.5 0 0 0 5.5 8.5h-3Zm0 1.5h3v3h-3v-3Zm8-1.5A1.5 1.5 0 0 0 9 10v3a1.5 1.5 0 0 0 1.5 1.5h3A1.5 1.5 0 0 0 15 13v-3a1.5 1.5 0 0 0-1.5-1.5h-3Zm0 1.5h3v3h-3v-3Z';
        const repoPath = 'M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z';
        const starPath = 'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Zm0 2.445L6.615 5.5a.75.75 0 0 1-.564.41l-3.097.45 2.24 2.184a.75.75 0 0 1 .216.664l-.528 3.084 2.769-1.456a.75.75 0 0 1 .698 0l2.77 1.456-.53-3.084a.75.75 0 0 1 .216-.664l2.24-2.183-3.096-.45a.75.75 0 0 1-.564-.41L8 2.694Z';

        const [home, explorer, dashboard, repo, stars] = BUTTON_IDS;
        buttonContainer.appendChild(createNavButton(home, `https://github.com/${username}`, homePath, 'Home'));
        buttonContainer.appendChild(createNavButton(explorer, 'https://github.com/explore', explorerPath, 'Explorer'));
        buttonContainer.appendChild(createNavButton(dashboard, 'https://github.com/dashboard', dashboardPath, 'Dashboard'));
        buttonContainer.appendChild(createNavButton(repo, `https://github.com/${username}?tab=repositories`, repoPath, 'Repositories'));
        buttonContainer.appendChild(createNavButton(stars, `https://github.com/${username}?tab=stars`, starPath, 'Stars'));

        breadcrumbsNav.appendChild(buttonContainer);
    }

    function syncToolbar(mutations = []) {
        // During Turbo renders both toolbars can coexist, in either DOM order.
        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                if (node.nodeType !== Node.ELEMENT_NODE || !node.isConnected) continue;
                const added = Array.from(node.querySelectorAll(TOOLBAR_SELECTOR));
                if (node.matches(TOOLBAR_SELECTOR)) added.unshift(node);
                for (const toolbar of added) {
                    toolbars.delete(toolbar);
                    toolbars.add(toolbar);
                }
            }
        }

        let toolbar = null;
        for (const candidate of toolbars) {
            if (candidate.isConnected) toolbar = candidate;
            else toolbars.delete(candidate);
        }
        if (activeToolbar !== toolbar) {
            activeToolbar?.querySelector(':scope > ' + CONTAINER_SELECTOR)?.remove();
            activeToolbar = toolbar;
        }

        let existingGroup;
        for (const group of document.querySelectorAll(CONTAINER_SELECTOR)) {
            if (!existingGroup && group.parentElement === toolbar && group.children.length === BUTTON_IDS.length &&
                BUTTON_IDS.every((id, index) => group.children[index].matches('a#' + id))) {
                existingGroup = group;
            } else {
                group.remove();
            }
        }
        if (toolbar && !existingGroup) addNavButtons(toolbar);
    }

    const observer = new MutationObserver(syncToolbar);
    observer.observe(document, {
        childList: true,
        subtree: true,
    });
    syncToolbar();
})();
