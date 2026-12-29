// ==UserScript==
// @name         AnimeFLV Enhancements
// @name:es      AnimeFLV Enhancements - Selector automático de servidor
// @namespace    http://tampermonkey.net/
// @version      0.2.4
// @description  Select video provider option automatically and add a Page Up button
// @description:es Selecciona automáticamente el servidor de video y añade un botón para subir al inicio
// @author       JJJ
// @match        *://*.animeflv.net/anime/*
// @match        *://*.animeflv.net/ver/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=animeflv.net
// @grant        GM.addStyle
// @grant        window.onurlchange
// @run-at       document-end
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    // Constants
    const LIST_SELECTOR = '.CapiTnv.nav.nav-pills';
    const STORAGE_KEY = 'selectedOption';

    // CSS styles for the custom menu and Page Up button
    const menuStyles = `
        #customMenu.animeflv-provider-menu {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background-color: white;
            border: 1px solid black;
            padding: 10px;
            z-index: 999999;
            box-shadow: 0 2px 10px rgba(0,0,0,0.2);
            border-radius: 5px;
            display: none;
        }

        .animeflv-provider-menu #optionDropdown {
            margin-bottom: 10px;
            padding: 5px;
            width: 200px;
        }

        .animeflv-provider-menu #confirmButton {
            padding: 5px 15px;
            background: #4CAF50;
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            width: 100%;
        }

        #animeflv-page-up {
            padding: 0.6em 2em;
            border: none;
            outline: none;
            color: rgb(255, 255, 255);
            background: #111;
            cursor: pointer;
            position: fixed;
            bottom: 20px;
            right: 100px;
            z-index: 9999;
            border-radius: 10px;
            user-select: none;
            -webkit-user-select: none;
            touch-action: manipulation;
            display: none;
        }

        #animeflv-page-up:before {
            content: "";
            background: linear-gradient(
                45deg,
                #ff0000,
                #ff7300,
                #fffb00,
                #48ff00,
                #00ffd5,
                #002bff,
                #7a00ff,
                #ff00c8,
                #ff0000
            );
            position: absolute;
            top: -2px;
            left: -2px;
            background-size: 400%;
            z-index: -1;
            filter: blur(5px);
            -webkit-filter: blur(5px);
            width: calc(100% + 4px);
            height: calc(100% + 4px);
            animation: glowing-button-85 20s linear infinite;
            transition: opacity 0.3s ease-in-out;
            border-radius: 10px;
        }

        @keyframes glowing-button-85 {
            0% {
                background-position: 0 0;
            }
            50% {
                background-position: 400% 0;
            }
            100% {
                background-position: 0 0;
            }
        }

        #animeflv-page-up:after {
            z-index: -1;
            content: "";
            position: absolute;
            width: 100%;
            height: 100%;
            background: #222;
            left: 0;
            top: 0;
            border-radius: 10px;
        }
    `;

    // Function to safely add styles
    async function addStyles(css) {
        try {
            if (typeof GM.addStyle === 'function') {
                await GM.addStyle(css);
            } else {
                const style = document.createElement('style');
                style.textContent = css;
                document.head.appendChild(style);
            }
        } catch (error) {
            console.error('Error adding styles:', error);
            const style = document.createElement('style');
            style.textContent = css;
            document.head.appendChild(style);
        }
    }

    const providerName = option => option.getAttribute('title') || option.textContent.trim();

    // Function to create the dropdown menu
    function createDropdownMenu(names) {
        const dropdownMenu = document.createElement('select');
        dropdownMenu.id = 'optionDropdown';

        names.forEach(name => {
            const dropdownOption = document.createElement('option');
            dropdownOption.value = name;
            dropdownOption.textContent = name;
            dropdownMenu.appendChild(dropdownOption);
        });

        return dropdownMenu;
    }

    function bindEpisode(path, { list, options, names }) {
        const isCurrent = () => location.pathname === path && list.isConnected && list.matches(LIST_SELECTOR)
            && options.every((option, index) => option.parentElement === list && providerName(option) === names[index]);
        const saved = localStorage.getItem(STORAGE_KEY);
        const savedOption = options[names.indexOf(saved)];
        const autoSelect = savedOption && setTimeout(() => {
            if (isCurrent()) savedOption.click();
        }, 1000);

        const listeners = new AbortController();
        const listenerOptions = { signal: listeners.signal };
        const customMenu = document.createElement('div');
        customMenu.id = 'customMenu';
        customMenu.className = 'animeflv-provider-menu';
        customMenu.style.display = 'none';

        const dropdownMenu = createDropdownMenu(names);
        if (savedOption) dropdownMenu.value = saved;

        const confirmButton = document.createElement('button');
        confirmButton.id = 'confirmButton';
        confirmButton.textContent = 'Confirmar';
        confirmButton.addEventListener('click', () => {
            if (!isCurrent()) return;
            const option = options[dropdownMenu.selectedIndex];
            if (!option) return;
            clearTimeout(autoSelect);
            localStorage.setItem(STORAGE_KEY, dropdownMenu.value);
            customMenu.style.display = 'none';
            option.click();
        }, listenerOptions);
        customMenu.append(dropdownMenu, confirmButton);

        const button = document.createElement('button');
        button.textContent = 'Page Up';
        button.id = 'animeflv-page-up';
        button.addEventListener('click', () => {
            if (isCurrent()) window.scrollTo({ top: 0, behavior: 'smooth' });
        }, listenerOptions);
        const updateButton = () => {
            button.style.display = window.scrollY > 100 ? 'block' : 'none';
        };
        updateButton();
        document.body.append(customMenu, button);

        window.addEventListener('scroll', updateButton, listenerOptions);
        document.addEventListener('keydown', event => {
            if (event.key !== 'F2' || event.repeat || !isCurrent()) return;
            const target = event.target;
            if (target.isContentEditable || target.closest?.('input, textarea, select')) return;
            customMenu.style.display = customMenu.style.display === 'none' ? 'block' : 'none';
        }, listenerOptions);

        return () => {
            clearTimeout(autoSelect);
            listeners.abort();
            customMenu.remove();
            button.remove();
        };
    }

    let path;
    let active;
    const providerOwners = new WeakMap();
    let stylesAdded = false;
    const observer = new MutationObserver(syncEpisode);

    function findProviders() {
        for (const list of document.querySelectorAll(LIST_SELECTOR)) {
            const options = [...list.querySelectorAll(':scope > li')];
            if (!options.length) continue;
            const names = options.map(providerName);
            // An unchanged subset of an earlier episode's list can linger during navigation.
            const owner = providerOwners.get(list);
            if (owner && path !== owner.path
                && options.every((option, index) => owner.names.get(option) === names[index])) continue;
            return { list, options, names };
        }
    }

    function syncEpisode() {
        const nextPath = location.pathname;
        const isEpisode = /^\/ver\/.+/.test(nextPath);
        if (nextPath !== path) {
            active?.dispose();
            active = undefined;
            observer.disconnect();
            path = nextPath;
            if (isEpisode) {
                observer.observe(document.body, {
                    subtree: true, childList: true, characterData: true, attributeFilter: ['class', 'title']
                });
            }
        }
        if (!isEpisode) return;

        const providers = findProviders();
        if (active && providers?.list === active.list && providers.options.length === active.options.length
            && providers.options.every((option, index) =>
                option === active.options[index] && providers.names[index] === active.names[index])) return;

        active?.dispose();
        active = undefined;
        if (!providers) return;

        if (!stylesAdded) {
            stylesAdded = true;
            addStyles(menuStyles);
        }
        providerOwners.set(providers.list, {
            path,
            names: new WeakMap(providers.options.map((option, index) => [option, providers.names[index]]))
        });
        active = { ...providers, dispose: bindEpisode(path, providers) };
    }

    window.addEventListener('urlchange', syncEpisode);
    window.addEventListener('popstate', syncEpisode);
    syncEpisode();
})();
