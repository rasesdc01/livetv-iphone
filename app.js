(function () {
  'use strict';

  const DEFAULT_PLAYLIST_URL = 'https://iptv-org.github.io/iptv/index.m3u';
  const DEFAULT_REMOTE_PROXY_URL = 'https://livetv-proxy.livetv-proxy.workers.dev';
  const DEFAULT_IP_PROXY_URL = 'https://livetv-ip-proxy.onrender.com';
  const STORAGE_KEYS = {
    favorites: 'livetv_v1_favorites',
    recents: 'livetv_v1_recents',
    theme: 'livetv_v1_theme',
    streamMode: 'livetv_v1_stream_mode',
    playlistUrl: 'livetv_v1_playlist_url',
    proxyUrl: 'livetv_v1_proxy_url',
    ipProxyUrl: 'livetv_v1_ip_proxy_url',
    desktopExpanded: 'livetv_v1_desktop_expanded',
  };

  const FEATURED_COUNTRY_PRIORITY = ['MX', 'ES', 'AR', 'CO', 'CL', 'PE', 'DO', 'US', 'GB', 'FR', 'DE', 'IT', 'BR', 'JP'];

  const CATEGORY_SVGS = {
    tv: '<rect x="2.5" y="5" width="19" height="13" rx="3"/><line x1="8" y1="21" x2="16" y2="21"/>',
    newspaper: '<path d="M4 5h14v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5z"/><path d="M18 9h2v9a2 2 0 0 1-2 2"/><line x1="8" y1="9" x2="14" y2="9"/><line x1="8" y1="13" x2="14" y2="13"/><line x1="8" y1="17" x2="12" y2="17"/>',
    sparkles: '<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
    sport: '<circle cx="12" cy="12" r="9"/><path d="M7.5 4.8a11 11 0 0 1 0 14.4"/><path d="M16.5 4.8a11 11 0 0 0 0 14.4"/><line x1="3" y1="12" x2="21" y2="12"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><line x1="7" y1="4" x2="7" y2="20"/><line x1="17" y1="4" x2="17" y2="20"/><line x1="3" y1="12" x2="21" y2="12"/>',
    clapper: '<path d="M4 9h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9z"/><path d="M4 9l2-5h12l2 5"/><line x1="9" y1="4" x2="11" y2="9"/><line x1="14" y1="4" x2="16" y2="9"/>',
    music: '<path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>',
    star: '<polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3"/>',
    wand: '<path d="M15 4l5 5L8 21l-5-5L15 4z"/><path d="M12 7l5 5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><line x1="3" y1="12" x2="21" y2="12"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3z"/>',
    flame: '<path d="M12 3c2.5 3.2 6 6.2 6 10.2a6 6 0 1 1-12 0c0-2.5 1.3-4.8 3-6.6.4 1.6 1.5 2.6 2.6 2.9-.5-2.1-.2-4.4.4-6.5z"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><circle cx="9" cy="9.5" r="1" fill="currentColor"/><circle cx="15" cy="9.5" r="1" fill="currentColor"/>',
    chart: '<line x1="4" y1="20" x2="20" y2="20"/><rect x="6" y="12" width="3" height="6"/><rect x="11" y="8" width="3" height="10"/><rect x="16" y="5" width="3" height="13"/>',
    atom: '<circle cx="12" cy="12" r="1.5" fill="currentColor"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(35 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-35 12 12)"/>',
    theater: '<path d="M4 5h16v8a8 8 0 0 1-16 0V5z"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="M9.5 14a3 3 0 0 0 5 0"/>',
    heart: '<path d="M12 20s-7.5-4.7-9-9.4C1.9 7.2 4.4 4 7.7 4c1.9 0 3.4 1 4.3 2.4C12.9 5 14.4 4 16.3 4c3.3 0 5.8 3.2 4.7 6.6-1.5 4.7-9 9.4-9 9.4z"/>',
    utensils: '<path d="M6 3v7a2 2 0 0 0 4 0V3"/><line x1="8" y1="3" x2="8" y2="21"/><path d="M16 3v18"/><path d="M16 3c2 2 2 5 0 7"/>',
    plane: '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>',
    cloud: '<path d="M17.5 18H7a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 9a3.5 3.5 0 0 1 .5 9z"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="16.5" cy="9" r="2.2"/><path d="M15.5 14a4.5 4.5 0 0 1 5.5 5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
    car: '<path d="M5 13l1.5-5h11L19 13v5h-2v-1.5H7V18H5v-5z"/><circle cx="7.5" cy="14.5" r="1"/><circle cx="16.5" cy="14.5" r="1"/>',
    bag: '<path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    building: '<rect x="5" y="4" width="14" height="17" rx="1.5"/><line x1="9" y1="8" x2="9.01" y2="8"/><line x1="15" y1="8" x2="15.01" y2="8"/><line x1="9" y1="12" x2="9.01" y2="12"/><line x1="15" y1="12" x2="15.01" y2="12"/><path d="M10 21v-4h4v4"/>',
    landmark: '<polygon points="12 3 3 8 21 8"/><line x1="5" y1="10" x2="5" y2="18"/><line x1="10" y1="10" x2="10" y2="18"/><line x1="14" y1="10" x2="14" y2="18"/><line x1="19" y1="10" x2="19" y2="18"/><line x1="3" y1="20" x2="21" y2="20"/>',
    leaf: '<path d="M19 4C11 4 5 9.5 5 17v2h2c7.5 0 12-6 12-15z"/><path d="M5 19l8-8"/>',
    wave: '<path d="M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
    bolt: '<polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  };

  function getCategorySvg(iconKey) {
    const paths = CATEGORY_SVGS[iconKey] || CATEGORY_SVGS.grid;
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  const state = {
    activeTab: 'explore',
    favTab: 'favorites',
    channels: [],
    channelMap: new Map(),
    filtered: [],
    categories: [],
    countries: [],
    favorites: new Set(readJsonStorage(STORAGE_KEYS.favorites, [])),
    recents: readJsonStorage(STORAGE_KEYS.recents, []),
    theme: localStorage.getItem(STORAGE_KEYS.theme) || 'dark',
    streamMode: localStorage.getItem(STORAGE_KEYS.streamMode) || 'auto',
    playlistUrl: localStorage.getItem(STORAGE_KEYS.playlistUrl) || DEFAULT_PLAYLIST_URL,
    proxyUrl: localStorage.getItem(STORAGE_KEYS.proxyUrl) || DEFAULT_REMOTE_PROXY_URL,
    ipProxyUrl: localStorage.getItem(STORAGE_KEYS.ipProxyUrl) || DEFAULT_IP_PROXY_URL,
    desktopExpanded: localStorage.getItem(STORAGE_KEYS.desktopExpanded) === '1',
    hasLocalBackend: false,
    proxyType: 'none', // 'none' | 'local' | 'remote'
    lanUrl: window.location.origin,
    filters: {
      query: '',
      country: '',
      category: '',
      hdOnly: false,
      httpsOnly: false,
      noGeoOnly: false,
    },
    currentChannel: null,
    playerOpen: false,
    toastTimer: null,
  };

  // Referencias DOM
  const els = {
    desktopToggle: document.getElementById('desktop-mode-toggle'),
    desktopLabel: document.getElementById('desktop-mode-label'),
    iosClock: document.getElementById('ios-clock'),
    toast: document.getElementById('ios-toast'),

    views: {
      explore: document.getElementById('view-explore'),
      channels: document.getElementById('view-channels'),
      favorites: document.getElementById('view-favorites'),
      settings: document.getElementById('view-settings'),
    },
    tabBar: document.getElementById('tab-bar'),
    tabButtons: Array.from(document.querySelectorAll('.tab-item[data-tab]')),

    exploreScroll: document.getElementById('explore-scroll'),
    exploreSearchJump: document.getElementById('explore-search-jump'),
    exploreLivePill: document.getElementById('explore-live-pill'),
    exploreLoading: document.getElementById('explore-loading'),
    exploreError: document.getElementById('explore-error'),
    exploreErrorMsg: document.getElementById('explore-error-msg'),
    exploreRetryBtn: document.getElementById('explore-retry-btn'),
    exploreContent: document.getElementById('explore-content'),
    featuredCarousel: document.getElementById('featured-carousel'),
    recentSection: document.getElementById('recent-section'),
    recentCarousel: document.getElementById('recent-carousel'),
    exploreCategories: document.getElementById('explore-categories'),
    exploreCountries: document.getElementById('explore-countries'),
    seeAllHdBtn: document.getElementById('see-all-hd-btn'),
    seeAllRecentsBtn: document.getElementById('see-all-recents-btn'),
    seeAllCategoriesBtn: document.getElementById('see-all-categories-btn'),
    seeAllCountriesBtn: document.getElementById('see-all-countries-btn'),

    channelsScroll: document.getElementById('channels-scroll'),
    channelsSpacer: document.getElementById('channels-spacer'),
    channelsWindow: document.getElementById('channels-window'),
    channelsEmpty: document.getElementById('channels-empty'),
    channelsEmptyReset: document.getElementById('channels-empty-reset'),
    channelsCountBadge: document.getElementById('channels-count-badge'),
    channelsRandomBtn: document.getElementById('channels-random-btn'),
    searchInput: document.getElementById('channel-search-input'),
    searchClear: document.getElementById('channel-search-clear'),
    filterCountryBtn: document.getElementById('filter-country-btn'),
    filterCountryLabel: document.getElementById('filter-country-label'),
    filterCategoryBtn: document.getElementById('filter-category-btn'),
    filterCategoryLabel: document.getElementById('filter-category-label'),
    filterHdBtn: document.getElementById('filter-hd-btn'),
    filterHttpsBtn: document.getElementById('filter-https-btn'),
    filterNoGeoBtn: document.getElementById('filter-nogeo-btn'),
    filterResetBtn: document.getElementById('filter-reset-btn'),

    favoritesScroll: document.getElementById('favorites-scroll'),
    favoritesListWrap: document.getElementById('favorites-list-wrap'),
    favoritesList: document.getElementById('favorites-list'),
    favoritesEmpty: document.getElementById('favorites-empty'),
    favoritesEmptyIcon: document.getElementById('favorites-empty-icon'),
    favoritesEmptyTitle: document.getElementById('favorites-empty-title'),
    favoritesEmptyDesc: document.getElementById('favorites-empty-desc'),
    favoritesClearBtn: document.getElementById('favorites-clear-btn'),
    favoritesGoExplore: document.getElementById('favorites-go-explore'),
    favSegmented: document.getElementById('fav-segmented'),
    favSegButtons: Array.from(document.querySelectorAll('.seg-btn[data-fav-tab]')),

    settingsScroll: document.getElementById('settings-scroll'),
    qrContainer: document.getElementById('qr-container'),
    installUrlText: document.getElementById('install-url-text'),
    copyInstallUrlBtn: document.getElementById('copy-install-url-btn'),
    themeSegmented: document.getElementById('theme-segmented'),
    themeSegButtons: Array.from(document.querySelectorAll('#theme-segmented .seg-btn')),
    streamModeSegmented: document.getElementById('stream-mode-segmented'),
    streamModeSegButtons: Array.from(document.querySelectorAll('#stream-mode-segmented .seg-btn')),
    proxyStatusDesc: document.getElementById('proxy-status-desc'),
    remoteProxyInput: document.getElementById('remote-proxy-input'),
    saveProxyBtn: document.getElementById('save-proxy-btn'),
    clearProxyBtn: document.getElementById('clear-proxy-btn'),
    ipProxyInput: document.getElementById('ip-proxy-input'),
    saveIpProxyBtn: document.getElementById('save-ip-proxy-btn'),
    clearIpProxyBtn: document.getElementById('clear-ip-proxy-btn'),
    ipProxyStatusDesc: document.getElementById('ip-proxy-status-desc'),
    statChannels: document.getElementById('stat-channels'),
    statCountries: document.getElementById('stat-countries'),
    statCategories: document.getElementById('stat-categories'),
    refreshPlaylistBtn: document.getElementById('refresh-playlist-btn'),
    customM3uInput: document.getElementById('custom-m3u-input'),
    loadCustomM3uBtn: document.getElementById('load-custom-m3u-btn'),
    resetM3uBtn: document.getElementById('reset-m3u-btn'),

    miniPlayer: document.getElementById('mini-player'),
    miniPlayerTap: document.getElementById('mini-player-tap'),
    miniThumb: document.getElementById('mini-thumb'),
    miniTitle: document.getElementById('mini-title'),
    miniStatusText: document.getElementById('mini-status-text'),
    miniPlayBtn: document.getElementById('mini-play-btn'),
    miniPlayIcon: document.getElementById('mini-play-icon'),
    miniCloseBtn: document.getElementById('mini-close-btn'),

    playerSheet: document.getElementById('player-sheet'),
    playerGrabber: document.getElementById('player-grabber'),
    playerHeader: document.querySelector('#player-sheet .player-header'),
    playerMinimizeBtn: document.getElementById('player-minimize-btn'),
    playerStatusLabel: document.getElementById('player-status-label'),
    playerHeaderName: document.getElementById('player-header-name'),
    playerFavBtn: document.getElementById('player-fav-btn'),
    playerFavIcon: document.getElementById('player-fav-icon'),
    playerVideoStage: document.getElementById('player-video-stage'),
    playerAmbientGlow: document.getElementById('player-ambient-glow'),
    video: document.getElementById('tv-video'),
    playerSpinner: document.getElementById('player-spinner'),
    playerTapPlay: document.getElementById('player-tap-play'),
    playerBigPlayBtn: document.getElementById('player-big-play-btn'),
    playerErrorOverlay: document.getElementById('player-error-overlay'),
    playerErrorText: document.getElementById('player-error-text'),
    playerRetryBtn: document.getElementById('player-retry-btn'),
    playerSwitchModeBtn: document.getElementById('player-switch-mode-btn'),
    playerCopyUrlBtn: document.getElementById('player-copy-url-btn'),
    playerErrorNextBtn: document.getElementById('player-error-next-btn'),
    playerLogoWrap: document.getElementById('player-logo-wrap'),
    playerChannelName: document.getElementById('player-channel-name'),
    playerChannelSub: document.getElementById('player-channel-sub'),
    playerBadges: document.getElementById('player-badges'),
    ctrlPrev: document.getElementById('ctrl-prev'),
    ctrlPlay: document.getElementById('ctrl-play'),
    ctrlPlayIcon: document.getElementById('ctrl-play-icon'),
    ctrlPlayLabel: document.getElementById('ctrl-play-label'),
    ctrlMute: document.getElementById('ctrl-mute'),
    ctrlMuteIcon: document.getElementById('ctrl-mute-icon'),
    ctrlMuteLabel: document.getElementById('ctrl-mute-label'),
    ctrlPip: document.getElementById('ctrl-pip'),
    ctrlAirplay: document.getElementById('ctrl-airplay'),
    ctrlFullscreen: document.getElementById('ctrl-fullscreen'),
    ctrlNext: document.getElementById('ctrl-next'),
    playerRouteLabel: document.getElementById('player-route-label'),
    playerToggleProxyBtn: document.getElementById('player-toggle-proxy-btn'),
    playerRelatedList: document.getElementById('player-related-list'),

    countrySheet: document.getElementById('country-sheet'),
    countrySearchInput: document.getElementById('country-search-input'),
    countrySheetList: document.getElementById('country-sheet-list'),
    categorySheet: document.getElementById('category-sheet'),
    categorySheetList: document.getElementById('category-sheet-list'),
  };

  // ===== UTILIDADES DE INTERFAZ =====
  function formatNumber(n) {
    return Number(n || 0).toLocaleString('es-MX');
  }

  function updateSegmentedThumb(container, activeIndex, totalCount) {
    if (!container) return;
    if (totalCount) container.style.setProperty('--seg-count', String(totalCount));
    container.style.setProperty('--seg-index', String(Math.max(0, activeIndex)));
  }

  function setMiniPlayerVisible(visible) {
    els.miniPlayer.classList.toggle('hidden', !visible);
    document.body.classList.toggle('has-mini-player', Boolean(visible));
  }

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 2400);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (_) {
      return false;
    }
  }

  function renderMonogramHtml(channel) {
    const mono = window.M3UParser.getMonogram(channel.cleanName);
    return `<div class="monogram-badge" style="background:linear-gradient(135deg, ${mono.gradient[0]}, ${mono.gradient[1]})">${escapeHtml(mono.initials)}</div>`;
  }

  function renderLogoHtml(channel) {
    if (!channel.logo) {
      return renderMonogramHtml(channel);
    }
    return `<img src="${escapeHtml(channel.logo)}" alt="${escapeHtml(channel.cleanName)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-channel-logo="${escapeHtml(channel.id)}">`;
  }

  function attachLogoFallbacks(container) {
    const imgs = container.querySelectorAll('img[data-channel-logo]');
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      if (img.dataset.boundError) continue;
      img.dataset.boundError = '1';
      img.addEventListener(
        'error',
        function () {
          const id = this.getAttribute('data-channel-logo');
          const ch = state.channelMap.get(id);
          const fallbackName = ch ? ch.cleanName : this.alt || 'TV';
          const mono = window.M3UParser.getMonogram(fallbackName);
          const div = document.createElement('div');
          div.className = 'monogram-badge';
          div.style.background = `linear-gradient(135deg, ${mono.gradient[0]}, ${mono.gradient[1]})`;
          div.textContent = mono.initials;
          if (this.parentNode) this.parentNode.replaceChild(div, this);
        },
        { once: true }
      );
    }
  }

  function renderChannelRowHtml(channel) {
    const isFav = state.favorites.has(channel.id);
    const starFill = isFav ? 'currentColor' : 'none';
    const badges = [];
    if (channel.quality) {
      badges.push(`<span class="mini-tag ${channel.isHD ? 'hd' : ''}">${escapeHtml(channel.quality)}</span>`);
    } else if (channel.isHD) {
      badges.push('<span class="mini-tag hd">HD</span>');
    }
    if (channel.geoBlocked) {
      badges.push('<span class="mini-tag geo">GEO</span>');
    }
    if (channel.format === 'dash') {
      badges.push('<span class="mini-tag">DASH</span>');
    } else if (channel.format === 'unsupported') {
      badges.push('<span class="mini-tag">RTMP</span>');
    }

    return `
      <div class="channel-row" data-channel-id="${escapeHtml(channel.id)}" role="button" tabindex="0">
        <div class="channel-logo-box">${renderLogoHtml(channel)}</div>
        <div class="channel-row-body">
          <div class="channel-row-top">
            <span class="channel-row-name">${escapeHtml(channel.cleanName)}</span>
          </div>
          <div class="channel-row-sub">${escapeHtml(channel.flag)} ${escapeHtml(channel.countryName)} · ${escapeHtml(channel.primaryCategoryLabel)}</div>
        </div>
        <div class="channel-row-badges">${badges.join('')}</div>
        <button class="row-fav-btn ${isFav ? 'is-fav' : ''}" data-fav-id="${escapeHtml(channel.id)}" type="button" aria-label="Favorito">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="${starFill}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3"></polygon>
          </svg>
        </button>
      </div>
    `;
  }

  // ===== LISTA VIRTUALIZADA PARA +11,400 CANALES =====
  class VirtualChannelList {
    constructor(scrollEl, spacerEl, windowEl) {
      this.scrollEl = scrollEl;
      this.spacerEl = spacerEl;
      this.windowEl = windowEl;
      this.ROW_HEIGHT = 72;
      this.OVERSCAN = 8;
      this.items = [];
      this.lastStart = -1;
      this.lastEnd = -1;
      this.rafPending = false;

      this.scrollEl.addEventListener('scroll', () => {
        if (!this.rafPending) {
          this.rafPending = true;
          requestAnimationFrame(() => {
            this.rafPending = false;
            this.render(false);
          });
        }
      });

      this.windowEl.addEventListener('click', (e) => {
        const favBtn = e.target.closest('.row-fav-btn');
        if (favBtn) {
          e.stopPropagation();
          const favId = favBtn.getAttribute('data-fav-id');
          if (favId) toggleFavorite(favId);
          return;
        }
        const row = e.target.closest('.channel-row');
        if (row) {
          const chId = row.getAttribute('data-channel-id');
          const ch = state.channelMap.get(chId);
          if (ch) openPlayer(ch);
        }
      });

      window.addEventListener('resize', () => this.refresh());
    }

    setItems(items, resetScroll = true) {
      this.items = items || [];
      this.spacerEl.style.height = `${this.items.length * this.ROW_HEIGHT}px`;
      if (resetScroll) {
        this.scrollEl.scrollTop = 0;
      }
      this.lastStart = -1;
      this.lastEnd = -1;
      this.render(true);
    }

    refresh() {
      this.lastStart = -1;
      this.lastEnd = -1;
      this.render(true);
    }

    render(force) {
      if (this.items.length === 0) {
        this.windowEl.innerHTML = '';
        els.channelsEmpty.classList.remove('hidden');
        return;
      }
      els.channelsEmpty.classList.add('hidden');

      const viewportH = this.scrollEl.clientHeight || 640;
      const scrollTop = this.scrollEl.scrollTop || 0;
      const startIdx = Math.max(0, Math.floor(scrollTop / this.ROW_HEIGHT) - this.OVERSCAN);
      const visibleCount = Math.ceil(viewportH / this.ROW_HEIGHT) + this.OVERSCAN * 2;
      const endIdx = Math.min(this.items.length, startIdx + visibleCount);

      if (!force && startIdx === this.lastStart && endIdx === this.lastEnd) {
        return;
      }
      this.lastStart = startIdx;
      this.lastEnd = endIdx;

      this.windowEl.style.transform = `translateY(${startIdx * this.ROW_HEIGHT}px)`;
      let html = '';
      for (let i = startIdx; i < endIdx; i++) {
        html += renderChannelRowHtml(this.items[i]);
      }
      this.windowEl.innerHTML = html;
      attachLogoFallbacks(this.windowEl);
    }
  }

  const virtualList = new VirtualChannelList(els.channelsScroll, els.channelsSpacer, els.channelsWindow);

  // ===== TEMA Y MARCO ESCRITORIO =====
  function applyTheme(theme) {
    state.theme = theme;
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    document.documentElement.setAttribute('data-theme', theme);
    let activeIdx = 1;
    els.themeSegButtons.forEach((btn, idx) => {
      const isMatch = btn.dataset.themeVal === theme;
      if (isMatch) activeIdx = idx;
      btn.classList.toggle('is-active', isMatch);
    });
    updateSegmentedThumb(els.themeSegmented, activeIdx, els.themeSegButtons.length);
  }

  function applyDesktopMode(expanded) {
    state.desktopExpanded = expanded;
    localStorage.setItem(STORAGE_KEYS.desktopExpanded, expanded ? '1' : '0');
    document.body.classList.toggle('is-expanded', expanded);
    if (els.desktopLabel) {
      els.desktopLabel.textContent = expanded ? 'Vista iPhone' : 'Vista expandida';
    }
    requestAnimationFrame(() => virtualList.refresh());
  }

  function updateClock() {
    if (!els.iosClock) return;
    const now = new Date();
    const h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, '0');
    els.iosClock.textContent = `${h}:${m}`;
  }

  // ===== NAVEGACIÓN Y HEADER COLAPSABLE =====
  function switchTab(tabName) {
    if (!els.views[tabName]) return;
    state.activeTab = tabName;

    Object.keys(els.views).forEach((key) => {
      els.views[key].classList.toggle('is-active', key === tabName);
    });
    let activeIdx = 0;
    els.tabButtons.forEach((btn, idx) => {
      const active = btn.dataset.tab === tabName;
      if (active) activeIdx = idx;
      btn.classList.toggle('is-active', active);
      if (active) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
    if (els.tabBar) {
      els.tabBar.style.setProperty('--tab-index', String(activeIdx));
    }

    if (tabName === 'channels') {
      requestAnimationFrame(() => virtualList.refresh());
    } else if (tabName === 'favorites') {
      renderFavoritesView();
    }
  }

  function bindCollapsibleHeader(scrollEl, viewEl) {
    const header = viewEl.querySelector('.nav-header');
    if (!scrollEl || !header) return;
    scrollEl.addEventListener(
      'scroll',
      () => {
        header.classList.toggle('is-scrolled', scrollEl.scrollTop > 24);
      },
      { passive: true }
    );
  }

  // ===== BACKEND / QR / MODO DE REPRODUCCIÓN =====
  function renderQrCode(url) {
    if (!els.qrContainer || typeof window.qrcode !== 'function') return;
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      els.qrContainer.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    } catch (_) {
      els.qrContainer.textContent = 'QR';
    }
  }

  function normalizeProxyBase(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      let cleanPath = parsed.pathname.replace(/\/+$/, '');
      cleanPath = cleanPath.replace(/\/api\/(proxy|info|playlist)$/i, '');
      return `${parsed.origin}${cleanPath}`.replace(/\/+$/, '');
    } catch (_) {
      return '';
    }
  }

  async function probeProxy(baseUrl, timeoutMs = 4000) {
    const prefix = baseUrl ? baseUrl.replace(/\/+$/, '') : '';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${prefix}/api/info`, { signal: controller.signal, cache: 'no-store' });
      clearTimeout(timer);
      if (!res.ok) return null;
      const info = await res.json();
      if (info && info.proxy === true) return info;
      return null;
    } catch (_) {
      clearTimeout(timer);
      return null;
    }
  }

  function updateStreamModeUI() {
    window.LivePlayer.setMode(state.streamMode);
    let activeIdx = 0;
    els.streamModeSegButtons.forEach((btn, idx) => {
      const isMatch = btn.dataset.streamMode === state.streamMode;
      if (isMatch) activeIdx = idx;
      btn.classList.toggle('is-active', isMatch);
    });
    updateSegmentedThumb(els.streamModeSegmented, activeIdx, els.streamModeSegButtons.length);

    if (state.proxyType === 'local') {
      els.proxyStatusDesc.textContent =
        'Servidor proxy local activo (/api/proxy). Modo Inteligente evita bloqueos CORS y reproduce streams HTTP en iPhone y escritorio.';
    } else if (state.proxyType === 'remote') {
      const hybridNote = state.ipProxyUrl
        ? ' + respaldo automático para IPs directas activo.'
        : ' (para canales con IP numérica como FUTV, añade un proxy de respaldo abajo).';
      els.proxyStatusDesc.textContent =
        `Proxy HTTPS en la nube activo (${state.proxyUrl})${hybridNote}`;
    } else {
      els.proxyStatusDesc.textContent =
        'Modo estático (sin proxy). Reproduce streams HTTPS directos con soporte CORS. Configura abajo tu Cloudflare Worker para ver canales HTTP en Wi-Fi o datos.';
    }

    if (els.ipProxyStatusDesc) {
      els.ipProxyStatusDesc.textContent = state.ipProxyUrl
        ? `Respaldo automático activo (${state.ipProxyUrl}): se usa solo cuando el canal apunta a una IP directa o el Worker principal falla.`
        : 'Opcional: se usa automáticamente solo en canales que transmiten por IP numérica (como FUTV).';
    }
  }

  async function initServerInfo() {
    state.hasLocalBackend = false;
    state.proxyType = 'none';
    state.lanUrl = window.location.href.split('#')[0];
    window.LivePlayer.setHasProxy(false);
    window.LivePlayer.setProxyBaseUrl('');
    window.LivePlayer.setIpProxyBaseUrl('');

    const host = (window.location.hostname || '').toLowerCase();
    const isKnownStaticHost =
      host.endsWith('.github.io') ||
      host.endsWith('.netlify.app') ||
      host.endsWith('.pages.dev') ||
      host.endsWith('.vercel.app');

    let connected = false;
    if (!isKnownStaticHost) {
      const localInfo = await probeProxy('', 2000);
      if (localInfo) {
        state.hasLocalBackend = true;
        state.proxyType = 'local';
        state.lanUrl = localInfo.lan_url || window.location.href.split('#')[0];
        window.LivePlayer.setHasProxy(true);
        connected = true;
      }
    }

    const normalizedRemote = normalizeProxyBase(state.proxyUrl);
    if (!connected && normalizedRemote) {
      const remoteInfo = await probeProxy(normalizedRemote, 4000);
      if (remoteInfo) {
        state.hasLocalBackend = true;
        state.proxyType = 'remote';
        state.proxyUrl = normalizedRemote;
        window.LivePlayer.setProxyBaseUrl(normalizedRemote);
        window.LivePlayer.setHasProxy(true);
      }
    }

    const normalizedIpProxy = normalizeProxyBase(state.ipProxyUrl);
    if (!connected && normalizedIpProxy) {
      state.ipProxyUrl = normalizedIpProxy;
      window.LivePlayer.setIpProxyBaseUrl(normalizedIpProxy);
      if (!state.hasLocalBackend) {
        state.hasLocalBackend = true;
        state.proxyType = 'remote';
        window.LivePlayer.setHasProxy(true);
      }
    }

    if (els.remoteProxyInput) {
      els.remoteProxyInput.value = state.proxyUrl || '';
    }
    if (els.ipProxyInput) {
      els.ipProxyInput.value = state.ipProxyUrl || '';
    }

    if (els.installUrlText) {
      els.installUrlText.textContent = state.lanUrl;
    }
    renderQrCode(state.lanUrl);
    updateStreamModeUI();
  }

  // ===== CARGA DEL CATÁLOGO M3U =====
  async function loadPlaylist(forceRefresh = false) {
    els.exploreLoading.classList.remove('hidden');
    els.exploreError.classList.add('hidden');
    els.exploreContent.classList.add('hidden');
    els.exploreLivePill.textContent = 'Cargando…';

    const targetUrl = state.playlistUrl || DEFAULT_PLAYLIST_URL;
    let fetchUrl = targetUrl;
    let fallbackProxyPlaylistUrl = '';

    if (state.proxyType === 'local') {
      fetchUrl = `/api/playlist?url=${encodeURIComponent(targetUrl)}&refresh=${forceRefresh ? '1' : '0'}`;
    } else if (state.proxyType === 'remote' && state.proxyUrl) {
      const remotePlaylistUrl = `${state.proxyUrl}/api/playlist?url=${encodeURIComponent(targetUrl)}`;
      if (targetUrl !== DEFAULT_PLAYLIST_URL && !targetUrl.startsWith('https://')) {
        fetchUrl = remotePlaylistUrl;
      } else {
        fallbackProxyPlaylistUrl = remotePlaylistUrl;
      }
    }

    try {
      let res = await fetch(fetchUrl, { cache: forceRefresh ? 'no-store' : 'default' });
      if (!res.ok && fallbackProxyPlaylistUrl) {
        res = await fetch(fallbackProxyPlaylistUrl, { cache: 'no-store' });
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const parsed = window.M3UParser.parse(text);

      state.channels = parsed.channels;
      state.categories = parsed.categories;
      state.countries = parsed.countries;
      state.channelMap = new Map();
      for (let i = 0; i < state.channels.length; i++) {
        state.channelMap.set(state.channels[i].id, state.channels[i]);
      }

      const countFormatted = formatNumber(state.channels.length);
      els.exploreLivePill.textContent = `${countFormatted} en vivo`;
      els.statChannels.textContent = countFormatted;
      els.statCountries.textContent = formatNumber(state.countries.length);
      els.statCategories.textContent = formatNumber(state.categories.length);
      els.customM3uInput.value = targetUrl;

      els.exploreLoading.classList.add('hidden');
      els.exploreContent.classList.remove('hidden');

      renderExploreView();
      applyFilters();
      renderFavoritesView();
      renderCountrySheet();
      renderCategorySheet();
    } catch (err) {
      els.exploreLoading.classList.add('hidden');
      els.exploreError.classList.remove('hidden');
      els.exploreLivePill.textContent = 'Sin conexión';
      els.exploreErrorMsg.textContent = `No se pudo cargar la lista M3U (${err && err.message ? err.message : 'Error de red'}).`;
    }
  }

  // ===== RENDER VISTA EXPLORAR =====
  function pickFeaturedChannels() {
    const preferredLang = new Set(['MX', 'ES', 'AR', 'CO', 'CL', 'PE', 'DO']);
    const preferredCats = new Set(['News', 'Sports', 'Movies', 'Music', 'Entertainment', 'Documentary', 'General']);

    const tier1 = [];
    const tier2 = [];
    for (let i = 0; i < state.channels.length; i++) {
      const ch = state.channels[i];
      if (ch.format !== 'hls' || !ch.isHttps || ch.geoBlocked || ch.not247 || !ch.logo) continue;
      if (preferredLang.has(ch.countryCode) && ch.isHD) {
        tier1.push(ch);
      } else if (ch.isHD && preferredCats.has(ch.primaryCategory)) {
        tier2.push(ch);
      }
      if (tier1.length >= 12 && tier2.length >= 18) break;
    }

    const picked = [];
    const seen = new Set();
    const pushUnique = (list, limit) => {
      for (let i = 0; i < list.length && picked.length < limit; i++) {
        if (!seen.has(list[i].id)) {
          seen.add(list[i].id);
          picked.push(list[i]);
        }
      }
    };
    pushUnique(tier1, 10);
    pushUnique(tier2, 18);

    if (picked.length < 12) {
      for (let i = 0; i < state.channels.length && picked.length < 18; i++) {
        const ch = state.channels[i];
        if (ch.format === 'hls' && ch.isHttps && !seen.has(ch.id)) {
          seen.add(ch.id);
          picked.push(ch);
        }
      }
    }
    return picked;
  }

  function renderExploreView() {
    const featured = pickFeaturedChannels();
    els.featuredCarousel.innerHTML = featured
      .map((ch) => {
        const qual = ch.quality || (ch.isHD ? 'HD' : '');
        return `
          <button class="hero-card" data-channel-id="${escapeHtml(ch.id)}" type="button">
            <div class="hero-stage">
              <div class="hero-badges">
                <span class="badge-live"><span class="live-dot"></span>EN VIVO</span>
                ${qual ? `<span class="badge-qual">${escapeHtml(qual)}</span>` : ''}
              </div>
              ${renderLogoHtml(ch)}
            </div>
            <div class="hero-info">
              <div class="hero-title">${escapeHtml(ch.cleanName)}</div>
              <div class="hero-sub">${escapeHtml(ch.flag)} ${escapeHtml(ch.countryName)} · ${escapeHtml(ch.primaryCategoryLabel)}</div>
            </div>
          </button>
        `;
      })
      .join('');
    attachLogoFallbacks(els.featuredCarousel);

    renderRecentCarousel();

    // Top 10 categorías en grilla
    const topCats = state.categories.slice(0, 10);
    els.exploreCategories.innerHTML = topCats
      .map(
        (cat) => `
        <button class="category-card" data-cat-key="${escapeHtml(cat.key)}" type="button">
          <div class="category-squircle" style="background:${escapeHtml(cat.color)}">${getCategorySvg(cat.icon)}</div>
          <div class="category-card-meta">
            <span class="category-card-title">${escapeHtml(cat.label)}</span>
            <span class="category-card-count">${formatNumber(cat.count)} canales</span>
          </div>
        </button>
      `
      )
      .join('');

    // Países destacados
    const byCode = new Map(state.countries.map((c) => [c.code, c]));
    const popularCountries = [];
    FEATURED_COUNTRY_PRIORITY.forEach((code) => {
      if (byCode.has(code)) popularCountries.push(byCode.get(code));
    });
    for (let i = 0; i < state.countries.length && popularCountries.length < 16; i++) {
      const c = state.countries[i];
      if (!FEATURED_COUNTRY_PRIORITY.includes(c.code)) popularCountries.push(c);
    }

    els.exploreCountries.innerHTML = popularCountries
      .map(
        (c) => `
        <button class="country-chip" data-country-code="${escapeHtml(c.code)}" type="button">
          <span>${escapeHtml(c.flag)}</span>
          <span>${escapeHtml(c.name)}</span>
          <span class="country-chip-count">${formatNumber(c.count)}</span>
        </button>
      `
      )
      .join('');
  }

  function renderRecentCarousel() {
    const recentChannels = state.recents
      .map((id) => state.channelMap.get(id))
      .filter(Boolean)
      .slice(0, 12);

    if (recentChannels.length === 0) {
      els.recentSection.classList.add('hidden');
      return;
    }

    els.recentSection.classList.remove('hidden');
    els.recentCarousel.innerHTML = recentChannels
      .map(
        (ch) => `
        <button class="recent-card" data-channel-id="${escapeHtml(ch.id)}" type="button">
          <div class="recent-thumb">${renderLogoHtml(ch)}</div>
          <span class="recent-name">${escapeHtml(ch.cleanName)}</span>
        </button>
      `
      )
      .join('');
    attachLogoFallbacks(els.recentCarousel);
  }

  // ===== FILTROS EN CANALES =====
  function applyFilters() {
    const q = window.M3UParser.normalizeText(state.filters.query.trim());
    const { country, category, hdOnly, httpsOnly, noGeoOnly } = state.filters;

    const results = [];
    for (let i = 0; i < state.channels.length; i++) {
      const ch = state.channels[i];
      if (country && ch.countryCode !== country) continue;
      if (category && !ch.categories.includes(category)) continue;
      if (hdOnly && !ch.isHD) continue;
      if (httpsOnly && !ch.isHttps) continue;
      if (noGeoOnly && ch.geoBlocked) continue;
      if (q && !ch._search.includes(q)) continue;
      results.push(ch);
    }

    state.filtered = results;
    els.channelsCountBadge.textContent = formatNumber(results.length);
    updateFilterChipsUI();
    virtualList.setItems(results, true);
  }

  function updateFilterChipsUI() {
    const { query, country, category, hdOnly, httpsOnly, noGeoOnly } = state.filters;

    if (country) {
      els.filterCountryLabel.textContent = `${window.M3UParser.getFlagEmoji(country)} ${window.M3UParser.getCountryName(country)}`;
      els.filterCountryBtn.classList.add('is-active');
    } else {
      els.filterCountryLabel.textContent = 'País';
      els.filterCountryBtn.classList.remove('is-active');
    }

    if (category) {
      els.filterCategoryLabel.textContent = window.M3UParser.getCategoryMeta(category).label;
      els.filterCategoryBtn.classList.add('is-active');
    } else {
      els.filterCategoryLabel.textContent = 'Categoría';
      els.filterCategoryBtn.classList.remove('is-active');
    }

    els.filterHdBtn.classList.toggle('is-active', hdOnly);
    els.filterHdBtn.setAttribute('aria-pressed', hdOnly ? 'true' : 'false');
    els.filterHttpsBtn.classList.toggle('is-active', httpsOnly);
    els.filterHttpsBtn.setAttribute('aria-pressed', httpsOnly ? 'true' : 'false');
    els.filterNoGeoBtn.classList.toggle('is-active', noGeoOnly);
    els.filterNoGeoBtn.setAttribute('aria-pressed', noGeoOnly ? 'true' : 'false');

    const hasAny = Boolean(query || country || category || hdOnly || httpsOnly || noGeoOnly);
    els.filterResetBtn.classList.toggle('hidden', !hasAny);
  }

  function resetAllFilters() {
    state.filters.query = '';
    state.filters.country = '';
    state.filters.category = '';
    state.filters.hdOnly = false;
    state.filters.httpsOnly = false;
    state.filters.noGeoOnly = false;
    els.searchInput.value = '';
    els.searchClear.classList.add('hidden');
    applyFilters();
  }

  // ===== FAVORITOS Y RECIENTES =====
  function toggleFavorite(channelId) {
    const wasFav = state.favorites.has(channelId);
    if (wasFav) {
      state.favorites.delete(channelId);
      showToast('Eliminado de Favoritos');
    } else {
      state.favorites.add(channelId);
      showToast('Guardado en Favoritos');
    }
    writeJsonStorage(STORAGE_KEYS.favorites, Array.from(state.favorites));

    // Sincronizar botón actual en lista visible, player y pestaña Favoritos
    virtualList.refresh();
    updatePlayerFavoriteBtn();
    if (state.activeTab === 'favorites') {
      renderFavoritesView();
    }
    if (state.currentChannel) {
      renderRelatedChannels(state.currentChannel);
    }
  }

  function addToRecents(channelId) {
    state.recents = [channelId, ...state.recents.filter((id) => id !== channelId)].slice(0, 20);
    writeJsonStorage(STORAGE_KEYS.recents, state.recents);
    renderRecentCarousel();
    if (state.activeTab === 'favorites' && state.favTab === 'recents') {
      renderFavoritesView();
    }
  }

  function renderFavoritesView() {
    const ids = state.favTab === 'favorites' ? Array.from(state.favorites) : state.recents;
    const list = ids.map((id) => state.channelMap.get(id)).filter(Boolean);

    els.favoritesClearBtn.classList.toggle('hidden', list.length === 0);

    if (list.length === 0) {
      els.favoritesListWrap.classList.add('hidden');
      els.favoritesEmpty.classList.remove('hidden');
      if (state.favTab === 'favorites') {
        els.favoritesEmptyIcon.textContent = '★';
        els.favoritesEmptyTitle.textContent = 'Aún no tienes favoritos';
        els.favoritesEmptyDesc.textContent = 'Toca la estrella en cualquier canal para guardarlo aquí y acceder rápido.';
      } else {
        els.favoritesEmptyIcon.textContent = '🕒';
        els.favoritesEmptyTitle.textContent = 'Sin historial reciente';
        els.favoritesEmptyDesc.textContent = 'Los canales que reproduzcas aparecerán aquí automáticamente.';
      }
      return;
    }

    els.favoritesEmpty.classList.add('hidden');
    els.favoritesListWrap.classList.remove('hidden');
    els.favoritesList.innerHTML = list.map((ch) => renderChannelRowHtml(ch)).join('');
    attachLogoFallbacks(els.favoritesList);
  }

  // ===== BOTTOM SHEETS (PAÍSES Y CATEGORÍAS) =====
  function openSheet(sheetEl) {
    sheetEl.classList.remove('hidden');
  }

  function closeSheet(sheetEl) {
    sheetEl.classList.add('hidden');
  }

  function renderCountrySheet(filterText = '') {
    const q = window.M3UParser.normalizeText(filterText.trim());
    const rows = state.countries.filter((c) => {
      if (!q) return true;
      return (
        window.M3UParser.normalizeText(c.name).includes(q) ||
        c.code.toLowerCase().includes(q)
      );
    });

    const allSelected = !state.filters.country;
    let html = '<div class="inset-grouped">';
    if (!q) {
      html += `
        <button class="sheet-row" data-pick-country="" type="button">
          <span class="sheet-row-left"><span>🌐</span><span>Todos los países</span></span>
          <span class="sheet-row-count">${formatNumber(state.channels.length)} ${allSelected ? '<span class="sheet-check">✓</span>' : ''}</span>
        </button>
      `;
    }
    html += rows
      .map((c) => {
        const selected = state.filters.country === c.code;
        return `
          <button class="sheet-row" data-pick-country="${escapeHtml(c.code)}" type="button">
            <span class="sheet-row-left"><span>${escapeHtml(c.flag)}</span><span>${escapeHtml(c.name)}</span></span>
            <span class="sheet-row-count">${formatNumber(c.count)} ${selected ? '<span class="sheet-check">✓</span>' : ''}</span>
          </button>
        `;
      })
      .join('');
    html += '</div>';
    els.countrySheetList.innerHTML = html;
  }

  function renderCategorySheet() {
    const allSelected = !state.filters.category;
    let html = '<div class="inset-grouped">';
    html += `
      <button class="sheet-row" data-pick-category="" type="button">
        <span class="sheet-row-left"><span>📺</span><span>Todas las categorías</span></span>
        <span class="sheet-row-count">${formatNumber(state.channels.length)} ${allSelected ? '<span class="sheet-check">✓</span>' : ''}</span>
      </button>
    `;
    html += state.categories
      .map((cat) => {
        const selected = state.filters.category === cat.key;
        return `
          <button class="sheet-row" data-pick-category="${escapeHtml(cat.key)}" type="button">
            <span class="sheet-row-left">
              <span class="category-squircle" style="width:28px;height:28px;border-radius:8px;background:${escapeHtml(cat.color)}">${getCategorySvg(cat.icon)}</span>
              <span>${escapeHtml(cat.label)}</span>
            </span>
            <span class="sheet-row-count">${formatNumber(cat.count)} ${selected ? '<span class="sheet-check">✓</span>' : ''}</span>
          </button>
        `;
      })
      .join('');
    html += '</div>';
    els.categorySheetList.innerHTML = html;
  }

  // ===== REPRODUCTOR MODAL Y MINI PLAYER =====
  function setPlayPauseIcons(isPlaying) {
    const pauseSvg = '<rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect>';
    const playSvg = '<polygon points="7,4 20,12 7,20"></polygon>';
    els.ctrlPlayIcon.innerHTML = isPlaying ? pauseSvg : playSvg;
    els.ctrlPlayLabel.textContent = isPlaying ? 'Pausa' : 'Reproducir';
    els.miniPlayIcon.innerHTML = isPlaying ? pauseSvg : playSvg;
  }

  function updateMuteUI() {
    const muted = Boolean(els.video.muted);
    els.ctrlMuteLabel.textContent = muted ? 'Silencio' : 'Audio';
    els.ctrlMuteIcon.innerHTML = muted
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="22" y1="9" x2="16" y2="15"></line><line x1="16" y1="9" x2="22" y2="15"></line>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>';
  }

  function updatePlayerFavoriteBtn() {
    if (!state.currentChannel) return;
    const isFav = state.favorites.has(state.currentChannel.id);
    els.playerFavBtn.classList.toggle('is-fav', isFav);
    els.playerFavIcon.setAttribute('fill', isFav ? 'currentColor' : 'none');
  }

  function updateRouteLabel(viaProxy) {
    if (!state.hasLocalBackend) {
      els.playerRouteLabel.textContent = 'Ruta: Directo (modo estático)';
      els.playerToggleProxyBtn.classList.add('hidden');
      return;
    }
    els.playerToggleProxyBtn.classList.remove('hidden');
    if (!viaProxy) {
      els.playerRouteLabel.textContent = 'Ruta: Directo';
      return;
    }
    const kind = window.LivePlayer && window.LivePlayer.currentProxyKind;
    if (kind === 'ip-fallback') {
      els.playerRouteLabel.textContent = 'Ruta: Proxy IP (auto)';
    } else if (state.proxyType === 'remote') {
      els.playerRouteLabel.textContent = 'Ruta: Proxy nube';
    } else {
      els.playerRouteLabel.textContent = 'Ruta: Proxy local';
    }
  }

  function renderRelatedChannels(channel) {
    const sameCat = [];
    const sameCountry = [];
    for (let i = 0; i < state.channels.length; i++) {
      const ch = state.channels[i];
      if (ch.id === channel.id || ch.format === 'unsupported') continue;
      if (channel.countryCode && ch.countryCode === channel.countryCode && ch.primaryCategory === channel.primaryCategory) {
        sameCat.push(ch);
      } else if (ch.primaryCategory === channel.primaryCategory && sameCountry.length < 12) {
        sameCountry.push(ch);
      }
      if (sameCat.length >= 10) break;
    }
    const related = sameCat.concat(sameCountry).slice(0, 10);
    if (related.length === 0) {
      els.playerRelatedList.innerHTML = '<div class="settings-row"><span class="text-secondary">No hay más canales similares</span></div>';
      return;
    }
    els.playerRelatedList.innerHTML = related.map((ch) => renderChannelRowHtml(ch)).join('');
    attachLogoFallbacks(els.playerRelatedList);
  }

  function openPlayer(channel) {
    state.currentChannel = channel;
    state.playerOpen = true;
    addToRecents(channel.id);

    els.playerHeaderName.textContent = channel.cleanName;
    els.playerChannelName.textContent = channel.cleanName;
    els.playerChannelSub.textContent = `${channel.flag} ${channel.countryName} · ${channel.categoryLabels.join(', ')}`;
    els.playerLogoWrap.innerHTML = renderLogoHtml(channel);
    attachLogoFallbacks(els.playerLogoWrap);

    const badges = [];
    if (channel.quality) {
      badges.push(`<span class="mini-tag res-live ${channel.isHD ? 'hd' : ''}">${escapeHtml(channel.quality)}</span>`);
    }
    badges.push(`<span class="mini-tag">${channel.isHttps ? 'HTTPS' : 'HTTP'}</span>`);
    if (channel.format === 'dash') badges.push('<span class="mini-tag">DASH</span>');
    if (channel.geoBlocked) badges.push('<span class="mini-tag geo">Geo-restringido</span>');
    if (channel.not247) badges.push('<span class="mini-tag">Horario parcial</span>');
    els.playerBadges.innerHTML = badges.join('');

    if (els.playerAmbientGlow) {
      const mono = window.M3UParser.getMonogram(channel.cleanName);
      els.playerAmbientGlow.style.background = `radial-gradient(circle at 50% 50%, ${mono.gradient[0]}55 0%, ${mono.gradient[1]}28 45%, transparent 72%)`;
    }

    els.miniTitle.textContent = channel.cleanName;
    els.miniThumb.innerHTML = renderLogoHtml(channel);
    attachLogoFallbacks(els.miniThumb);

    updatePlayerFavoriteBtn();
    updateMuteUI();
    renderRelatedChannels(channel);

    els.ctrlPip.classList.toggle('hidden', !window.LivePlayer.supportsPiP());
    els.ctrlAirplay.classList.toggle('hidden', !window.LivePlayer.supportsAirPlay());

    setMiniPlayerVisible(false);
    els.playerSheet.classList.add('is-open');
    els.playerSheet.setAttribute('aria-hidden', 'false');

    window.LivePlayer.play(channel);
  }

  function minimizePlayer() {
    if (!state.currentChannel) return;
    state.playerOpen = false;
    els.playerSheet.classList.remove('is-open');
    els.playerSheet.setAttribute('aria-hidden', 'true');
    setMiniPlayerVisible(true);
  }

  function expandPlayer() {
    if (!state.currentChannel) return;
    state.playerOpen = true;
    setMiniPlayerVisible(false);
    els.playerSheet.classList.add('is-open');
    els.playerSheet.setAttribute('aria-hidden', 'false');
  }

  function closeAndStopPlayer() {
    state.playerOpen = false;
    state.currentChannel = null;
    els.playerSheet.classList.remove('is-open');
    els.playerSheet.setAttribute('aria-hidden', 'true');
    setMiniPlayerVisible(false);
    window.LivePlayer.stop();
  }

  function stepChannel(delta) {
    if (!state.currentChannel) return;
    const pool = state.filtered.length > 0 ? state.filtered : state.channels;
    if (pool.length === 0) return;
    const idx = pool.findIndex((c) => c.id === state.currentChannel.id);
    const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
    openPlayer(pool[nextIdx]);
  }

  // ===== INICIALIZACIÓN DE REPRODUCTOR Y EVENTOS =====
  window.LivePlayer.init(els.video, {
    onState(status, info = {}) {
      els.playerSpinner.classList.add('hidden');
      els.playerTapPlay.classList.add('hidden');
      els.playerErrorOverlay.classList.add('hidden');

      if (status === 'loading') {
        els.playerSpinner.classList.remove('hidden');
        els.playerStatusLabel.textContent = 'CONECTANDO';
        els.miniStatusText.textContent = 'Conectando…';
        updateRouteLabel(info.viaProxy);
      } else if (status === 'playing') {
        els.playerStatusLabel.textContent = 'EN VIVO';
        els.miniStatusText.textContent = 'EN VIVO';
        setPlayPauseIcons(true);
        updateRouteLabel(info.viaProxy);
      } else if (status === 'paused') {
        if (info.needsGesture) {
          els.playerTapPlay.classList.remove('hidden');
        }
        els.playerStatusLabel.textContent = 'PAUSADO';
        els.miniStatusText.textContent = 'Pausado';
        setPlayPauseIcons(false);
        updateRouteLabel(info.viaProxy);
      } else if (status === 'error' || status === 'unsupported') {
        els.playerErrorOverlay.classList.remove('hidden');
        els.playerErrorText.textContent = info.message || 'No se pudo reproducir el canal.';
        els.playerStatusLabel.textContent = status === 'unsupported' ? 'NO COMPATIBLE' : 'SIN SEÑAL';
        els.miniStatusText.textContent = 'Sin señal';
        els.playerSwitchModeBtn.classList.toggle('hidden', !state.hasLocalBackend || status === 'unsupported');
        els.playerCopyUrlBtn.classList.toggle('hidden', status !== 'unsupported');
        setPlayPauseIcons(false);
        updateRouteLabel(info.viaProxy);
      }
    },
    onMeta(meta) {
      if (meta && meta.resolution && state.currentChannel) {
        const resStr = String(meta.resolution);
        const isHd = /^(4k|2160p|1440p|1080p|720p|hd|fhd|uhd)$/i.test(resStr);
        const existing = els.playerBadges.querySelector('.mini-tag.res-live');
        if (existing) {
          existing.textContent = resStr;
          existing.classList.toggle('hd', isHd);
        } else {
          els.playerBadges.insertAdjacentHTML(
            'afterbegin',
            `<span class="mini-tag ${isHd ? 'hd' : ''} res-live">${escapeHtml(resStr)}</span>`
          );
        }
      }
    },
    onPrev: () => stepChannel(-1),
    onNext: () => stepChannel(1),
  });

  // Navegación por pestañas
  els.tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Headers colapsables
  bindCollapsibleHeader(els.exploreScroll, els.views.explore);
  bindCollapsibleHeader(els.channelsScroll, els.views.channels);
  bindCollapsibleHeader(els.favoritesScroll, els.views.favorites);
  bindCollapsibleHeader(els.settingsScroll, els.views.settings);

  // Toggle marco iPhone / Vista expandida
  if (els.desktopToggle) {
    els.desktopToggle.addEventListener('click', () => {
      applyDesktopMode(!state.desktopExpanded);
    });
  }

  // Explorar interacciones
  els.exploreRetryBtn.addEventListener('click', () => loadPlaylist(true));
  els.exploreSearchJump.addEventListener('click', () => {
    switchTab('channels');
    setTimeout(() => els.searchInput.focus(), 120);
  });
  els.seeAllHdBtn.addEventListener('click', () => {
    state.filters.hdOnly = true;
    applyFilters();
    switchTab('channels');
  });
  els.seeAllRecentsBtn.addEventListener('click', () => {
    state.favTab = 'recents';
    els.favSegButtons.forEach((b) => {
      const active = b.dataset.favTab === 'recents';
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    updateSegmentedThumb(els.favSegmented, 1, els.favSegButtons.length);
    switchTab('favorites');
  });
  els.seeAllCategoriesBtn.addEventListener('click', () => openSheet(els.categorySheet));
  els.seeAllCountriesBtn.addEventListener('click', () => {
    els.countrySearchInput.value = '';
    renderCountrySheet('');
    openSheet(els.countrySheet);
  });

  els.featuredCarousel.addEventListener('click', (e) => {
    const card = e.target.closest('[data-channel-id]');
    if (!card) return;
    const ch = state.channelMap.get(card.getAttribute('data-channel-id'));
    if (ch) openPlayer(ch);
  });
  els.recentCarousel.addEventListener('click', (e) => {
    const card = e.target.closest('[data-channel-id]');
    if (!card) return;
    const ch = state.channelMap.get(card.getAttribute('data-channel-id'));
    if (ch) openPlayer(ch);
  });
  els.exploreCategories.addEventListener('click', (e) => {
    const card = e.target.closest('[data-cat-key]');
    if (!card) return;
    state.filters.category = card.getAttribute('data-cat-key');
    applyFilters();
    switchTab('channels');
  });
  els.exploreCountries.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-country-code]');
    if (!chip) return;
    state.filters.country = chip.getAttribute('data-country-code');
    applyFilters();
    switchTab('channels');
  });

  // Canales: búsqueda y filtros
  let searchDebounce = null;
  els.searchInput.addEventListener('input', () => {
    const val = els.searchInput.value;
    els.searchClear.classList.toggle('hidden', val.length === 0);
    if (searchDebounce) clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      state.filters.query = val;
      applyFilters();
    }, 80);
  });
  els.searchClear.addEventListener('click', () => {
    els.searchInput.value = '';
    els.searchClear.classList.add('hidden');
    state.filters.query = '';
    applyFilters();
    els.searchInput.focus();
  });

  els.filterCountryBtn.addEventListener('click', () => {
    els.countrySearchInput.value = '';
    renderCountrySheet('');
    openSheet(els.countrySheet);
  });
  els.filterCategoryBtn.addEventListener('click', () => {
    renderCategorySheet();
    openSheet(els.categorySheet);
  });
  els.filterHdBtn.addEventListener('click', () => {
    state.filters.hdOnly = !state.filters.hdOnly;
    applyFilters();
  });
  els.filterHttpsBtn.addEventListener('click', () => {
    state.filters.httpsOnly = !state.filters.httpsOnly;
    applyFilters();
  });
  els.filterNoGeoBtn.addEventListener('click', () => {
    state.filters.noGeoOnly = !state.filters.noGeoOnly;
    applyFilters();
  });
  els.filterResetBtn.addEventListener('click', resetAllFilters);
  els.channelsEmptyReset.addEventListener('click', resetAllFilters);

  els.channelsRandomBtn.addEventListener('click', () => {
    const pool = (state.filtered.length ? state.filtered : state.channels).filter((c) => c.format !== 'unsupported');
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    openPlayer(pick);
  });

  // Favoritos y Recientes
  els.favSegButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      state.favTab = btn.dataset.favTab;
      els.favSegButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      updateSegmentedThumb(els.favSegmented, idx, els.favSegButtons.length);
      renderFavoritesView();
    });
  });

  els.favoritesList.addEventListener('click', (e) => {
    const favBtn = e.target.closest('.row-fav-btn');
    if (favBtn) {
      e.stopPropagation();
      toggleFavorite(favBtn.getAttribute('data-fav-id'));
      return;
    }
    const row = e.target.closest('.channel-row');
    if (row) {
      const ch = state.channelMap.get(row.getAttribute('data-channel-id'));
      if (ch) openPlayer(ch);
    }
  });

  els.favoritesClearBtn.addEventListener('click', () => {
    if (state.favTab === 'favorites') {
      state.favorites.clear();
      writeJsonStorage(STORAGE_KEYS.favorites, []);
      showToast('Favoritos vaciados');
    } else {
      state.recents = [];
      writeJsonStorage(STORAGE_KEYS.recents, []);
      renderRecentCarousel();
      showToast('Historial borrado');
    }
    renderFavoritesView();
    virtualList.refresh();
    updatePlayerFavoriteBtn();
  });

  els.favoritesGoExplore.addEventListener('click', () => switchTab('explore'));

  // Ajustes
  els.copyInstallUrlBtn.addEventListener('click', async () => {
    const ok = await copyText(state.lanUrl);
    showToast(ok ? 'Enlace copiado al portapapeles' : 'No se pudo copiar el enlace');
  });

  els.themeSegButtons.forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.themeVal));
  });

  els.streamModeSegButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.streamMode = btn.dataset.streamMode;
      localStorage.setItem(STORAGE_KEYS.streamMode, state.streamMode);
      updateStreamModeUI();
      if (state.currentChannel) {
        window.LivePlayer.play(state.currentChannel);
      }
      showToast(`Modo: ${btn.textContent.trim()}`);
    });
  });

  els.refreshPlaylistBtn.addEventListener('click', () => {
    showToast('Actualizando lista de canales…');
    loadPlaylist(true);
  });

  els.loadCustomM3uBtn.addEventListener('click', () => {
    const val = (els.customM3uInput.value || '').trim();
    if (!val || (!val.startsWith('http://') && !val.startsWith('https://'))) {
      showToast('Ingresa una URL http:// o https:// válida');
      return;
    }
    state.playlistUrl = val;
    localStorage.setItem(STORAGE_KEYS.playlistUrl, val);
    showToast('Cargando nueva lista…');
    loadPlaylist(true);
  });

  els.resetM3uBtn.addEventListener('click', () => {
    state.playlistUrl = DEFAULT_PLAYLIST_URL;
    localStorage.setItem(STORAGE_KEYS.playlistUrl, DEFAULT_PLAYLIST_URL);
    els.customM3uInput.value = DEFAULT_PLAYLIST_URL;
    showToast('Lista restaurada a iptv-org');
    loadPlaylist(true);
  });

  if (els.saveProxyBtn) {
    els.saveProxyBtn.addEventListener('click', async () => {
      const normalized = normalizeProxyBase(els.remoteProxyInput ? els.remoteProxyInput.value : '');
      if (!normalized) {
        showToast('Ingresa una URL https:// válida del Worker');
        return;
      }
      if (window.location.protocol === 'https:' && !normalized.startsWith('https://')) {
        showToast('Usa una URL https:// para evitar bloqueo mixto');
        return;
      }
      els.saveProxyBtn.disabled = true;
      showToast('Probando conexión con el proxy…');
      const info = await probeProxy(normalized, 5000);
      els.saveProxyBtn.disabled = false;

      if (!info) {
        showToast('No respondió /api/info en esa URL');
        return;
      }

      state.proxyUrl = normalized;
      localStorage.setItem(STORAGE_KEYS.proxyUrl, normalized);
      if (els.remoteProxyInput) els.remoteProxyInput.value = normalized;
      await initServerInfo();
      if (state.currentChannel) {
        window.LivePlayer.play(state.currentChannel);
      }
      showToast('Proxy HTTPS conectado');
    });
  }

  if (els.clearProxyBtn) {
    els.clearProxyBtn.addEventListener('click', async () => {
      localStorage.removeItem(STORAGE_KEYS.proxyUrl);
      state.proxyUrl = DEFAULT_REMOTE_PROXY_URL;
      if (els.remoteProxyInput) els.remoteProxyInput.value = state.proxyUrl;
      await initServerInfo();
      showToast('Proxy remoto restablecido');
    });
  }

  if (els.saveIpProxyBtn) {
    els.saveIpProxyBtn.addEventListener('click', async () => {
      const normalized = normalizeProxyBase(els.ipProxyInput ? els.ipProxyInput.value : '');
      if (!normalized) {
        showToast('Ingresa una URL https:// válida (Render/Railway)');
        return;
      }
      if (window.location.protocol === 'https:' && !normalized.startsWith('https://')) {
        showToast('Usa una URL https:// para evitar bloqueo mixto');
        return;
      }
      els.saveIpProxyBtn.disabled = true;
      showToast('Probando proxy de respaldo (puede tardar si estaba dormido)…');
      const info = await probeProxy(normalized, 25000);
      els.saveIpProxyBtn.disabled = false;

      state.ipProxyUrl = normalized;
      localStorage.setItem(STORAGE_KEYS.ipProxyUrl, normalized);
      if (els.ipProxyInput) els.ipProxyInput.value = normalized;
      await initServerInfo();
      if (state.currentChannel) {
        window.LivePlayer.play(state.currentChannel);
      }
      showToast(info ? 'Proxy de respaldo IP conectado' : 'Guardado (se activará al despertar el servidor)');
    });
  }

  if (els.clearIpProxyBtn) {
    els.clearIpProxyBtn.addEventListener('click', async () => {
      localStorage.removeItem(STORAGE_KEYS.ipProxyUrl);
      state.ipProxyUrl = DEFAULT_IP_PROXY_URL;
      if (els.ipProxyInput) els.ipProxyInput.value = state.ipProxyUrl;
      await initServerInfo();
      showToast('Proxy de respaldo IP quitado');
    });
  }

  // Controles del reproductor y Mini-Player
  els.playerMinimizeBtn.addEventListener('click', minimizePlayer);
  els.playerGrabber.addEventListener('click', () => {
    if (els.playerSheet.dataset.justDragged) return;
    minimizePlayer();
  });

  // Actualización dinámica del badge de resolución si ABR cambia durante la reproducción
  els.video.addEventListener('resize', () => {
    if (els.video.videoHeight && state.currentChannel) {
      const resStr = `${els.video.videoHeight}p`;
      const isHd = els.video.videoHeight >= 720;
      const existing = els.playerBadges.querySelector('.mini-tag.res-live');
      if (existing) {
        existing.textContent = resStr;
        existing.classList.toggle('hd', isHd);
      }
    }
  });

  // Gestos nativos: DragGesture para minimizar reproductor / cerrar hojas + TapGesture(count: 2) para pantalla completa
  function bindSheetDrag(handleEls, sheetEl, onDismiss) {
    if (!sheetEl) return;
    const handles = Array.isArray(handleEls) ? handleEls.filter(Boolean) : [handleEls].filter(Boolean);
    let activeId = null;
    let startY = 0;
    let startTime = 0;
    let currentDy = 0;

    handles.forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target.closest('button, input, a')) return;
        activeId = e.pointerId;
        startY = e.clientY;
        startTime = performance.now();
        currentDy = 0;
        sheetEl.classList.add('is-dragging');
        try {
          handle.setPointerCapture(e.pointerId);
        } catch (_) {}
      });

      handle.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activeId) return;
        const dy = Math.max(0, e.clientY - startY);
        currentDy = dy;
        if (dy > 2) {
          sheetEl.style.transform = `translateY(${dy}px)`;
        }
      });

      const finishDrag = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        sheetEl.classList.remove('is-dragging');
        const elapsed = Math.max(1, performance.now() - startTime);
        const velocity = currentDy / elapsed;
        const shouldDismiss = currentDy > 85 || (currentDy > 28 && velocity > 0.45);
        sheetEl.style.transform = '';
        if (currentDy > 6) {
          sheetEl.dataset.justDragged = '1';
          setTimeout(() => {
            delete sheetEl.dataset.justDragged;
          }, 90);
        }
        if (shouldDismiss) {
          onDismiss();
        }
      };

      handle.addEventListener('pointerup', finishDrag);
      handle.addEventListener('pointercancel', finishDrag);
    });
  }

  bindSheetDrag([els.playerGrabber, els.playerHeader], els.playerSheet, minimizePlayer);
  bindSheetDrag(
    [els.countrySheet.querySelector('.sheet-grabber-bar'), els.countrySheet.querySelector('.bottom-sheet-header')],
    els.countrySheet.querySelector('.bottom-sheet'),
    () => closeSheet(els.countrySheet)
  );
  bindSheetDrag(
    [els.categorySheet.querySelector('.sheet-grabber-bar'), els.categorySheet.querySelector('.bottom-sheet-header')],
    els.categorySheet.querySelector('.bottom-sheet'),
    () => closeSheet(els.categorySheet)
  );

  // Doble toque / doble clic en el video para pantalla completa
  let lastVideoTapAt = 0;
  els.playerVideoStage.addEventListener('dblclick', (e) => {
    if (e.target.closest('button')) return;
    window.LivePlayer.requestFullscreen(els.playerVideoStage);
  });
  els.playerVideoStage.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.target.closest('button')) return;
    const now = performance.now();
    if (now - lastVideoTapAt < 280) {
      lastVideoTapAt = 0;
      window.LivePlayer.requestFullscreen(els.playerVideoStage);
    } else {
      lastVideoTapAt = now;
    }
  });
  els.miniPlayerTap.addEventListener('click', expandPlayer);
  els.miniPlayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    window.LivePlayer.togglePlay();
  });
  els.miniCloseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAndStopPlayer();
  });

  els.playerFavBtn.addEventListener('click', () => {
    if (state.currentChannel) toggleFavorite(state.currentChannel.id);
  });
  els.playerBigPlayBtn.addEventListener('click', () => window.LivePlayer.togglePlay(true));
  els.ctrlPlay.addEventListener('click', () => window.LivePlayer.togglePlay());
  els.ctrlPrev.addEventListener('click', () => stepChannel(-1));
  els.ctrlNext.addEventListener('click', () => stepChannel(1));
  els.ctrlMute.addEventListener('click', () => {
    window.LivePlayer.toggleMute();
    updateMuteUI();
  });
  els.ctrlPip.addEventListener('click', () => window.LivePlayer.requestPiP());
  els.ctrlAirplay.addEventListener('click', () => window.LivePlayer.requestAirPlay());
  els.ctrlFullscreen.addEventListener('click', () => window.LivePlayer.requestFullscreen(els.playerVideoStage));

  els.playerRetryBtn.addEventListener('click', () => {
    if (state.currentChannel) window.LivePlayer.play(state.currentChannel);
  });
  els.playerErrorNextBtn.addEventListener('click', () => stepChannel(1));
  els.playerCopyUrlBtn.addEventListener('click', async () => {
    if (!state.currentChannel) return;
    const ok = await copyText(state.currentChannel.url);
    showToast(ok ? 'URL del stream copiada' : 'No se pudo copiar');
  });

  function switchCurrentChannelProxyDirect() {
    if (!state.currentChannel || !state.hasLocalBackend) return;
    const nextUseProxy = !window.LivePlayer.currentViaProxy;
    if (nextUseProxy) {
      window.LivePlayer.play(state.currentChannel, { forceProxy: true });
      showToast(state.proxyType === 'remote' ? 'Probando vía Proxy nube' : 'Probando vía Proxy local');
    } else {
      const prevMode = window.LivePlayer.mode;
      window.LivePlayer.setMode('direct');
      window.LivePlayer.play(state.currentChannel);
      window.LivePlayer.setMode(prevMode);
      showToast('Probando conexión directa');
    }
  }

  els.playerSwitchModeBtn.addEventListener('click', switchCurrentChannelProxyDirect);
  els.playerToggleProxyBtn.addEventListener('click', switchCurrentChannelProxyDirect);

  els.playerRelatedList.addEventListener('click', (e) => {
    const favBtn = e.target.closest('.row-fav-btn');
    if (favBtn) {
      e.stopPropagation();
      toggleFavorite(favBtn.getAttribute('data-fav-id'));
      return;
    }
    const row = e.target.closest('.channel-row');
    if (row) {
      const ch = state.channelMap.get(row.getAttribute('data-channel-id'));
      if (ch) openPlayer(ch);
    }
  });

  // Bottom sheets
  document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-close-sheet');
      const sheet = document.getElementById(id);
      if (sheet) closeSheet(sheet);
    });
  });

  [els.countrySheet, els.categorySheet].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeSheet(backdrop);
    });
  });

  els.countrySearchInput.addEventListener('input', () => {
    renderCountrySheet(els.countrySearchInput.value);
  });

  els.countrySheetList.addEventListener('click', (e) => {
    const row = e.target.closest('[data-pick-country]');
    if (!row) return;
    state.filters.country = row.getAttribute('data-pick-country') || '';
    closeSheet(els.countrySheet);
    applyFilters();
    switchTab('channels');
  });

  els.categorySheetList.addEventListener('click', (e) => {
    const row = e.target.closest('[data-pick-category]');
    if (!row) return;
    state.filters.category = row.getAttribute('data-pick-category') || '';
    closeSheet(els.categorySheet);
    applyFilters();
    switchTab('channels');
  });

  // ===== ARRANQUE =====
  async function boot() {
    applyTheme(state.theme);
    applyDesktopMode(state.desktopExpanded);
    updateClock();
    setInterval(updateClock, 15000);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    await initServerInfo();
    await loadPlaylist(false);
  }

  boot();
})();
