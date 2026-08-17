var SRH = window.SRH || (window.SRH = {});

SRH.TextProcessor = (function () {
  var SKIP_SELECTOR = [
    'script', 'style', 'noscript', 'template', 'title', 'head', 'meta', 'link',
    'textarea', 'input', 'select', 'option', 'optgroup', 'button', 'datalist',
    'code', 'pre', 'kbd', 'samp', 'var', 'output', 'iframe', 'object', 'embed',
    'canvas', 'video', 'audio', 'track', 'meter', 'progress', 'nav', 'svg',
    'math', 'summary', '[contenteditable]', '[hidden]', '[aria-hidden="true"]',
    '[data-srh-ignore]', '.srh-w'
  ].join(',');

  var ROLE_SELECTOR = [
    '[role="navigation"]', '[role="menu"]', '[role="menubar"]', '[role="toolbar"]',
    '[role="tablist"]', '[role="tab"]', '[role="button"]', '[role="search"]',
    '[role="slider"]', '[role="checkbox"]', '[role="radio"]', '[role="switch"]',
    '[role="dialog"]', '[role="alertdialog"]'
  ].join(',');

  var HEADING_SELECTOR = 'h1,h2,h3,h4,h5,h6,dt,caption';
  var EMPHASIS_SELECTOR = 'strong,b,mark,blockquote';
  var BATCH_TIME_BUDGET = 10;
  var IDLE_TIMEOUT = 80;
  var STARTS_UPPER = /^\p{Lu}/u;

  function TextProcessor(settings) {
    this.settings = settings || Object.assign({}, SRH.DEFAULTS);
    this.tokenizer = new SRH.Tokenizer();
    this.classifier = new SRH.WordClassifier();
    this.processed = new WeakSet();
    this.counted = new WeakSet();
    this.frequency = new Map();
    this.knownProperNouns = new Set();
    this.batchHandle = null;
    this.mutating = false;
  }

  TextProcessor.prototype.setSettings = function (settings) {
    this.settings = settings;
  };

  TextProcessor.prototype.isMutating = function () {
    return this.mutating;
  };

  TextProcessor.prototype.contextOf = function (node) {
    var el = node.parentElement;
    var ctx = { skip: true, heading: false, emphasized: false, sentenceStart: true };
    if (!el) return ctx;

    ctx.skip = false;
    if (el.closest(SKIP_SELECTOR)) {
      ctx.skip = true;
      return ctx;
    }
    if (el.closest(ROLE_SELECTOR)) {
      ctx.skip = true;
      return ctx;
    }
    if (el.closest(HEADING_SELECTOR)) ctx.heading = true;
    if (el.closest(EMPHASIS_SELECTOR)) ctx.emphasized = true;
    return ctx;
  };

  TextProcessor.prototype.collectFromRoot = function (root, out) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (this.processed.has(node)) continue;
      var ctx = this.contextOf(node);
      if (ctx.skip) continue;
      out.push({ node: node, ctx: ctx });
    }

    var elementWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    while ((node = elementWalker.nextNode())) {
      if (node.shadowRoot) this.collectFromRoot(node.shadowRoot, out);
    }
  };

  TextProcessor.prototype.isCapitalizedWord = function (word) {
    return word.length >= 2 && STARTS_UPPER.test(word.charAt(0));
  };

  TextProcessor.prototype.bionicCount = function (len, ratio) {
    if (len <= 0) return 0;
    if (len === 1) return 1;
    var count = Math.max(1, Math.round(len * ratio));
    if (count >= len) count = len - 1;
    return count;
  };

  TextProcessor.prototype.nextTokenCapitalized = function (tokens, index) {
    for (var i = index + 1; i < tokens.length; i++) {
      if (tokens[i].type !== 'word') continue;
      return this.isCapitalizedWord(tokens[i].value) && !this.classifier.isFiller(tokens[i].value.toLowerCase());
    }
    return false;
  };

  TextProcessor.prototype.countWords = function (node) {
    var tokens = this.tokenizer.tokenize(node.data);
    var sentenceStart = true;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (t.type === 'sep') {
        sentenceStart = this.tokenizer.endsSentence(t.value);
        continue;
      }
      var lc = t.value.toLowerCase();
      if (!this.classifier.isFiller(lc) && lc.length >= 2) {
        this.frequency.set(lc, (this.frequency.get(lc) || 0) + 1);
      }
      if (this.isCapitalizedWord(t.value)) {
        if (!sentenceStart || this.nextTokenCapitalized(tokens, i)) {
          this.knownProperNouns.add(lc);
        }
      }
      sentenceStart = false;
    }
  };

  TextProcessor.prototype.processNode = function (entry) {
    var node = entry.node;
    var ctx = entry.ctx;

    if (!node.parentNode) return;

    var tokens = this.tokenizer.tokenize(node.data);
    var hasWord = false;
    for (var i = 0; i < tokens.length; i++) {
      if (tokens[i].type === 'word') {
        hasWord = true;
        break;
      }
    }
    if (!hasWord) {
      this.processed.add(node);
      return;
    }

    var frag = document.createDocumentFragment();
    var sentenceStart = ctx.sentenceStart;

    for (var j = 0; j < tokens.length; j++) {
      var token = tokens[j];
      if (token.type === 'word') {
        var lc = token.value.toLowerCase();
        var wordCtx = {
          sentenceStart: sentenceStart,
          heading: ctx.heading,
          emphasized: ctx.emphasized,
          frequency: this.frequency.get(lc) || 0,
          properNoun: this.knownProperNouns.has(lc)
        };
        sentenceStart = false;

        var cls = this.classifier.classify(token.value, wordCtx);
        var span = document.createElement('span');
        var cssClass = 'srh-w';
        if (cls === 'important') {
          cssClass += ' srh-imp';
          if (this.settings.emphasizeImportant && !ctx.heading) cssClass += ' srh-emph';
          if (this.settings.boldImportant) cssClass += ' srh-bold';
        } else if (cls === 'filler') {
          cssClass += ' srh-fill';
        } else {
          cssClass += ' srh-norm';
        }
        span.className = cssClass;

        if (this.settings.boldStarts) {
          var b = this.bionicCount(token.value.length, this.settings.startBoldRatio);
          if (b > 0) {
            var bold = document.createElement('b');
            bold.className = 'srh-bio';
            bold.textContent = token.value.slice(0, b);
            span.appendChild(bold);
            if (b < token.value.length) {
              span.appendChild(document.createTextNode(token.value.slice(b)));
            }
          } else {
            span.textContent = token.value;
          }
        } else {
          span.textContent = token.value;
        }
        frag.appendChild(span);
      } else {
        sentenceStart = this.tokenizer.endsSentence(token.value);
        frag.appendChild(document.createTextNode(token.value));
      }
    }

    this.mutating = true;
    node.replaceWith(frag);
    this.mutating = false;
    this.processed.add(node);
  };

  TextProcessor.prototype.processElement = function (root, done) {
    if (!this.settings.enabled) {
      if (done) done();
      return;
    }

    var entries = [];
    this.collectFromRoot(root, entries);

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (this.counted.has(entry.node)) continue;
      this.countWords(entry.node);
      this.counted.add(entry.node);
    }

    var index = 0;
    var total = entries.length;
    var self = this;

    function step() {
      var start = performance.now();
      while (index < total && performance.now() - start < BATCH_TIME_BUDGET) {
        self.processNode(entries[index]);
        index++;
      }
      if (index < total) {
        self.batchHandle = requestIdleCallback(step, { timeout: IDLE_TIMEOUT });
      } else {
        self.batchHandle = null;
        if (done) done();
      }
    }

    if (total === 0) {
      if (done) done();
      return;
    }
    step();
  };

  TextProcessor.prototype.processDocument = function (done) {
    this.processElement(document.documentElement, done);
  };

  TextProcessor.prototype.restoreAll = function () {
    var spans = document.querySelectorAll('.srh-w');
    this.mutating = true;
    for (var i = 0; i < spans.length; i++) {
      var span = spans[i];
      var text = document.createTextNode(span.textContent);
      span.replaceWith(text);
    }
    this.mutating = false;
    this.processed = new WeakSet();
    this.counted = new WeakSet();
    this.frequency = new Map();
    this.knownProperNouns = new Set();
  };

  TextProcessor.prototype.applyVisualSettings = function () {
    var s = this.settings;
    var rootStyle = document.documentElement.style;
    rootStyle.setProperty('--srh-normal-opacity', s.emphasizeRegular ? String(s.normalOpacity) : '1');
    rootStyle.setProperty('--srh-filler-opacity', String(s.fillerOpacity));
    rootStyle.setProperty('--srh-highlight-bg', SRH.hexToRgba(s.highlightColor, 0.42));

    var imp = document.querySelectorAll('.srh-imp');
    for (var i = 0; i < imp.length; i++) {
      imp[i].classList.toggle('srh-emph', s.emphasizeImportant);
      imp[i].classList.toggle('srh-bold', s.boldImportant);
    }
  };

  TextProcessor.prototype.dispose = function () {
    if (this.batchHandle !== null && typeof cancelIdleCallback === 'function') {
      cancelIdleCallback(this.batchHandle);
      this.batchHandle = null;
    }
  };

  return TextProcessor;
})();
