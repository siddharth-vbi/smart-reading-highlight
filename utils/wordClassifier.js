var SRH = window.SRH || (window.SRH = {});

SRH.WordClassifier = (function () {
  var FILLER = new Set([
    'a', 'an', 'the',
    'i', 'me', 'my', 'mine', 'you', 'your', 'yours', 'he', 'him', 'his', 'she',
    'her', 'hers', 'it', 'its', 'we', 'us', 'our', 'ours', 'they', 'them',
    'their', 'theirs', 'this', 'that', 'these', 'those', 'one', 'ones', 'oneself',
    'myself', 'yourself', 'himself', 'herself', 'itself', 'ourselves',
    'yourselves', 'themselves', 'nobody', 'nothing', 'somebody', 'someone',
    'something', 'anybody', 'anyone', 'anything', 'everybody', 'everyone',
    'everything', 'who', 'whom', 'whose', 'which', 'what', 'whoever', 'whomever',
    'whatever', 'whichever',
    'each', 'either', 'neither', 'few', 'many', 'much', 'more', 'most', 'some',
    'any', 'all', 'both', 'several', 'other', 'another', 'such', 'no',
    'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
    'had', 'having', 'do', 'does', 'did', 'doing', 'will', 'would', 'shall',
    'should', 'can', 'could', 'may', 'might', 'must', 'ought', 'need', 'dare',
    'used', 'gonna', 'wanna', 'gotta',
    'isn\'t', 'aren\'t', 'wasn\'t', 'weren\'t', 'ain\'t', 'doesn\'t', 'don\'t',
    'didn\'t', 'hasn\'t', 'haven\'t', 'hadn\'t', 'won\'t', 'wouldn\'t', 'can\'t',
    'cannot', 'couldn\'t', 'shouldn\'t', 'shan\'t', 'mustn\'t',
    'i\'m', 'i\'ve', 'i\'d', 'i\'ll', 'you\'re', 'you\'ve', 'you\'d', 'you\'ll',
    'he\'s', 'she\'s', 'it\'s', 'we\'re', 'we\'ve', 'we\'d', 'we\'ll',
    'they\'re', 'they\'ve', 'they\'d', 'they\'ll', 'that\'s', 'there\'s',
    'here\'s', 'who\'s', 'what\'s', 'where\'s', 'when\'s', 'why\'s', 'how\'s',
    'let\'s', 'that\'ll', 'it\'ll', 'they\'ll', 'he\'ll', 'she\'ll', 'who\'ll',
    'that\'d', 'it\'d', 'might\'ve', 'would\'ve', 'should\'ve', 'could\'ve',
    'must\'ve', 'shoulda', 'coulda', 'woulda',
    'aboard', 'about', 'above', 'across', 'after', 'against', 'along', 'amid',
    'among', 'around', 'at', 'before', 'behind', 'below', 'beneath', 'beside',
    'besides', 'between', 'beyond', 'by', 'concerning', 'despite', 'down',
    'during', 'except', 'for', 'from', 'in', 'inside', 'into', 'like', 'near',
    'of', 'off', 'on', 'onto', 'out', 'outside', 'over', 'past', 'per', 'plus',
    'regarding', 'since', 'through', 'throughout', 'till', 'to', 'toward',
    'towards', 'under', 'underneath', 'until', 'unto', 'up', 'upon', 'via',
    'with', 'within', 'without',
    'and', 'or', 'nor', 'but', 'so', 'yet', 'if', 'then', 'than', 'when',
    'while', 'where', 'whereas', 'although', 'though', 'even', 'whether',
    'unless', 'because', 'once', 'lest', 'provided', 'providing',
    'very', 'really', 'quite', 'too', 'just', 'only', 'also', 'else', 'still',
    'already', 'again', 'ever', 'never', 'always', 'often', 'sometimes',
    'usually', 'generally', 'typically', 'frequently', 'rarely', 'seldom',
    'here', 'there', 'now', 'thus', 'hence', 'therefore', 'however',
    'moreover', 'furthermore', 'nevertheless', 'nonetheless', 'meanwhile',
    'indeed', 'actually', 'basically', 'essentially', 'simply', 'merely',
    'rather', 'probably', 'maybe', 'perhaps', 'possibly', 'apparently',
    'evidently', 'obviously', 'clearly', 'certainly', 'surely', 'definitely',
    'absolutely', 'eventually', 'finally', 'ultimately', 'initially',
    'currently', 'previously', 'subsequently', 'consequently', 'accordingly',
    'additionally', 'first', 'second', 'third', 'next', 'last', 'ago', 'soon',
    'later', 'earlier', 'anymore', 'anywhere', 'everywhere', 'somewhere',
    'nowhere', 'whatever', 'whenever', 'wherever', 'how', 'why', 'yes', 'yeah',
    'no', 'ok', 'okay'
  ]);

  var MONTHS = new Set([
    'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
    'september', 'october', 'november', 'december', 'jan', 'feb', 'mar', 'apr',
    'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec'
  ]);

  var DAYS = new Set([
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday',
    'sunday', 'mon', 'tues', 'tue', 'wed', 'thurs', 'thur', 'thu', 'fri',
    'sat', 'sun'
  ]);

  var CONTAINS_DIGIT = /\d/;
  var INTERNAL_CAPS = /[a-z][A-Z]/;
  var HAS_ASCII_LETTER = /[A-Za-z]/;
  var STARTS_UPPER = /^\p{Lu}/u;

  function isCapitalized(word) {
    return word.length > 0 && STARTS_UPPER.test(word.charAt(0));
  }

  function WordClassifier() {}

  WordClassifier.prototype.isFiller = function (word) {
    return FILLER.has(word.toLowerCase());
  };

  WordClassifier.prototype.classify = function (word, ctx) {
    var lc = word.toLowerCase();
    ctx = ctx || {};

    if (FILLER.has(lc)) return 'filler';

    if (CONTAINS_DIGIT.test(word)) return 'important';

    if (MONTHS.has(lc) || DAYS.has(lc)) return 'important';

    if (INTERNAL_CAPS.test(word)) return 'important';

    if (word.length >= 2 && word === word.toUpperCase() && HAS_ASCII_LETTER.test(word)) {
      return 'important';
    }

    if (ctx.emphasized || ctx.heading) return 'important';

    if (isCapitalized(word) && ctx.sentenceStart && ctx.properNoun && word.length >= 2) return 'important';

    if (isCapitalized(word) && !ctx.sentenceStart && word.length >= 2) return 'important';

    if (ctx.frequency >= SRH.KEYWORD_MIN_FREQ && lc.length >= 4) return 'important';

    return 'normal';
  };

  return WordClassifier;
})();
