(function () {
  var settings = Object.assign({}, SRH.DEFAULTS);
  var processor = null;
  var observer = null;
  var scheduleTimer = null;
  var processing = false;
  var PROCESS_DEBOUNCE_MS = 250;

  function runProcess() {
    if (!settings.enabled || !processor || processing) return;
    if (document.visibilityState === 'hidden') return;
    processing = true;
    processor.processDocument(function () {
      processing = false;
    });
  }

  function scheduleProcess(immediate) {
    if (scheduleTimer !== null) return;
    if (immediate) {
      runProcess();
      return;
    }
    scheduleTimer = setTimeout(function () {
      scheduleTimer = null;
      runProcess();
    }, PROCESS_DEBOUNCE_MS);
  }

  function applySettings(next) {
    var wasEnabled = settings.enabled;
    var needsReprocess = settings.boldStarts !== next.boldStarts ||
      settings.startBoldRatio !== next.startBoldRatio;
    settings = SRH.sanitize(next);
    if (!processor) return;
    processor.setSettings(settings);
    processor.applyVisualSettings();

    if (settings.enabled && !wasEnabled) {
      scheduleProcess(true);
    } else if (!settings.enabled && wasEnabled) {
      processor.restoreAll();
    } else if (settings.enabled && needsReprocess) {
      processor.restoreAll();
      scheduleProcess(true);
    }
  }

  function init() {
    if (!document.documentElement) return;

    SRH.storage.get().then(function (stored) {
      settings = SRH.sanitize(stored);
      processor = new SRH.TextProcessor(settings);
      processor.applyVisualSettings();

      observer = new MutationObserver(function (mutations) {
        if (!settings.enabled || !processor) return;
        if (processor.isMutating()) return;
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          if (m.type === 'childList' || m.type === 'characterData') {
            scheduleProcess();
            return;
          }
        }
      });
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true
      });

      SRH.storage.onChanged(function (changes, area) {
        if (area !== SRH.STORAGE_AREA) return;
        SRH.storage.get().then(applySettings);
      });

      try {
        SRH.runtime.onMessage.addListener(function (message, sender, sendResponse) {
          if (message && message.type === 'SRH_STATUS') {
            sendResponse({
              ok: true,
              enabled: settings.enabled,
              applied: document.querySelectorAll('.srh-w').length > 0
            });
          } else if (message && message.type === 'SRH_APPLY') {
            if (settings.enabled) scheduleProcess(true);
            sendResponse({ ok: true });
          }
        });
      } catch (e) {
        /* no-op */
      }

      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') scheduleProcess(true);
      });

      if (settings.enabled) scheduleProcess(true);
    });
  }

  init();
})();