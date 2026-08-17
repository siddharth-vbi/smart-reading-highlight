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
    startBoldRatio: $('startBoldRatio'),
    startBoldValue: $('startBoldValue'),
    swatches: $('swatches'),
    colorPicker: $('colorPicker'),
    intensity: $('intensity'),
    reset: $('reset'),
    preview: $('preview')
  };

  var current = Object.assign({}, SRH.DEFAULTS);
  var previewProcessor = null;

  function render() {
    els.enabled.checked = current.enabled;
    els.emphasizeRegular.checked = current.emphasizeRegular;
    els.fillerOpacity.value = Math.round(current.fillerOpacity * 100);
    els.fillerValue.textContent = Math.round(current.fillerOpacity * 100) + '%';
    els.emphasizeImportant.checked = current.emphasizeImportant;
    els.boldImportant.checked = current.boldImportant;
    els.boldStarts.checked = current.boldStarts;
    els.startBoldRatio.value = Math.round(current.startBoldRatio * 100);
    els.startBoldValue.textContent = Math.round(current.startBoldRatio * 100) + '%';
    els.colorPicker.value = current.highlightColor;
    markIntensity();
    markSwatches();
    renderPreview();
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

  function renderPreview() {
    if (previewProcessor) previewProcessor.dispose();

    var spans = els.preview.querySelectorAll('.srh-w');
    for (var i = 0; i < spans.length; i++) {
      var span = spans[i];
      span.replaceWith(document.createTextNode(span.textContent));
    }

    var previewSettings = Object.assign({}, current, { enabled: true });
    previewProcessor = new SRH.TextProcessor(previewSettings);
    previewProcessor.applyVisualSettings();
    previewProcessor.processElement(els.preview);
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
    els.startBoldRatio.addEventListener('input', function () {
      save({ startBoldRatio: Number(els.startBoldRatio.value) / 100 });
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
  }

  SRH.storage.get().then(function (stored) {
    current = SRH.sanitize(stored);
    bind();
    render();
  });

  SRH.storage.onChanged(function (changes, area) {
    if (area === SRH.STORAGE_AREA) render();
  });
})();