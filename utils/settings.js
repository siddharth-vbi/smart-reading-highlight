var SRH = window.SRH || (window.SRH = {});

(function () {
  var storageApi = null;
  try {
    storageApi = (typeof browser !== 'undefined' && browser.storage && browser.storage.sync)
      ? browser.storage.sync
      : chrome.storage.sync;
  } catch (e) {
    storageApi = null;
  }

  SRH.STORAGE_AREA = 'sync';

  SRH.DEFAULTS = {
    enabled: true,
    emphasizeRegular: true,
    normalOpacity: 0.55,
    fillerOpacity: 0.3,
    emphasizeImportant: true,
    boldImportant: true,
    boldStarts: false,
    startBoldRatio: 0.4,
    highlightColor: '#ffd54f',
    intensity: 'balanced',
    version: 2
  };

  SRH.INTENSITY_PRESETS = {
    gentle:   { label: 'Gentle',   normalOpacity: 0.7,  fillerOpacity: 0.45 },
    balanced: { label: 'Balanced', normalOpacity: 0.55, fillerOpacity: 0.3 },
    strong:   { label: 'Strong',   normalOpacity: 0.42, fillerOpacity: 0.2 }
  };

  SRH.KEYWORD_MIN_FREQ = 4;

  function clamp(value, min, max, fallback) {
    if (typeof value !== 'number' || isNaN(value)) return fallback;
    return Math.min(max, Math.max(min, value));
  }

  function isHexColor(value) {
    return typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);
  }

  SRH.sanitize = function (raw) {
    var s = Object.assign({}, SRH.DEFAULTS);
    if (!raw || typeof raw !== 'object') return s;
    if (typeof raw.enabled === 'boolean') s.enabled = raw.enabled;
    if (typeof raw.emphasizeRegular === 'boolean') s.emphasizeRegular = raw.emphasizeRegular;
    if (typeof raw.emphasizeImportant === 'boolean') s.emphasizeImportant = raw.emphasizeImportant;
    if (typeof raw.boldImportant === 'boolean') s.boldImportant = raw.boldImportant;
    if (typeof raw.boldStarts === 'boolean') s.boldStarts = raw.boldStarts;
    s.startBoldRatio = clamp(raw.startBoldRatio, 0.2, 0.6, s.startBoldRatio);
    s.normalOpacity = clamp(raw.normalOpacity, 0.2, 0.9, s.normalOpacity);
    s.fillerOpacity = clamp(raw.fillerOpacity, 0.1, 0.7, s.fillerOpacity);
    if (s.fillerOpacity > s.normalOpacity) s.fillerOpacity = s.normalOpacity;
    if (isHexColor(raw.highlightColor)) s.highlightColor = raw.highlightColor;
    if (SRH.INTENSITY_PRESETS[raw.intensity]) s.intensity = raw.intensity;
    return s;
  };

  SRH.presetFor = function (settings) {
    var presets = SRH.INTENSITY_PRESETS;
    for (var key in presets) {
      var p = presets[key];
      if (Math.abs(p.normalOpacity - settings.normalOpacity) < 0.001 &&
          Math.abs(p.fillerOpacity - settings.fillerOpacity) < 0.001) {
        return key;
      }
    }
    return 'custom';
  };

  SRH.hexToRgba = function (hex, alpha) {
    var value = String(hex || '').replace('#', '');
    if (value.length === 3) {
      value = value.split('').map(function (c) { return c + c; }).join('');
    }
    var n = parseInt(value, 16);
    if (isNaN(n)) return 'rgba(255,213,79,' + alpha + ')';
    var r = (n >> 16) & 255;
    var g = (n >> 8) & 255;
    var b = n & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  };

  SRH.storage = {
    get: function () {
      return new Promise(function (resolve) {
        if (!storageApi) {
          resolve(Object.assign({}, SRH.DEFAULTS));
          return;
        }
        storageApi.get(SRH.DEFAULTS, function (result) {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve(Object.assign({}, SRH.DEFAULTS));
            return;
          }
          resolve(result || {});
        });
      });
    },
    set: function (obj) {
      return new Promise(function (resolve) {
        if (!storageApi) {
          resolve();
          return;
        }
        storageApi.set(obj, function () {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve();
            return;
          }
          resolve();
        });
      });
    },
    onChanged: function (callback) {
      try {
        var storage = (typeof browser !== 'undefined' && browser.storage) ? browser.storage : chrome.storage;
        storage.onChanged.addListener(callback);
      } catch (e) {
        /* no-op */
      }
    }
  };

  SRH.runtime = (typeof browser !== 'undefined' && browser.runtime) ? browser.runtime : chrome.runtime;
  SRH.tabs = (typeof browser !== 'undefined' && browser.tabs) ? browser.tabs : chrome.tabs;
})();
