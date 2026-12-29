// ==UserScript==
// @name         YouTube Channel AutoPlaylist Generator (API)
// @namespace    http://tampermonkey.net/
// @version      0.0.3
// @description  Generate custom playlists from YouTube channels using the YouTube Data API v3, separating videos and Shorts with sorting options
// @author       JJJ
// @match        https://www.youtube.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=youtube.com
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      www.googleapis.com
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    // Constants
    const STORAGE_KEYS = {
        API_KEY: 'yt_api_key'
    };

    const CSS_STYLES = `
        .aplaylist-chip-btn {
            margin-left: 8px;
            margin-right: 0px;
            background: transparent;
            border: none;
            outline: none;
            cursor: pointer;
            padding: 0;
        }
        .aplaylist-chip {
            padding: 8px 16px;
            border-radius: 20px;
            font-size: 14px;
            font-weight: 500;
            background: var(--yt-spec-badge-chip-background, #27243c);
            color: var(--yt-spec-text-primary, #fff);
            margin: 0;
            transition: background 0.2s;
        }
        .aplaylist-chip:hover {
            background: var(--yt-spec-button-chip-background-hover, #3a3660);
        }
        .yt-loading {
            text-align: center;
            padding: 20px;
            color: var(--yt-spec-text-primary);
            font-family: Roboto, Arial, sans-serif;
        }
        .yt-error {
            color: #cc0000;
            padding: 12px;
            text-align: center;
            background: #ffebee;
            border-radius: 4px;
            margin: 8px 0;
            font-family: Roboto, Arial, sans-serif;
        }
    `;

    // Helper Functions
    const getApiKey = () => GM_getValue(STORAGE_KEYS.API_KEY, '');
    const setApiKey = (key) => GM_setValue(STORAGE_KEYS.API_KEY, key);

    // Channel detection functions
    function getChannelId() {
        // During in-site navigation, page globals and metadata can still describe the previous channel.
        const path = window.location.pathname;
        const channel = path.match(/^\/(@[^/]+|(?:channel|c|user)\/[^/]+)\/videos\/?$/)?.[1];
        if (!channel) return null;
        try {
            return decodeURIComponent(channel.split('/').pop());
        } catch {
            return null;
        }
    }

    // Wait for page content to be ready
    function waitForElement(selector, timeout = 5000) {
        return new Promise((resolve) => {
            if (document.querySelector(selector)) {
                return resolve(document.querySelector(selector));
            }

            const observer = new MutationObserver((mutations) => {
                if (document.querySelector(selector)) {
                    observer.disconnect();
                    resolve(document.querySelector(selector));
                }
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true
            });

            setTimeout(() => {
                observer.disconnect();
                resolve(null);
            }, timeout);
        });
    }

    // YouTube API Service
    class YouTubeApiService {
        constructor(apiKey) {
            this.apiKey = apiKey;
            this.baseUrl = 'https://www.googleapis.com/youtube/v3';
            this.channelIdCache = new Map();
        }

        gmRequestJson(url) {
            return new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: 'GET',
                    url,
                    anonymous: true,
                    timeout: 30000,
                    onload: (response) => {
                        if (response.status === 200) {
                            try {
                                resolve(JSON.parse(response.responseText));
                            } catch {
                                reject(new Error('YouTube API returned invalid JSON'));
                            }
                        } else {
                            reject(new Error(`API Error: ${response.status} ${response.statusText}`));
                        }
                    },
                    onerror: () => reject(new Error('YouTube API network request failed')),
                    ontimeout: () => reject(new Error('YouTube API request timed out'))
                });
            });
        }

        async fetchChannelVideos(channelId, pageToken = '') {
            if (!channelId) {
                throw new Error('Channel identifier is required');
            }

            const url = `${this.baseUrl}/search?key=${this.apiKey}&channelId=${channelId}&part=snippet&maxResults=50&order=date&type=video${pageToken ? `&pageToken=${pageToken}` : ''}`;

            try {
                const response = await this.gmRequestJson(url);

                if (!response.items?.length) {
                    return { items: [], nextPageToken: null, pageInfo: { totalResults: 0 } };
                }

                const videoIds = response.items.map(item => item.id.videoId).filter(Boolean);
                if (!videoIds.length) {
                    return response;
                }

                const detailsUrl = `${this.baseUrl}/videos?key=${this.apiKey}&id=${videoIds.join(',')}&part=contentDetails,statistics`;
                const detailsResponse = await this.gmRequestJson(detailsUrl);

                response.items = response.items.map(item => {
                    const detail = detailsResponse.items?.find(video => video.id === item.id.videoId);
                    return {
                        ...item,
                        contentDetails: detail ? detail.contentDetails : null,
                        statistics: detail ? detail.statistics : null
                    };
                });

                return response;
            } catch (error) {
                console.error('Error fetching videos:', error);
                throw error;
            }
        }

        async resolveChannelId(channelId) {
            if (!channelId) {
                throw new Error('Channel identifier is required');
            }

            if (this.channelIdCache.has(channelId)) {
                return this.channelIdCache.get(channelId);
            }

            if (channelId.startsWith('UC')) {
                this.channelIdCache.set(channelId, channelId);
                return channelId;
            }

            const resolvedId = channelId.startsWith('@')
                ? await this.fetchChannelId('forHandle', channelId)
                : await this.fetchChannelId('forUsername', channelId) || await this.fetchChannelIdBySearch(channelId);

            if (resolvedId && resolvedId.startsWith('UC')) {
                console.log('Resolved channel ID:', resolvedId);
                this.channelIdCache.set(channelId, resolvedId);
                return resolvedId;
            }

            throw new Error(`Unable to resolve channel ID for ${channelId}`);
        }

        async fetchChannelId(filter, identifier) {
            const url = `${this.baseUrl}/channels?key=${this.apiKey}&${filter}=${encodeURIComponent(identifier)}&part=id`;
            const response = await this.gmRequestJson(url);
            return response.items?.[0]?.id || null;
        }

        async fetchChannelIdBySearch(query) {
            if (!query) return null;
            const encoded = encodeURIComponent(query);
            const url = `${this.baseUrl}/search?key=${this.apiKey}&part=id&type=channel&maxResults=1&q=${encoded}`;
            const response = await this.gmRequestJson(url);
            return response.items?.[0]?.id?.channelId || null;
        }

        async getAllChannelVideos(channelId, progressCallback) {
            let allVideos = [];
            let nextPageToken = '';
            let totalPages = 0;
            let currentPage = 0;

            const resolvedChannelId = await this.resolveChannelId(channelId);

            try {
                do {
                    const response = await this.fetchChannelVideos(resolvedChannelId, nextPageToken);
                    allVideos = [...allVideos, ...response.items];
                    nextPageToken = response.nextPageToken;

                    // Update progress
                    currentPage++;
                    if (currentPage === 1 && response.pageInfo?.totalResults) {
                        totalPages = Math.ceil(parseInt(response.pageInfo.totalResults, 10) / 50);
                    }
                    if (progressCallback) {
                        progressCallback(currentPage, totalPages);
                    }
                } while (nextPageToken);

                return allVideos;
            } catch (error) {
                throw error;
            }
        }

        parseDuration(duration) {
            const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
            const hours = (match[1] || '').replace('H', '');
            const minutes = (match[2] || '').replace('M', '');
            const seconds = (match[3] || '').replace('S', '');

            return (parseInt(hours || 0) * 3600) +
                (parseInt(minutes || 0) * 60) +
                parseInt(seconds || 0);
        }

        categorizeVideos(videos) {
            // Filter out any videos without duration info
            const validVideos = videos.filter(video => video.contentDetails?.duration);

            const all = validVideos;
            const shorts = validVideos.filter(video =>
                this.parseDuration(video.contentDetails.duration) <= 60
            );
            const regular = validVideos.filter(video =>
                this.parseDuration(video.contentDetails.duration) > 60
            );

            return { all, shorts, regular };
        }
    }

    // UI Manager
    class UIManager {
        constructor() {
            this.removeOldButtons();
        }

        removeOldButtons() {
            document.querySelectorAll('.aplaylist-chip-btn').forEach(el => el.remove());
        }

        createChipButton(label, clickHandler) {
            const wrapper = document.createElement('div');
            wrapper.className = 'ytChipBarViewModelChipWrapper';

            const chipView = document.createElement('chip-view-model');
            chipView.className = 'ytChipViewModelHost';

            const chipShape = document.createElement('chip-shape');
            chipShape.className = 'ytChipShapeHost';

            const btn = document.createElement('button');
            btn.className = 'ytChipShapeButtonReset';
            btn.type = 'button';
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-selected', 'false');

            const chipDiv = document.createElement('div');
            chipDiv.className = 'ytChipShapeChip ytChipShapeInactive ytChipShapeOnlyTextPadding';
            
            const textDiv = document.createElement('div');
            textDiv.textContent = label;
            chipDiv.appendChild(textDiv);

            btn.appendChild(chipDiv);
            chipShape.appendChild(btn);
            chipView.appendChild(chipShape);
            wrapper.appendChild(chipView);
            clickHandler && (btn.onclick = clickHandler);
            return wrapper;
        }

        addButtons(videosData, onSortChange) {
            const scrollContainer = document.querySelector('chip-bar-view-model .ytChipBarViewModelChipBarScrollContainer');
            if (!scrollContainer) return;
            const chips = scrollContainer;

            this.removeOldButtons();

            // Add video count to labels
            const buttons = [
                { label: `Play All (${videosData.all.length})`, data: videosData.all },
                { label: `Play Videos (${videosData.regular.length})`, data: videosData.regular },
                { label: `Play Shorts (${videosData.shorts.length})`, data: videosData.shorts }
            ];

            // Add buttons for each type
            buttons.forEach(({ label, data }) => {
                const btnWrapper = this.createChipButton(label, () => {
                    // Create a temporary container for the sort buttons
                    const sortContainer = document.createElement('div');
                    sortContainer.style.display = 'flex';
                    sortContainer.style.gap = '8px';

                    // Add sort buttons
                    const newestBtn = this.createChipButton('Newest First', () => {
                        onSortChange(data, 'newest');
                        sortContainer.remove();
                    });
                    const oldestBtn = this.createChipButton('Oldest First', () => {
                        onSortChange(data, 'oldest');
                        sortContainer.remove();
                    });

                    sortContainer.appendChild(newestBtn);
                    sortContainer.appendChild(oldestBtn);

                    // Insert after the clicked button
                    btnWrapper.parentNode.insertBefore(sortContainer, btnWrapper.nextSibling);
                });
                chips.appendChild(btnWrapper);
            });
        }

        createSortControl() {
            const sort = document.createElement('div');
            sort.className = 'yt-autoplaylist-sort';

            const select = document.createElement('select');
            select.onchange = (e) => {
                this.sortDirection = e.target.value;
                this.updateVideoList(this.currentVideosData);
            };

            ['newest', 'oldest'].forEach(option => {
                const opt = document.createElement('option');
                opt.value = option;
                opt.textContent = `${option.charAt(0).toUpperCase() + option.slice(1)} First`;
                opt.selected = this.sortDirection === option;
                select.appendChild(opt);
            });

            sort.appendChild(select);
            return sort;
        }

        createVideoList(videos) {
            const list = document.createElement('div');
            list.className = 'yt-autoplaylist-list';

            const sortedVideos = [...videos].sort((a, b) => {
                const dateA = new Date(a.snippet.publishedAt);
                const dateB = new Date(b.snippet.publishedAt);
                return this.sortDirection === 'newest' ? dateB - dateA : dateA - dateB;
            });

            sortedVideos.forEach(video => {
                const item = document.createElement('a');
                item.className = 'yt-video-item';
                item.href = `https://www.youtube.com/watch?v=${video.id.videoId}`;
                item.target = '_blank';
                item.rel = 'noopener noreferrer';

                const info = document.createElement('div');
                info.className = 'yt-video-info';

                const title = document.createElement('div');
                title.className = 'yt-video-title';
                title.textContent = video.snippet.title;

                const date = document.createElement('div');
                date.className = 'yt-video-date';
                date.textContent = new Date(video.snippet.publishedAt).toLocaleDateString();

                info.appendChild(title);
                info.appendChild(date);
                item.appendChild(info);
                list.appendChild(item);
            });

            return list;
        }

        showLoading() {
            if (this.listContainer) {
                const loading = document.createElement('div');
                loading.className = 'yt-loading';
                loading.textContent = 'Loading videos...';
                this.listContainer.replaceChildren(loading);
            }
        }

        showError(message) {
            if (this.listContainer) {
                const error = document.createElement('div');
                error.className = 'yt-error';
                error.textContent = message;
                this.listContainer.replaceChildren(error);
            }
        }

        render(videosData) {
            if (this.container) {
                this.container.remove();
            }

            this.container = this.createContainer();
            this.container.appendChild(this.createHeader());
            this.container.appendChild(this.createTabs(videosData));
            this.container.appendChild(this.createSortControl());

            this.listContainer = document.createElement('div');
            this.container.appendChild(this.listContainer);

            document.body.appendChild(this.container);

            this.currentVideosData = videosData;
            this.updateVideoList(videosData);
        }

        updateVideoList(videosData) {
            if (!this.listContainer) return;
            this.listContainer.replaceChildren();
            this.listContainer.appendChild(this.createVideoList(videosData[this.currentTab]));
        }

        switchTab(tab) {
            this.currentTab = tab;
            const tabs = document.querySelectorAll('.yt-autoplaylist-tab');
            tabs.forEach(t => t.classList.remove('active'));
            document.querySelector(`.yt-autoplaylist-tab:nth-child(${['all', 'regular', 'shorts'].indexOf(tab) + 1})`).classList.add('active');
        }
    }

    // Main Script
    class AutoPlaylistGenerator {
        constructor() {
            this.apiKey = getApiKey();
            this.apiService = null;
            this.uiManager = null;
            this.videosData = null;
            this.initialized = false;
            this.generation = 0;

            this.initialize();
        }

        async initialize() {
            // Add styles
            GM_addStyle(CSS_STYLES);

            // Register menu command for API key
            GM_registerMenuCommand('Set YouTube API Key', () => this.promptApiKey());

            // Initialize API if key exists
            if (this.apiKey) {
                this.apiService = new YouTubeApiService(this.apiKey);
            }

            // Start observer for page changes
            this.observePageChanges();
        }

        promptApiKey() {
            const key = prompt('Enter your YouTube Data API v3 Key:', this.apiKey);
            if (key) {
                this.apiKey = key;
                setApiKey(key);
                this.apiService = new YouTubeApiService(key);
                // Try to generate playlists if we're on a channel page
                this.checkAndGeneratePlaylists();
            }
        }

        observePageChanges() {
            // Watch for URL changes
            let lastUrl = location.href;
            new MutationObserver(() => {
                if (location.href !== lastUrl) {
                    lastUrl = location.href;
                    this.checkAndGeneratePlaylists();
                }
            }).observe(document, { subtree: true, childList: true });

            // Initial check
            this.checkAndGeneratePlaylists();
        }

        async checkAndGeneratePlaylists() {
            const generation = ++this.generation;
            if (!this.apiKey) {
                if (!this.initialized) {
                    this.promptApiKey();
                    this.initialized = true;
                }
                return;
            }

            const channelId = getChannelId();
            if (channelId) {
                // Wait for the chips container to be present
                const chips = await waitForElement('chip-bar-view-model .ytChipBarViewModelChipBarScrollContainer');
                if (!chips) {
                    console.log('Chips container not found');
                    return;
                }

                // Wait a bit for the page data to load
                await new Promise(resolve => setTimeout(resolve, 1000));

                if (generation === this.generation && getChannelId() === channelId) {
                    await this.generatePlaylists(channelId, generation);
                }
            }
        }

        async generatePlaylists(channelId, generation) {
            let loadingChip;
            try {
                if (!this.apiService) {
                    this.apiService = new YouTubeApiService(this.apiKey);
                }

                if (!this.uiManager) {
                    this.uiManager = new UIManager();
                }

                // Show loading message
                loadingChip = this.uiManager.createChipButton('Loading videos...', () => { });
                const scrollContainer = document.querySelector('chip-bar-view-model .ytChipBarViewModelChipBarScrollContainer');
                if (scrollContainer) {
                    scrollContainer.appendChild(loadingChip);
                } else {
                    console.log('Chips container not found, trying alternative selectors');
                    const alternativeChips = document.querySelector('ytd-feed-filter-chip-bar-renderer[page-subtype="channels"] #chips') 
                        || document.querySelector('#chips-content #chips') 
                        || document.querySelector('#chips');
                    if (alternativeChips) {
                        alternativeChips.appendChild(loadingChip);
                    } else {
                        console.error('No suitable container found for buttons');
                        return;
                    }
                }

                console.log('Starting to fetch videos for channel:', channelId);
                // Fetch all videos with progress updates
                const videos = await this.apiService.getAllChannelVideos(channelId, (current, total) => {
                    loadingChip.querySelector('div').textContent = `Loading... (Page ${current}/${total || '?'})`;
                    console.log(`Loading page ${current} of ${total || '?'}`);
                });
                if (generation !== this.generation || getChannelId() !== channelId) return;

                console.log(`Fetched ${videos.length} videos total`);
                // Process videos
                this.videosData = this.apiService.categorizeVideos(videos);

                // Show video buttons
                this.uiManager.addButtons(this.videosData, (videoList, sortOrder) => {
                    // Sort videos
                    const sortedVideos = [...videoList].sort((a, b) => {
                        const dateA = new Date(a.snippet.publishedAt);
                        const dateB = new Date(b.snippet.publishedAt);
                        return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
                    });

                    // Create and open playlist with sorted videos
                    const firstVideoId = sortedVideos[0]?.id.videoId;
                    if (firstVideoId) {
                        const playlistIds = sortedVideos.map(v => v.id.videoId);
                        window.location.href = `https://www.youtube.com/watch_videos?video_ids=${playlistIds.join(',')}`;
                    }
                });

            } catch (error) {
                if (generation !== this.generation || getChannelId() !== channelId) return;
                console.error('Error generating playlists:', error);
                const errorChip = this.uiManager.createChipButton('Error: Check API key and channel ID', () => { });
                const scrollContainer = document.querySelector('chip-bar-view-model .ytChipBarViewModelChipBarScrollContainer');
                if (scrollContainer) {
                    this.uiManager.removeOldButtons();
                    scrollContainer.appendChild(errorChip);
                    setTimeout(() => errorChip?.remove(), 5000);
                } else {
                    alert('Error generating playlists. Please check your API key and channel ID.');
                }
            } finally {
                loadingChip?.remove();
            }
        }
    }

    // Initialize the script
    new AutoPlaylistGenerator();
})();
