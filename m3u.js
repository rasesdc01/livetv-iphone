(function (global) {
  'use strict';

  const CATEGORY_META = {
    General:       { label: 'General',         color: '#0A84FF', icon: 'tv' },
    News:          { label: 'Noticias',        color: '#FF453A', icon: 'newspaper' },
    Entertainment: { label: 'Entretenimiento', color: '#BF5AF2', icon: 'sparkles' },
    Sports:        { label: 'Deportes',        color: '#30D158', icon: 'sport' },
    Movies:        { label: 'Películas',       color: '#FF9F0A', icon: 'film' },
    Series:        { label: 'Series',          color: '#FF375F', icon: 'clapper' },
    Music:         { label: 'Música',          color: '#FA2D48', icon: 'music' },
    Kids:          { label: 'Infantil',        color: '#FFD60A', icon: 'star' },
    Animation:     { label: 'Animación',       color: '#5AC8FA', icon: 'wand' },
    Documentary:   { label: 'Documentales',    color: '#64D2FF', icon: 'globe' },
    Education:     { label: 'Educación',       color: '#5E5CE6', icon: 'book' },
    Religious:     { label: 'Religión',        color: '#AC8E68', icon: 'flame' },
    Comedy:        { label: 'Comedia',         color: '#FF9F0A', icon: 'smile' },
    Business:      { label: 'Negocios',        color: '#32ADE6', icon: 'chart' },
    Science:       { label: 'Ciencia',         color: '#30B0C7', icon: 'atom' },
    Culture:       { label: 'Cultura',         color: '#AF52DE', icon: 'theater' },
    Lifestyle:     { label: 'Estilo de vida',  color: '#FF6482', icon: 'heart' },
    Cooking:       { label: 'Cocina',          color: '#FF9500', icon: 'utensils' },
    Travel:        { label: 'Viajes',          color: '#34C759', icon: 'plane' },
    Weather:       { label: 'Clima',           color: '#64D2FF', icon: 'cloud' },
    Family:        { label: 'Familia',         color: '#FF2D55', icon: 'users' },
    Classic:       { label: 'Clásicos',        color: '#C7A26B', icon: 'clock' },
    Auto:          { label: 'Motor',           color: '#FF6961', icon: 'car' },
    Shop:          { label: 'Compras',         color: '#30D158', icon: 'bag' },
    Public:        { label: 'Público',         color: '#5AC8FA', icon: 'building' },
    Legislative:   { label: 'Legislativo',     color: '#8E8E93', icon: 'landmark' },
    Outdoor:       { label: 'Aire libre',      color: '#32D74B', icon: 'leaf' },
    Relax:         { label: 'Relax',           color: '#66D4CF', icon: 'wave' },
    Interactive:   { label: 'Interactivo',     color: '#0A84FF', icon: 'bolt' },
    Undefined:     { label: 'Otros',           color: '#636366', icon: 'grid' },
  };

  const MONOGRAM_GRADIENTS = [
    ['#0A84FF', '#5E5CE6'],
    ['#FF375F', '#FF9F0A'],
    ['#30D158', '#00C7BE'],
    ['#BF5AF2', '#5E5CE6'],
    ['#FF453A', '#FF375F'],
    ['#5AC8FA', '#0A84FF'],
    ['#FF9F0A', '#FFD60A'],
    ['#64D2FF', '#30B0C7'],
  ];

  const EXTRA_REGIONS = {
    XK: 'Kosovo',
  };

  let regionNames = null;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      regionNames = new Intl.DisplayNames(['es'], { type: 'region' });
    }
  } catch (_) {
    regionNames = null;
  }

  const regionCache = new Map();
  const flagCache = new Map();

  function normalizeText(str) {
    if (!str) return '';
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function hashId(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function normalizeCountryCode(rawCode) {
    if (!rawCode) return '';
    const upper = rawCode.toUpperCase();
    return upper === 'UK' ? 'GB' : upper;
  }

  function getCountryName(code) {
    if (!code) return 'Internacional';
    if (regionCache.has(code)) return regionCache.get(code);
    let name = EXTRA_REGIONS[code] || '';
    if (!name && regionNames) {
      try {
        name = regionNames.of(code) || '';
      } catch (_) {
        name = '';
      }
    }
    if (!name || name === code) name = code;
    regionCache.set(code, name);
    return name;
  }

  function getFlagEmoji(code) {
    if (!code || code.length !== 2) return '🌐';
    if (flagCache.has(code)) return flagCache.get(code);
    const c1 = code.charCodeAt(0);
    const c2 = code.charCodeAt(1);
    let flag = '🌐';
    if (c1 >= 65 && c1 <= 90 && c2 >= 65 && c2 <= 90) {
      flag = String.fromCodePoint(0x1f1e6 + (c1 - 65), 0x1f1e6 + (c2 - 65));
    }
    flagCache.set(code, flag);
    return flag;
  }

  function getCategoryMeta(catKey) {
    return (
      CATEGORY_META[catKey] || {
        label: catKey || 'Otros',
        color: '#8E8E93',
        icon: 'grid',
      }
    );
  }

  function getMonogram(name) {
    const clean = (name || 'TV').trim();
    const words = clean.split(/[\s+\-_/]+/).filter(Boolean);
    let initials = '';
    if (words.length >= 2) {
      initials = (words[0][0] || '') + (words[1][0] || '');
    } else if (words.length === 1) {
      initials = words[0].slice(0, 2);
    }
    initials = initials.toUpperCase() || 'TV';
    let sum = 0;
    for (let i = 0; i < clean.length; i++) sum += clean.charCodeAt(i);
    const grad = MONOGRAM_GRADIENTS[sum % MONOGRAM_GRADIENTS.length];
    return { initials, gradient: grad };
  }

  function splitExtinfHeader(line) {
    // Encuentra la primera coma fuera de comillas dobles
    let inQuotes = false;
    let commaIdx = -1;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        commaIdx = i;
        break;
      }
    }
    if (commaIdx === -1) {
      return { metaPart: line, rawTitle: '' };
    }
    return {
      metaPart: line.slice(0, commaIdx),
      rawTitle: line.slice(commaIdx + 1).trim(),
    };
  }

  function parseTitleDetails(rawTitle) {
    let working = rawTitle || 'Canal sin nombre';
    const geoBlocked = /\[geo-?blocked\]/i.test(working);
    const not247 = /\[not\s*24\/7\]/i.test(working);

    working = working.replace(/\s*\[(geo-?blocked|not\s*24\/7|24\/7)\]/gi, '');

    let quality = '';
    const qualMatch = working.match(/\((4K|2160p|1440p|1080p|720p|576p|480p|360p|270p|240p|180p|HD|FHD|UHD|SD)\)\s*$/i);
    if (qualMatch) {
      quality = qualMatch[1];
      working = working.slice(0, qualMatch.index).trim();
    }

    const cleanName = working.trim() || rawTitle.trim() || 'Canal en vivo';
    const isHD =
      /^(4k|2160p|1440p|1080p|720p|hd|fhd|uhd)$/i.test(quality) ||
      /\b(HD|FHD|UHD|4K)\b/.test(cleanName);

    return { cleanName, quality, isHD, geoBlocked, not247 };
  }

  function detectFormat(url) {
    const lower = url.toLowerCase();
    if (!lower.startsWith('http://') && !lower.startsWith('https://')) {
      return 'unsupported';
    }
    if (/\.mpd(\?|$|#)/i.test(lower)) {
      return 'dash';
    }
    return 'hls';
  }

  function parse(text) {
    const lines = text.split(/\r?\n/);
    const channels = [];
    const countryCounts = new Map();
    const categoryCounts = new Map();

    let currentMeta = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      if (line.startsWith('#EXTINF')) {
        const { metaPart, rawTitle } = splitExtinfHeader(line);
        const attrs = {};
        const attrRe = /([a-zA-Z0-9_-]+)="([^"]*)"/g;
        let m;
        while ((m = attrRe.exec(metaPart)) !== null) {
          attrs[m[1].toLowerCase()] = m[2];
        }
        currentMeta = {
          tvgId: attrs['tvg-id'] || '',
          logo: attrs['tvg-logo'] || '',
          groupTitle: attrs['group-title'] || 'Undefined',
          userAgent: attrs['http-user-agent'] || '',
          referrer: attrs['http-referrer'] || '',
          rawTitle,
        };
        continue;
      }

      if (line.startsWith('#EXTVLCOPT:')) {
        if (currentMeta) {
          const opt = line.slice(11);
          if (opt.startsWith('http-user-agent=')) {
            currentMeta.userAgent = opt.slice(16).trim();
          } else if (opt.startsWith('http-referrer=')) {
            currentMeta.referrer = opt.slice(14).trim();
          }
        }
        continue;
      }

      if (line.startsWith('#')) {
        continue;
      }

      if (currentMeta) {
        const url = line;
        const meta = currentMeta;
        currentMeta = null;

        const { cleanName, quality, isHD, geoBlocked, not247 } = parseTitleDetails(meta.rawTitle);

        let rawCategories = meta.groupTitle
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean);
        if (rawCategories.length === 0) rawCategories = ['Undefined'];

        const categories = [];
        const categoryLabels = [];
        for (let c = 0; c < rawCategories.length; c++) {
          const key = rawCategories[c];
          if (!categories.includes(key)) {
            categories.push(key);
            const cMeta = getCategoryMeta(key);
            categoryLabels.push(cMeta.label);
            categoryCounts.set(key, (categoryCounts.get(key) || 0) + 1);
          }
        }

        const cMatch = meta.tvgId.match(/\.([a-zA-Z]{2})(?:@|$)/);
        const countryCode = cMatch ? normalizeCountryCode(cMatch[1]) : '';
        const countryName = getCountryName(countryCode);
        const flag = getFlagEmoji(countryCode);

        if (countryCode) {
          countryCounts.set(countryCode, (countryCounts.get(countryCode) || 0) + 1);
        }

        const format = detectFormat(url);
        const isHttps = url.startsWith('https://');
        const id = hashId(meta.tvgId + '|' + url);

        const _search = normalizeText(
          `${cleanName} ${meta.rawTitle} ${countryName} ${countryCode} ${categoryLabels.join(' ')} ${categories.join(' ')} ${meta.tvgId}`
        );

        channels.push({
          id,
          index: channels.length,
          name: meta.rawTitle || cleanName,
          cleanName,
          quality,
          isHD,
          geoBlocked,
          not247,
          tvgId: meta.tvgId,
          logo: meta.logo,
          categories,
          categoryLabels,
          primaryCategory: categories[0],
          primaryCategoryLabel: categoryLabels[0],
          countryCode,
          countryName,
          flag,
          url,
          format,
          isHttps,
          userAgent: meta.userAgent,
          referrer: meta.referrer,
          _search,
        });
      }
    }

    const categoriesList = Array.from(categoryCounts.entries())
      .map(([key, count]) => ({
        key,
        count,
        ...getCategoryMeta(key),
      }))
      .sort((a, b) => b.count - a.count);

    const countriesList = Array.from(countryCounts.entries())
      .map(([code, count]) => ({
        code,
        name: getCountryName(code),
        flag: getFlagEmoji(code),
        count,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      channels,
      categories: categoriesList,
      countries: countriesList,
    };
  }

  global.M3UParser = {
    parse,
    normalizeText,
    getCategoryMeta,
    getCountryName,
    getFlagEmoji,
    getMonogram,
  };
})(window);
