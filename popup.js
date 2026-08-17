(function () {
  function $(id) {
    return document.getElementById(id);
  }

  var els = {
    enabled: $('enabled'),
    emphasizeRegular: $('emphasizeRegular'),
    fillerOpacity: $('fillerOpacity'),
    fillerValue: $('fillerValue'),
    emphasizeImportant: $('emphasizeImportant'),
    boldImportant: $('boldImportant'),
    boldStarts: $('boldStarts'),
    swatches: $('swatches'),
    colorPicker: $('colorPicker'),
    intensity: $('intensity'),
    reset: $('reset'),
    openOptions: $('openOptions'),
    status: $('status')
  };

  var current = Object.assign({}, SRH.DEFAULTS);

  function render() {
    els.enabled.checked = current.enabled;
    els.emphasizeRegular.checked = current.emphasizeRegular;
    els.fillerOpacity.value = Math.round(current.fillerOpacity * 100);
    els.fillerValue.textContent = Math.round(current.fillerOpacity * 100) + '%';
    els.emphasizeImportant.checked = current.emphasizeImportant;
    els.boldImportant.checked = current.boldImportant;
    els.boldStarts.checked = current.boldStarts;
    els.colorPicker.value = current.highlightColor;
    document.body.classList.toggle('disabled', !current.enabled);
    markIntensity();
    markSwatches();
  }

  function markIntensity() {
    var preset = SRH.presetFor(current);
    var buttons = els.intensity.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('active', buttons[i].dataset.intensity === preset);
    }
  }

  function markSwatches() {
    var sw = els.swatches.querySelectorAll('.swatch');
    for (var i = 0; i < sw.length; i++) {
      sw[i].classList.toggle('active', sw[i].dataset.color === current.highlightColor);
    }
  }

  function save(patch) {
    current = SRH.sanitize(Object.assign({}, current, patch));
    SRH.storage.set(current);
    render();
  }

  function bind() {
    els.enabled.addEventListener('change', function () {
      save({ enabled: els.enabled.checked });
    });
    els.emphasizeRegular.addEventListener('change', function () {
      save({ emphasizeRegular: els.emphasizeRegular.checked });
    });
    els.fillerOpacity.addEventListener('input', function () {
      var v = Number(els.fillerOpacity.value) / 100;
      save({ fillerOpacity: v, intensity: 'custom' });
    });
    els.emphasizeImportant.addEventListener('change', function () {
      save({ emphasizeImportant: els.emphasizeImportant.checked });
    });
    els.boldImportant.addEventListener('change', function () {
      save({ boldImportant: els.boldImportant.checked });
    });
    els.boldStarts.addEventListener('change', function () {
      save({ boldStarts: els.boldStarts.checked });
    });
    els.colorPicker.addEventListener('input', function () {
      save({ highlightColor: els.colorPicker.value });
    });

    els.swatches.addEventListener('click', function (event) {
      var target = event.target.closest('.swatch');
      if (!target) return;
      save({ highlightColor: target.dataset.color });
    });

    els.intensity.addEventListener('click', function (event) {
      var target = event.target.closest('button[data-intensity]');
      if (!target) return;
      var preset = SRH.INTENSITY_PRESETS[target.dataset.intensity];
      save({
        intensity: target.dataset.intensity,
        normalOpacity: preset.normalOpacity,
        fillerOpacity: preset.fillerOpacity
      });
    });

    els.reset.addEventListener('click', function () {
      current = Object.assign({}, SRH.DEFAULTS);
      SRH.storage.set(current);
      render();
    });

    els.openOptions.addEventListener('click', function (event) {
      event.preventDefault();
      if (SRH.runtime.openOptionsPage) SRH.runtime.openOptionsPage();
    });
  }

  function setStatus(text, ok) {
    els.status.textContent = text;
    els.status.classList.toggle('ok', !!ok);
  }

  function queryActiveTab() {
    try {
      SRH.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        var tab = tabs && tabs[0];
        if (!tab || typeof tab.id !== 'number') {
          setStatus('No active tab');
          return;
        }
        try {
          SRH.runtime.sendMessage(
            { type: 'SRH_STATUS' },
            function (response) {
              if (SRH.runtime.lastError) {
                setStatus('Not available on this page');
                return;
              }
              if (response && response.ok) {
                setStatus(response.enabled ? 'Active on this page' : 'Paused on this page', true);
              } else {
                setStatus('Not available on this page');
              }
            }
          );
        } catch (e) {
          setStatus('Not available on this page');
        }
      });
    } catch (e) {
      setStatus('Not available on this page');
    }
  }

  function refresh() {
    SRH.storage.get().then(function (stored) {
      current = SRH.sanitize(stored);
      render();
    });
    queryActiveTab();
  }

  bind();
  refresh();

  SRH.storage.onChanged(function (changes, area) {
    if (area === SRH.STORAGE_AREA) refresh();
  });
})();
