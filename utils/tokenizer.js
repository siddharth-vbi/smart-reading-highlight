var SRH = window.SRH || (window.SRH = {});

SRH.Tokenizer = (function () {
  var WORD_RE = /(\d(?:[.,]\d+|\d)*|[\p{L}\p{N}]+(?:['\u2019\u2018\u00B4\-][\p{L}\p{N}]+)*)/gu;
  var SENTENCE_END = /[.!?\u203C\u203D]\s*$/;

  function Tokenizer() {}

  Tokenizer.prototype.tokenize = function (text) {
    var tokens = [];
    if (!text) return tokens;
    WORD_RE.lastIndex = 0;
    var last = 0;
    var match;
    while ((match = WORD_RE.exec(text)) !== null) {
      if (match.index > last) {
        tokens.push({ type: 'sep', value: text.slice(last, match.index) });
      }
      tokens.push({ type: 'word', value: match[0] });
      last = match.index + match[0].length;
    }
    if (last < text.length) {
      tokens.push({ type: 'sep', value: text.slice(last) });
    }
    return tokens;
  };

  Tokenizer.prototype.endsSentence = function (separator) {
    return SENTENCE_END.test(separator);
  };

  return Tokenizer;
})();
