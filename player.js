(function (global) {
  'use strict';

  class LivePlayerEngine {
    constructor() {
      this.video = null;
      this.hls = null;
      this.dash = null;
      this.hasProxy = false;
      this.proxyBaseUrl = '';
      this.mode = 'auto'; // 'auto' | 'proxy' | 'direct'
      this.currentChannel = null;
      this.currentViaProxy = false;
      this.watchdogTimer = null;
      this.retriedWithProxy = false;
      this.playSession = 0;

      this.callbacks = {
        onState: () => {},
        onPrev: () => {},
        onNext: () => {},
        onMeta: () => {},
      };

      this._onVideoPlaying = this._handleVideoPlaying.bind(this);
      this._onVideoWaiting = this._handleVideoWaiting.bind(this);
      this._onVideoPause = this._handleVideoPause.bind(this);
      this._onVideoError = this._handleVideoError.bind(this);
      this._onVideoLoadedMeta = this._handleVideoLoadedMeta.bind(this);
    }

    init(videoEl, callbacks = {}) {
      this.video = videoEl;
      this.callbacks = { ...this.callbacks, ...callbacks };

      this.video.addEventListener('playing', this._onVideoPlaying);
      this.video.addEventListener('waiting', this._onVideoWaiting);
      this.video.addEventListener('pause', this._onVideoPause);
      this.video.addEventListener('error', this._onVideoError);
      this.video.addEventListener('loadedmetadata', this._onVideoLoadedMeta);

      this._setupMediaSessionActions();
    }

    setHasProxy(flag) {
      this.hasProxy = Boolean(flag);
    }

    setProxyBaseUrl(url) {
      const cleaned = String(url || '').trim().replace(/\/+$/, '');
      this.proxyBaseUrl = cleaned;
    }

    setMode(mode) {
      if (mode === 'auto' || mode === 'proxy' || mode === 'direct') {
        this.mode = mode;
      }
    }

    hasNativeHls() {
      if (!this.video) return false;
      return this.video.canPlayType('application/vnd.apple.mpegurl') !== '';
    }

    buildProxyUrl(channel, overrideUrl) {
      const target = overrideUrl || channel.url;
      const params = new URLSearchParams();
      params.set('url', target);
      if (channel.userAgent) params.set('ua', channel.userAgent);
      if (channel.referrer) params.set('ref', channel.referrer);
      return `${this.proxyBaseUrl}/api/proxy?${params.toString()}`;
    }

    shouldUseProxy(channel) {
      if (!this.hasProxy) return false;
      if (this.mode === 'proxy') return true;
      if (this.mode === 'direct') return false;

      // Modo inteligente ('auto'):
      if (channel.format === 'dash') {
        return true;
      }

      if (this.hasNativeHls()) {
        // Safari nativo: directo si es HTTPS y sin cabeceras especiales; proxy en caso contrario
        const needsCustomHeaders = Boolean(channel.userAgent || channel.referrer);
        const mixedContent = window.location.protocol === 'https:' && !channel.isHttps;
        return needsCustomHeaders || mixedContent;
      }

      // Chrome/Firefox/Edge (hls.js): usar proxy local para evitar errores CORS en streams IPTV
      return true;
    }

    clearWatchdog() {
      if (this.watchdogTimer) {
        clearTimeout(this.watchdogTimer);
        this.watchdogTimer = null;
      }
    }

    startWatchdog(sessionId) {
      this.clearWatchdog();
      this.watchdogTimer = setTimeout(() => {
        if (sessionId !== this.playSession) return;
        if (!this.video) return;
        const notReady = this.video.readyState < 2 || this.video.paused;
        if (notReady) {
          if (this._tryFallbackToProxy(sessionId, 'Tiempo de espera agotado')) return;
          this.callbacks.onState('error', {
            message: 'El canal tardó demasiado en responder. Puede estar fuera de línea o bloqueado en tu región.',
            viaProxy: this.currentViaProxy,
          });
        }
      }, 14000);
    }

    destroyEngines() {
      this.clearWatchdog();
      if (this.hls) {
        try {
          this.hls.destroy();
        } catch (_) {}
        this.hls = null;
      }
      if (this.dash) {
        try {
          this.dash.reset();
        } catch (_) {}
        this.dash = null;
      }
      if (this.video) {
        this.video.pause();
        this.video.removeAttribute('src');
        try {
          this.video.load();
        } catch (_) {}
      }
    }

    stop() {
      this.playSession++;
      this.destroyEngines();
      this.currentChannel = null;
      this.callbacks.onState('idle', {});
    }

    play(channel, options = {}) {
      if (!this.video || !channel) return;
      this.playSession++;
      const sessionId = this.playSession;

      this.destroyEngines();
      this.currentChannel = channel;
      this.retriedWithProxy = Boolean(options.forceProxy);

      if (channel.format === 'unsupported') {
        this.callbacks.onState('unsupported', {
          message: 'Este canal usa protocolo RTMP/SRT, no compatible de forma nativa con navegadores o iPhone.',
        });
        return;
      }

      if (!this.hasProxy && window.location.protocol === 'https:' && !channel.isHttps) {
        this.callbacks.onState('error', {
          message: 'Este canal transmite por HTTP sin cifrar y Safari/navegadores bloquean contenido mixto en páginas HTTPS. Activa el filtro "HTTPS" en la pestaña Canales para ver los más de 9,100 canales compatibles.',
          viaProxy: false,
        });
        return;
      }

      const useProxy = options.forceProxy ? this.hasProxy : this.shouldUseProxy(channel);
      this.currentViaProxy = useProxy;
      const streamUrl = useProxy ? this.buildProxyUrl(channel) : channel.url;

      this._updateMediaSession(channel);
      this.callbacks.onState('loading', { viaProxy: useProxy });
      this.startWatchdog(sessionId);

      if (channel.format === 'dash') {
        this._playDash(channel, streamUrl, useProxy, sessionId);
        return;
      }

      if (this.hasNativeHls()) {
        this._playNativeHls(streamUrl, sessionId);
      } else if (global.Hls && global.Hls.isSupported()) {
        this._playHlsJs(streamUrl, sessionId);
      } else {
        this._playNativeHls(streamUrl, sessionId);
      }
    }

    _playNativeHls(streamUrl, sessionId) {
      if (sessionId !== this.playSession) return;
      this.video.src = streamUrl;
      const playPromise = this.video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          if (sessionId !== this.playSession) return;
          if (err && err.name === 'NotAllowedError') {
            this.clearWatchdog();
            this.callbacks.onState('paused', { needsGesture: true, viaProxy: this.currentViaProxy });
          }
        });
      }
    }

    _playHlsJs(streamUrl, sessionId) {
      const Hls = global.Hls;
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
        maxBufferLength: 24,
        manifestLoadingTimeOut: 12000,
        levelLoadingTimeOut: 12000,
        fragLoadingTimeOut: 14000,
      });
      this.hls = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        if (sessionId !== this.playSession) return;
        const levels = data && data.levels ? data.levels : [];
        if (levels.length) {
          const best = levels[levels.length - 1];
          if (best && best.height) {
            this.callbacks.onMeta({ resolution: `${best.height}p` });
          }
        }
        const p = this.video.play();
        if (p && typeof p.catch === 'function') {
          p.catch((err) => {
            if (sessionId !== this.playSession) return;
            if (err && err.name === 'NotAllowedError') {
              this.clearWatchdog();
              this.callbacks.onState('paused', { needsGesture: true, viaProxy: this.currentViaProxy });
            }
          });
        }
      });

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (sessionId !== this.playSession) return;
        if (!data || !data.fatal) return;

        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          try {
            hls.recoverMediaError();
            return;
          } catch (_) {}
        }

        if (this._tryFallbackToProxy(sessionId, 'Fallo de red/CORS')) {
          return;
        }

        this.clearWatchdog();
        this.callbacks.onState('error', {
          message: 'No se pudo cargar la transmisión en vivo (stream caído o bloqueado).',
          viaProxy: this.currentViaProxy,
        });
      });

      hls.loadSource(streamUrl);
      hls.attachMedia(this.video);
    }

    _playDash(channel, streamUrl, useProxy, sessionId) {
      if (!global.dashjs || typeof global.dashjs.MediaPlayer !== 'function') {
        this.clearWatchdog();
        this.callbacks.onState('error', {
          message: 'El reproductor DASH no está disponible en este navegador.',
          viaProxy: useProxy,
        });
        return;
      }

      const player = global.dashjs.MediaPlayer().create();
      this.dash = player;

      if (useProxy && typeof player.extend === 'function') {
        const self = this;
        player.extend(
          'RequestModifier',
          function () {
            return {
              modifyRequestURL: function (reqUrl) {
                if (!reqUrl) return reqUrl;
                if (reqUrl.includes('/api/proxy?')) return reqUrl;
                return self.buildProxyUrl(channel, reqUrl);
              },
            };
          },
          true
        );
      }

      player.on(global.dashjs.MediaPlayer.events.ERROR, () => {
        if (sessionId !== this.playSession) return;
        this.clearWatchdog();
        this.callbacks.onState('error', {
          message: 'Error al reproducir stream DASH (.mpd). Puede requerir DRM o estar inactivo.',
          viaProxy: useProxy,
        });
      });

      player.initialize(this.video, streamUrl, true);
    }

    _tryFallbackToProxy(sessionId, _reason) {
      if (sessionId !== this.playSession) return false;
      if (
        this.mode === 'auto' &&
        this.hasProxy &&
        !this.currentViaProxy &&
        !this.retriedWithProxy &&
        this.currentChannel &&
        this.currentChannel.format !== 'unsupported'
      ) {
        this.play(this.currentChannel, { forceProxy: true });
        return true;
      }
      return false;
    }

    _handleVideoPlaying() {
      this.clearWatchdog();
      const meta = {};
      if (this.video && this.video.videoHeight) {
        meta.resolution = `${this.video.videoHeight}p`;
      }
      this.callbacks.onMeta(meta);
      this.callbacks.onState('playing', { viaProxy: this.currentViaProxy });
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.playbackState = 'playing';
        } catch (_) {}
      }
    }

    _handleVideoWaiting() {
      if (!this.currentChannel) return;
      this.callbacks.onState('loading', { viaProxy: this.currentViaProxy });
    }

    _handleVideoPause() {
      if (!this.currentChannel || !this.video) return;
      if (this.video.ended) return;
      this.callbacks.onState('paused', { viaProxy: this.currentViaProxy });
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.playbackState = 'paused';
        } catch (_) {}
      }
    }

    _handleVideoLoadedMeta() {
      if (this.video && this.video.videoHeight) {
        this.callbacks.onMeta({ resolution: `${this.video.videoHeight}p` });
      }
    }

    _handleVideoError() {
      const sessionId = this.playSession;
      if (!this.currentChannel) return;
      if (this._tryFallbackToProxy(sessionId, 'Error nativo de reproducción')) {
        return;
      }
      this.clearWatchdog();
      this.callbacks.onState('error', {
        message: 'No se pudo reproducir el canal en este momento.',
        viaProxy: this.currentViaProxy,
      });
    }

    _setupMediaSessionActions() {
      if (!('mediaSession' in navigator)) return;
      const setHandler = (action, fn) => {
        try {
          navigator.mediaSession.setActionHandler(action, fn);
        } catch (_) {}
      };
      setHandler('play', () => this.togglePlay(true));
      setHandler('pause', () => this.togglePlay(false));
      setHandler('previoustrack', () => this.callbacks.onPrev());
      setHandler('nexttrack', () => this.callbacks.onNext());
    }

    _updateMediaSession(channel) {
      if (!('mediaSession' in navigator) || typeof global.MediaMetadata !== 'function') return;
      try {
        const artwork = [];
        if (channel.logo && channel.logo.startsWith('https://')) {
          artwork.push({ src: channel.logo, sizes: '256x256', type: 'image/png' });
        }
        navigator.mediaSession.metadata = new global.MediaMetadata({
          title: channel.cleanName,
          artist: `${channel.countryName} · ${channel.primaryCategoryLabel}`,
          album: 'LiveTV · En vivo',
          artwork,
        });
      } catch (_) {}
    }

    togglePlay(forcePlay) {
      if (!this.video) return;
      if (forcePlay === true || this.video.paused) {
        const p = this.video.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } else {
        this.video.pause();
      }
    }

    toggleMute() {
      if (!this.video) return false;
      this.video.muted = !this.video.muted;
      return this.video.muted;
    }

    supportsPiP() {
      if (!this.video) return false;
      return Boolean(
        document.pictureInPictureEnabled ||
          typeof this.video.webkitSetPresentationMode === 'function'
      );
    }

    async requestPiP() {
      if (!this.video) return false;
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          return true;
        }
        if (typeof this.video.requestPictureInPicture === 'function') {
          await this.video.requestPictureInPicture();
          return true;
        }
        if (typeof this.video.webkitSetPresentationMode === 'function') {
          const next =
            this.video.webkitPresentationMode === 'picture-in-picture'
              ? 'inline'
              : 'picture-in-picture';
          this.video.webkitSetPresentationMode(next);
          return true;
        }
      } catch (_) {}
      return false;
    }

    supportsAirPlay() {
      return Boolean(this.video && typeof this.video.webkitShowPlaybackTargetPicker === 'function');
    }

    requestAirPlay() {
      if (this.supportsAirPlay()) {
        try {
          this.video.webkitShowPlaybackTargetPicker();
          return true;
        } catch (_) {}
      }
      return false;
    }

    async requestFullscreen(stageEl) {
      if (!this.video) return false;
      try {
        if (typeof this.video.webkitEnterFullscreen === 'function') {
          this.video.webkitEnterFullscreen();
          return true;
        }
        const target = stageEl || this.video;
        if (document.fullscreenElement) {
          await document.exitFullscreen();
          return true;
        }
        if (typeof target.requestFullscreen === 'function') {
          await target.requestFullscreen();
          return true;
        }
      } catch (_) {}
      return false;
    }
  }

  global.LivePlayer = new LivePlayerEngine();
})(window);
