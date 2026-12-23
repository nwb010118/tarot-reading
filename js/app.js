(function () {
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function getStorage() {
    try {
      localStorage.setItem('__tarot_probe__', '1');
      localStorage.removeItem('__tarot_probe__');
      return localStorage;
    } catch (e) {
      return null;
    }
  }

  // CATEGORY_LABELS / CATEGORY_SUBCHOICES는 data/category-labels.js(이 스크립트보다 먼저 로드됨)의 전역 선언을 그대로 사용한다.

  const SUBCHOICE_ENABLED_MODES = new Set(['tarot', 'saju', 'zodiac', 'ddi']);

  const PERIOD_LABELS = {
    today: '오늘', week: '이번 주', month: '이번 달', month3: '3개월', month6: '6개월', year: '1년'
  };

  const ZODIAC_LABELS = {};
  getZodiacList().forEach(function (z) { ZODIAC_LABELS[z.key] = z.name_kr; });

  const COMPAT_SUBTYPE_LABELS = { zodiac: '별자리 궁합', ddi: '띠 궁합', saju: '사주 궁합' };

  const MODE_BUTTON_LABELS = { tarot: '카드 뽑기', zodiac: '운세 보기', ddi: '운세 보기', saju: '운세 보기', compatibility: '궁합 보기' };

  const storage = getStorage();
  const deck = TAROT_BASE_DECK;

  // 주제별 긴 글은 첫 화면에 필요 없어서 타로를 고른 뒤에 불러온다. 실패하면 카드의 기본 뜻만으로 풀이한다.
  let tarotFull = null;
  let tarotFullDone = false;
  function loadTarotFull() {
    if (tarotFull) return tarotFull;
    const sources = Array.prototype.map.call(document.querySelectorAll('script[data-src]'), function (el) { return el.getAttribute('data-src'); });
    tarotFull = Promise.all(sources.map(function (src) {
      return new Promise(function (resolve, reject) {
        const el = document.createElement('script');
        el.async = false;
        el.src = src;
        el.onload = resolve;
        el.onerror = reject;
        document.body.appendChild(el);
      });
    })).then(function () {
      const full = {};
      getFullDeck().forEach(function (c) { full[c.cardId] = c.categories; });
      deck.forEach(function (c) { c.categories = full[c.cardId]; });
    }).catch(function () { tarotFull = null; }).then(function () { tarotFullDone = true; });
    return tarotFull;
  }
  window.loadTarotFull = loadTarotFull;
  let activeRng = Math.random;
  let currentEntryId = null;
  let shareState = null;
  let sharedView = false;
  let readingDateOverride = null;
  let currentTarotSeed = null;
  let variantOverride = null;
  let currentQuestion = '';
  let questionIntent = null;
  let questionTopic = null; // 'breakup'이면 연애 문장 대신 이별·재회 글로 읽는다
  let lastAppliedIntent = '';
  let selectedSpread = 1;
  let selectedCategory = null;
  let selectedPeriod = 'today';
  let selectedMode = 'tarot';
  let selectedSubChoice = null;
  let selectedZodiac = 'aries';
  let selectedBirthYear = null;
  let flippedCount = 0;
  let historySaved = false;
  let selectedCalendarType = 'solar';
  let selectedIntercalation = false;
  let selectedGender = 'male';
  let selectedTimeUnknown = false;
  let selectedCompatSubtype = 'zodiac';
  let selectedCompatZodiac1 = 'aries';
  let selectedCompatZodiac2 = 'aries';
  let selectedCompatRelation = 'lover';
  const selectedCompatCalendar = { 1: 'solar', 2: 'solar' };

  const screenStart = document.getElementById('screen-start');
  const screenReading = document.getElementById('screen-reading');
  const modeButtons = document.querySelectorAll('#mode-select .mode-btn');
  const zodiacSelect = document.getElementById('zodiac-select');
  const zodiacButtons = document.querySelectorAll('#zodiac-select .zodiac-btn');
  const zodiacResultEl = document.getElementById('zodiac-result');
  const ddiSelect = document.getElementById('ddi-select');
  const birthYearInput = document.getElementById('birth-year-input');
  const ddiResultEl = document.getElementById('ddi-result');
  const ddiErrorEl = document.getElementById('ddi-error');
  const birthDateInput = document.getElementById('birth-date-input');
  const compatDdiDate1Input = document.getElementById('compat-ddi-date1-input');
  const compatDdiDate2Input = document.getElementById('compat-ddi-date2-input');
  let selectedDdiNote = '';
  const sajuSelect = document.getElementById('saju-select');
  const calendarTypeButtons = document.querySelectorAll('#calendar-type-select .calendar-type-btn');
  const intercalationSelect = document.getElementById('intercalation-select');
  const intercalationCheckbox = document.getElementById('intercalation-checkbox');
  const sajuDateSolarGroup = document.getElementById('saju-date-solar-group');
  const sajuDateLunarGroup = document.getElementById('saju-date-lunar-group');
  const sajuDateInput = document.getElementById('saju-date-input');
  const sajuLunarDateInput = document.getElementById('saju-lunar-date-input');
  const sajuTimeInput = document.getElementById('saju-time-input');
  const sajuTimeSelect = TimeSelect.attach(sajuTimeInput);
  const timeUnknownCheckbox = document.getElementById('time-unknown-checkbox');
  const genderButtons = document.querySelectorAll('#gender-select .gender-btn');
  const sajuErrorEl = document.getElementById('saju-error');
  const compatibilitySelect = document.getElementById('compatibility-select');
  const categorySection = document.getElementById('category-section');
  const periodSection = document.getElementById('period-section');
  const compatSubtypeButtons = document.querySelectorAll('#compat-subtype-select .compat-subtype-btn');
  const compatZodiacGroup = document.getElementById('compat-zodiac-group');
  const compatZodiac1Buttons = document.querySelectorAll('.compat-zodiac1-btn');
  const compatZodiac2Buttons = document.querySelectorAll('.compat-zodiac2-btn');
  const compatDdiGroup = document.getElementById('compat-ddi-group');
  const compatDdiYear1Input = document.getElementById('compat-ddi-year1-input');
  const compatDdiYear2Input = document.getElementById('compat-ddi-year2-input');
  const compatSajuGroup = document.getElementById('compat-saju-group');
  const compatCalendarTypeButtons = document.querySelectorAll('.compat-calendar-type-btn');
  const compatRelationButtons = document.querySelectorAll('.compat-relation-btn');
  const compatTimeInputs = [1, 2].map(function (n) { return document.getElementById('compat-saju-time' + n + '-input'); });
  const compatTimeSelects = compatTimeInputs.map(function (input) { return TimeSelect.attach(input); });
  const compatSajuDate1SolarGroup = document.getElementById('compat-saju-date1-solar-group');
  const compatSajuDate1LunarGroup = document.getElementById('compat-saju-date1-lunar-group');
  const compatSajuDate2SolarGroup = document.getElementById('compat-saju-date2-solar-group');
  const compatSajuDate2LunarGroup = document.getElementById('compat-saju-date2-lunar-group');
  const compatSajuDate1Input = document.getElementById('compat-saju-date1-input');
  const compatSajuLunarDate1Input = document.getElementById('compat-saju-lunar-date1-input');
  const compatSajuDate2Input = document.getElementById('compat-saju-date2-input');
  const compatSajuLunarDate2Input = document.getElementById('compat-saju-lunar-date2-input');
  const compatIntercalation1Checkbox = document.getElementById('compat-intercalation1-checkbox');
  const compatIntercalation2Checkbox = document.getElementById('compat-intercalation2-checkbox');
  const compatErrorEl = document.getElementById('compat-error');
  const categoryButtons = document.querySelectorAll('#category-select .category-btn');
  const periodButtons = document.querySelectorAll('#period-select .category-btn');
  const spreadSelect = document.getElementById('spread-select');
  const subchoiceSelect = document.getElementById('subchoice-select');
  const spreadButtons = document.querySelectorAll('.spread-btn');
  const drawButton = document.getElementById('draw-button');
  const cardsContainer = document.getElementById('cards-container');
  const summaryEl = document.getElementById('summary');
  const newReadingButton = document.getElementById('new-reading-button');
  const shareButton = document.getElementById('share-button');
  const saveImageButton = document.getElementById('save-image-button');
  const sharedBanner = document.getElementById('shared-banner');
  const questionSection = document.getElementById('question-section');
  const questionInput = document.getElementById('question-input');
  const questionChip = document.getElementById('question-chip');
  const questionSafety = document.getElementById('question-safety');
  const questionSuggest = document.getElementById('question-suggest');
  const historyOpenButton = document.getElementById('history-open-button');
  const historyModal = document.getElementById('history-modal');
  const historyList = document.getElementById('history-list');
  const historyCloseButton = document.getElementById('history-close-button');
  const clearHistoryButton = document.getElementById('clear-history-button');

  modeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      modeButtons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedMode = btn.dataset.mode;
      if (selectedMode === 'tarot') loadTarotFull();
      updatePeriodLock();
      zodiacSelect.classList.toggle('hidden', selectedMode !== 'zodiac');
      ddiSelect.classList.toggle('hidden', selectedMode !== 'ddi');
      sajuSelect.classList.toggle('hidden', selectedMode !== 'saju');
      compatibilitySelect.classList.toggle('hidden', selectedMode !== 'compatibility');
      spreadSelect.classList.toggle('hidden', selectedMode !== 'tarot');
      questionSection.classList.toggle('hidden', selectedMode !== 'tarot');
      subchoiceSelect.classList.toggle('hidden', !SUBCHOICE_ENABLED_MODES.has(selectedMode) || !CATEGORY_SUBCHOICES[selectedCategory]);
      categorySection.classList.toggle('hidden', selectedMode === 'compatibility');
      periodSection.classList.toggle('hidden', selectedMode === 'compatibility');
      drawButton.textContent = MODE_BUTTON_LABELS[selectedMode];
    });
  });

  function updateZodiacResult() {
    const zodiac = getZodiacByKey(selectedZodiac);
    zodiacResultEl.textContent = zodiac.name_kr + ' (' + zodiac.dateRange + ')';
  }

  zodiacButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      zodiacButtons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedZodiac = btn.dataset.zodiac;
      updateZodiacResult();
    });
  });

  updateZodiacResult();

  // 아직 오지 않은 날짜로는 운세를 볼 수 없게 한다 (출생연도는 올해까지)
  const CURRENT_YEAR = new Date().getFullYear();
  const BIRTH_YEAR_RANGE_TEXT = '1900년부터 ' + CURRENT_YEAR + '년 사이';
  function isFutureDate(year, month, day) {
    const now = new Date();
    const today = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    return year * 10000 + month * 100 + day > today;
  }
  const FUTURE_DATE_MESSAGE = '오늘 이후의 날짜예요. 생년월일을 다시 확인해주세요.';
  (function limitBirthInputs() {
    const todayText = todayKey();
    ['birth-year-input', 'compat-ddi-year1-input', 'compat-ddi-year2-input'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.max = String(CURRENT_YEAR);
    });
    ['birth-date-input', 'compat-ddi-date1-input', 'compat-ddi-date2-input', 'saju-date-input', 'compat-saju-date1-input', 'compat-saju-date2-input'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el && (!el.max || el.max > todayText)) el.max = todayText;
    });
  })();

  // 연도 입력과 (선택) 생일을 합쳐 설날 기준 띠 연도를 구한다. 생일 연도가 있으면 연도 칸에 맞춘다.
  function resolveDdiYear(yearInput, dateInput, personText) {
    let year = Number(yearInput.value);
    let month = null;
    let day = null;
    if (dateInput.value) {
      const parts = dateInput.value.split('-').map(Number);
      if (parts[0] !== year) {
        year = parts[0];
        yearInput.value = String(year);
      }
      month = parts[1];
      day = parts[2];
    }
    // 소수(1990.5)나 범위 밖 연도는 띠를 정할 수 없다
    if (!Number.isInteger(year) || year < 1900 || year > CURRENT_YEAR) return null;
    if (month && isFutureDate(year, month, day)) return null;
    const effective = getEffectiveDdiYear(year, month, day, lunarToSolar);
    const note = effective.adjusted
      ? personText + year + '년 ' + month + '월 ' + day + '일생은 설날(' + effective.seollal.month + '월 ' + effective.seollal.day + '일) 이전이라 ' + effective.year + '년 ' + getDdiByYear(effective.year).name_kr + '로 계산했어요.'
      : (month && effective.seollal ? personText + month + '월 ' + day + '일생은 설날(' + effective.seollal.month + '월 ' + effective.seollal.day + '일) 이후라 출생연도 그대로 계산했어요.' : '');
    return { year: effective.year, note: note };
  }

  function updateDdiResult() {
    const resolved = resolveDdiYear(birthYearInput, birthDateInput, '');
    ddiErrorEl.classList.add('hidden');
    if (!resolved) {
      selectedBirthYear = null;
      selectedDdiNote = '';
      ddiResultEl.classList.add('hidden');
      return;
    }
    selectedBirthYear = resolved.year;
    selectedDdiNote = resolved.note;
    const ddi = getDdiByYear(resolved.year);
    ddiResultEl.textContent = resolved.note || (resolved.year + '년생 → ' + ddi.name_kr);
    if (resolved.note && birthDateInput.value && resolved.note.indexOf('이후') !== -1) ddiResultEl.textContent = resolved.year + '년생 → ' + ddi.name_kr;
    ddiResultEl.classList.remove('hidden');
  }

  birthYearInput.addEventListener('input', updateDdiResult);
  birthDateInput.addEventListener('input', updateDdiResult);

  calendarTypeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      calendarTypeButtons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedCalendarType = btn.dataset.calendarType;
      intercalationSelect.classList.toggle('hidden', selectedCalendarType !== 'lunar');
      sajuDateSolarGroup.classList.toggle('hidden', selectedCalendarType === 'lunar');
      sajuDateLunarGroup.classList.toggle('hidden', selectedCalendarType !== 'lunar');
    });
  });

  intercalationCheckbox.addEventListener('change', function () {
    selectedIntercalation = intercalationCheckbox.checked;
  });

  timeUnknownCheckbox.addEventListener('change', function () {
    selectedTimeUnknown = timeUnknownCheckbox.checked;
    sajuTimeInput.disabled = selectedTimeUnknown;
    sajuTimeSelect.sync();
  });

  genderButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      genderButtons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedGender = btn.dataset.gender;
    });
  });

  compatSubtypeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      compatSubtypeButtons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedCompatSubtype = btn.dataset.compatSubtype;
      compatZodiacGroup.classList.toggle('hidden', selectedCompatSubtype !== 'zodiac');
      compatDdiGroup.classList.toggle('hidden', selectedCompatSubtype !== 'ddi');
      compatSajuGroup.classList.toggle('hidden', selectedCompatSubtype !== 'saju');
      compatErrorEl.classList.add('hidden');
    });
  });

  compatZodiac1Buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      compatZodiac1Buttons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedCompatZodiac1 = btn.dataset.zodiac;
    });
  });

  compatZodiac2Buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      compatZodiac2Buttons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedCompatZodiac2 = btn.dataset.zodiac;
    });
  });

  // 두 사람의 양력·음력을 따로 고른다
  function setCompatCalendar(person, type) {
    selectedCompatCalendar[person] = type;
    compatCalendarTypeButtons.forEach(function (b) { if (b.parentNode.dataset.person === String(person)) b.classList.toggle('selected', b.dataset.calendarType === type); });
    const groups = person === 1 ? [compatSajuDate1SolarGroup, compatSajuDate1LunarGroup] : [compatSajuDate2SolarGroup, compatSajuDate2LunarGroup];
    groups[0].classList.toggle('hidden', type === 'lunar');
    groups[1].classList.toggle('hidden', type !== 'lunar');
  }
  compatCalendarTypeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () { setCompatCalendar(Number(btn.parentNode.dataset.person), btn.dataset.calendarType); });
  });
  function setCompatRelation(value) {
    selectedCompatRelation = value;
    compatRelationButtons.forEach(function (b) { b.classList.toggle('selected', b.dataset.relation === value); });
  }
  compatRelationButtons.forEach(function (btn) {
    btn.addEventListener('click', function () { setCompatRelation(btn.dataset.relation); });
  });

  spreadButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      spreadButtons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedSpread = Number(btn.dataset.spread);
    });
  });

  function renderSubChoices() {
    const options = CATEGORY_SUBCHOICES[selectedCategory];
    if (!options) {
      subchoiceSelect.classList.add('hidden');
      subchoiceSelect.innerHTML = '';
      selectedSubChoice = null;
      return;
    }
    selectedSubChoice = options[0].key;
    subchoiceSelect.innerHTML = options.map(function (opt, idx) {
      return '<button type="button" class="category-btn subchoice-btn' + (idx === 0 ? ' selected' : '') + '" data-subchoice="' + opt.key + '">' + opt.label + '</button>';
    }).join('');
    subchoiceSelect.classList.toggle('hidden', !SUBCHOICE_ENABLED_MODES.has(selectedMode));
    subchoiceSelect.querySelectorAll('.subchoice-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        subchoiceSelect.querySelectorAll('.subchoice-btn').forEach(function (b) { b.classList.remove('selected'); });
        btn.classList.add('selected');
        selectedSubChoice = btn.dataset.subchoice;
      });
    });
  }

  // 질문을 읽어 주제·하위선택·실천 기간을 기존 버튼에 반영한다 (같은 해석이면 사용자가 고친 선택을 덮어쓰지 않는다)
  function hideQuestionSuggest() {
    questionSuggest.classList.add('hidden');
    questionSuggest.innerHTML = '';
  }

  function applyQuestionIntent() {
    const text = questionInput.value.trim();
    questionIntent = classifyQuestion(text);
    questionSafety.textContent = questionIntent.safetyMessage;
    questionSafety.classList.toggle('hidden', !questionIntent.safety);
    if (!text || questionIntent.safety) {
      questionChip.classList.add('hidden');
      hideQuestionSuggest();
      lastAppliedIntent = '';
      return;
    }
    const signature = [questionIntent.category, questionIntent.subchoice, questionIntent.period, questionIntent.candidates.join(',')].join('|');
    if (signature === lastAppliedIntent) return;
    lastAppliedIntent = signature;
    hideQuestionSuggest();
    const parts = [];
    if (questionIntent.category) {
      const catBtn = Array.prototype.find.call(categoryButtons, function (b) { return b.dataset.category === questionIntent.category; });
      if (catBtn) {
        catBtn.click();
        parts.push(CATEGORY_LABELS[questionIntent.category]);
      }
      if (questionIntent.subchoice) {
        const subBtn = Array.prototype.find.call(subchoiceSelect.querySelectorAll('.subchoice-btn'), function (b) { return b.dataset.subchoice === questionIntent.subchoice; });
        if (subBtn) {
          subBtn.click();
          parts.push(subBtn.textContent);
        }
      }
      if (questionIntent.period) {
        const perBtn = Array.prototype.find.call(periodButtons, function (b) { return b.dataset.period === questionIntent.period && !b.disabled; });
        if (perBtn) {
          perBtn.click();
          parts.push(PERIOD_LABELS[questionIntent.period]);
        }
      }
    }
    questionChip.textContent = parts.length
      ? '이렇게 읽을게요: ' + parts.join(' · ') + ' (아래에서 바꿀 수 있어요)'
      : (questionIntent.candidates.length ? '주제를 하나로 정하지 못했어요. 가까운 주제를 골라 주세요.' : '주제를 찾지 못했어요. 아래에서 직접 골라 주세요.');
    questionChip.classList.remove('hidden');
    if (!questionIntent.category && questionIntent.candidates.length) {
      questionSuggest.innerHTML = '<span class="suggest-label">혹시 이런 주제인가요?</span>' + questionIntent.candidates.map(function (key) {
        return '<button type="button" class="suggest-btn" data-category="' + key + '">' + escapeHtml(CATEGORY_LABELS[key]) + '</button>';
      }).join('');
      questionSuggest.classList.remove('hidden');
      questionSuggest.querySelectorAll('.suggest-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const catBtn = Array.prototype.find.call(categoryButtons, function (b) { return b.dataset.category === btn.dataset.category; });
          if (catBtn) catBtn.click();
          questionChip.textContent = '이렇게 읽을게요: ' + CATEGORY_LABELS[btn.dataset.category] + ' (아래에서 바꿀 수 있어요)';
          hideQuestionSuggest();
        });
      });
    }
  }

  questionInput.addEventListener('input', applyQuestionIntent);

  function renderQuestionQuote() {
    if (!currentQuestion) return '';
    const frame = QUESTION_FRAME_LINES[(questionIntent && questionIntent.form) || 'general'];
    return '<blockquote class="question-quote">“' + escapeHtml(currentQuestion) + '”<footer>' + escapeHtml(frame) + '</footer></blockquote>';
  }

  // 가만점방 주인의 도입·마무리 한 줄. 같은 조건이면 같은 문구가 나오도록 시드로 고른다.
  // 결과 맨 아래의 "더 알아보기": 이 풀이와 관련된 가이드와 자주 묻는 질문, 타로는 뽑힌 카드의 의미 페이지
  const RESULT_GUIDE_LINKS = {
    tarot1: [['one-card-reading', '원 카드 리딩 활용법'], ['upright-and-reversed', '정방향과 역방향 읽는 법']],
    tarotMany: [['celtic-cross-and-five-card-spreads', '켈틱 크로스와 5장 스프레드 읽는 법'], ['upright-and-reversed', '정방향과 역방향 읽는 법']],
    tarot3: [['three-card-spread', '3장 스프레드 읽는 법'], ['upright-and-reversed', '정방향과 역방향 읽는 법']],
    zodiac: [['what-is-zodiac', '12별자리 기본 가이드'], ['zodiac-vs-ddi', '별자리와 띠, 무엇이 어떻게 다른가']],
    ddi: [['zodiac-animals', '12띠 기본 가이드'], ['zodiac-vs-ddi', '별자리와 띠, 무엇이 어떻게 다른가']],
    saju: [['what-is-saju', '사주란 무엇인가'], ['saju-sipseong-guide', '십성 열 가지를 규칙으로 이해하기'], ['saju-daeun-seun-wolun', '대운·세운·월운은 무엇을 보여주는 표일까']],
    compat: [['compatibility-guide', '궁합은 어떻게 보는가'], ['compatibility-type-guide', '가만점방 궁합은 어떻게 풀이되는가']]
  };

  function renderResultLinks(kind, cards) {
    const items = [];
    (cards || []).forEach(function (item) {
      const slug = (typeof TAROT_SLUGS !== 'undefined') ? TAROT_SLUGS[item.card.cardId] : null;
      if (slug) items.push('<li><a href="tarot/' + slug + '.html">' + escapeHtml(item.card.name) + ' 카드 의미</a></li>');
    });
    (RESULT_GUIDE_LINKS[kind] || []).forEach(function (g) {
      items.push('<li><a href="guides/' + g[0] + '.html">' + escapeHtml(g[1]) + '</a></li>');
    });
    items.push('<li><a href="faq.html">자주 묻는 질문</a></li>');
    return '<nav class="result-links" aria-label="더 알아보기"><p class="result-links-title">더 알아보기</p><ul>' + items.join('') + '</ul></nav>';
  }

  function renderOwnerIntro(kind, key) {
    return '<p class="owner-intro">' + escapeHtml(getVoiceLine(kind, createRng(['voice-intro', kind, key]))) + '</p>';
  }

  function renderOwnerOutro(key) {
    const kind = getOutroKind(selectedCategory, selectedSubChoice);
    return '<aside class="owner-outro"><h4>주인의 한마디</h4><p>' +
      escapeHtml(getVoiceLine(kind, createRng(['voice-outro', kind, key]))) + '</p></aside>';
  }

  function readingDay() {
    return readingDateOverride || todayKey();
  }

  // 같은 별자리·띠여도 기기마다 다른 문장이 고르도록 하는 짧은 값. 공유 링크는 보낸 사람의 값을 그대로 쓴다(없으면 예전 링크).
  function readingVariant() {
    if (variantOverride !== null) return variantOverride;
    return (hashString(getDeviceId(storage)) % 1679616).toString(36);
  }

  function variantParts() {
    const v = readingVariant();
    return v ? [v] : [];
  }

  function linkSubChoice() {
    return (selectedCategory && CATEGORY_SUBCHOICES[selectedCategory]) ? selectedSubChoice : null;
  }

  // 이미지 카드 본문: 첫 한마디가 짧으면 이어지는 문단을 붙여 카드가 비어 보이지 않게 한다
  function firstLeadText() {
    const texts = Array.prototype.map.call(summaryEl.querySelectorAll('.reading-lead, .reading-body'), function (el) { return el.textContent.trim(); })
      .filter(Boolean);
    let lead = texts[0] || '';
    if (lead.length < 70 && texts[1]) lead += ' ' + texts[1];
    return lead;
  }

  // 공유에 쓸 현재 결과를 기억한다 (params가 null이면 결과 링크 대신 사이트 주소를 붙인다).
  // 공유 시트는 클릭 직후에만 열리므로 이미지 카드는 결과가 나올 때 미리 만들어 둔다.
  function setShareState(title, images, params) {
    const lead = firstLeadText();
    shareState = { title: title, lead: lead, images: images, params: params, file: prepareShareFile(cardSpec(title, lead, images)) };
    saveImageButton.classList.remove('hidden');
  }

  function resolveSubchoiceValue(category, value, selectedSubChoice) {
    return (CATEGORY_SUBCHOICES[category] && typeof value === 'object')
      ? value[selectedSubChoice]
      : value;
  }

  function pickRandom(arr) {
    return arr[Math.floor(activeRng() * arr.length)];
  }

  function resolveMeaningText(value) {
    return (typeof value === 'string') ? value : (pickRandom(value.a) + ' ' + pickRandom(value.b));
  }

  function pickKeywords(keywordsPool, count) {
    count = count || 3;
    if (!keywordsPool || keywordsPool.length <= count) return keywordsPool;
    const shuffled = keywordsPool.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(activeRng() * (i + 1));
      const t = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = t;
    }
    return shuffled.slice(0, count);
  }

  function pickAdvice(advicePool) {
    return Array.isArray(advicePool) ? pickRandom(advicePool) : advicePool;
  }

  function resolveCategoryMeaning(entity, category, period, selectedSubChoice, withoutTheme) {
    const sensitive = getSensitiveReading(category, selectedSubChoice, withoutTheme ? [] : entity.keywords);
    if (sensitive) return sensitive;
    if (category && entity.categories[category]) {
      const readingText = resolveSubchoiceValue(category, entity.categories[category], selectedSubChoice);
      return resolveMeaningText(readingText);
    }
    return resolveMeaningText(entity.trait);
  }

  const ONECARD_RANGE = { min: 150, max: 200 };

  function combineSentences(listA, listB) {
    const out = [];
    listA.forEach(function (a) { listB.forEach(function (b) { out.push(a + ' ' + b); }); });
    return out;
  }

  // 후보 중 글자 수 범위에 드는 것을 시드로 고른다. 범위에 드는 후보가 없으면 가장 가까운 것을 쓴다.
  // 후보가 문자열이 아니면 getText로 본문을 꺼낸다.
  function pickWithinRange(candidates, range, getText) {
    const r = range || ONECARD_RANGE;
    const textOf = getText || function (t) { return t; };
    const fit = candidates.filter(function (t) { const n = textOf(t).length; return n >= r.min && n <= r.max; });
    if (fit.length) return pickRandom(fit);
    const center = (r.min + r.max) / 2;
    return candidates.slice().sort(function (x, y) { return Math.abs(textOf(x).length - center) - Math.abs(textOf(y).length - center); })[0];
  }

  const THREECARD_POSITION_RANGE = { min: 200, max: 250 };
  const THREECARD_SUMMARY_RANGE = { min: 190, max: 260 };

  // 3카드 위치별 본문: 위치 문장 + 카드 상징 + 주제 문장(주제를 고른 경우)
  function threeCardPositionText(item, posKey, category, sensitiveText) {
    const extra = TAROT_ONECARD[item.card.cardId][item.orientation];
    const base = item.orientation === 'upright' ? item.card.upright : item.card.reversed;
    const frames = THREECARD_FRAMES[posKey];
    const candidates = [];
    // 건강·투자처럼 민감한 주제는 안전 문구를 화면 위에 한 번만 보여 주고(renderThreeCardDetails),
    // 자리별 본문은 주제 문장 대신 카드의 기본 의미로 쓴다. 세 자리에 같은 안전 문구가 반복되지 않게 하려는 것이다.
    const categoryReading = !sensitiveText && !isBreakupReading(category) && category && item.card.categories && item.card.categories[category];
    if (categoryReading) {
      const value = resolveSubchoiceValue(category, categoryReading[item.orientation], selectedSubChoice);
      const texts = (typeof value === 'string') ? [value] : combineSentences(value.a, value.b).concat(value.a, value.b);
      frames.forEach(function (f) {
        base.a.forEach(function (a) {
          texts.forEach(function (t) { candidates.push(f + ' ' + a + ' ' + extra.deepen + ' ' + t); });
        });
      });
    } else {
      frames.forEach(function (f) {
        combineSentences(base.a, base.b).concat(base.a).forEach(function (t) {
          candidates.push(f + ' ' + t + ' ' + extra.deepen);
          // 조언 문장 묶음에 기본 의미와 같은 문장이 있어 같은 문장이 두 번 붙지 않게 거른다
          item.card.advice[item.orientation].forEach(function (adv) { if (t.indexOf(adv) === -1) candidates.push(f + ' ' + t + ' ' + extra.deepen + ' ' + adv); });
        });
      });
    }
    return pickWithinRange(candidates, THREECARD_POSITION_RANGE);
  }

  // 이별·재회 질문이면 커플·솔로 문장을 쓰지 않는다
  function isBreakupReading(category) {
    return questionTopic === 'breakup' && category === 'love';
  }

  function breakupNoteHtml() {
    return '<div class="reading-detail sensitive-note"><h4>먼저 알아 두세요</h4><p class="breakup-note">' + escapeHtml(TAROT_BREAKUP.note) + '</p></div>';
  }

  function cardHeadHtml(item, label, shared, keywordCount) {
    return '<h4' + (shared ? ' data-share="card"' : '') + '>' + (label ? label + ' · ' : '') + item.card.name + ' (' + (item.orientation === 'upright' ? '정방향' : '역방향') + ')</h4>' +
      '<p class="card-keywords">키워드: ' + pickKeywords(item.card.keywords[item.orientation], keywordCount).join(' · ') + '</p>';
  }

  function cardLinkHtml(item) {
    const slug = (typeof TAROT_SLUGS !== 'undefined') ? TAROT_SLUGS[item.card.cardId] : null;
    return slug ? '<a class="card-detail-link" href="tarot/' + slug + '.html">이 카드 자세히 보기 →</a>' : '';
  }

  // 5장·켈틱 크로스: 자리마다 읽고 전체 구성(메이저·수트·방향)으로 묶는다
  function renderSpreadDetails(draw, category) {
    const spread = TAROT_SPREADS[draw.length];
    const breakup = isBreakupReading(category);
    const sensitive = getSensitiveReading(category, selectedSubChoice, []);
    const texts = (draw.map(function (item, i) {
      const pos = spread.positions[i];
      const base = item.orientation === 'upright' ? item.card.upright : item.card.reversed;
      const parts = [pickRandom(pos.frame), pickRandom(base.a), TAROT_ONECARD[item.card.cardId][item.orientation].deepen];
      const reading = !sensitive && !breakup && category && spread.topic.indexOf(i) !== -1 && item.card.categories && item.card.categories[category];
      if (reading) {
        const value = resolveSubchoiceValue(category, reading[item.orientation], selectedSubChoice);
        parts.push(typeof value === 'string' ? value : pickRandom(value.a));
      }
      return parts.concat(item.orientation === 'upright' ? pos.up : pos.down).join(' ');
    }));
    const blocks = draw.map(function (item, i) {
      return '<div class="reading-detail">' + cardHeadHtml(item, (i + 1) + '. ' + spread.positions[i].label, spread.key.indexOf(i) !== -1, 3) +
        '<p class="reading-body">' + escapeHtml(texts[i]) + '</p>' + cardLinkHtml(item) + '</div>';
    });
    const suits = { major: 0, wands: 0, cups: 0, swords: 0, pentacles: 0 };
    let up = 0;
    draw.forEach(function (item) { suits[item.card.cardId.split('_')[0]] += 1; if (item.orientation === 'upright') up += 1; });
    const reversed = draw.length - up;
    const minor = ['wands', 'cups', 'swords', 'pentacles'].sort(function (a, b) { return suits[b] - suits[a]; });
    const M = TAROT_SPREAD_MIX;
    const word = function (i) { return pickKeywords(draw[i].card.keywords[draw[i].orientation], 1)[0]; };
    const first = spread.positions[spread.key[0]].label, last = spread.positions[spread.key[2]].label;
    const lead = first + ' 카드의 ‘' + word(spread.key[0]) + '’에서 ' + last + ' 카드의 ‘' + word(spread.key[2]) + '’까지 이어지는 이야기입니다.';
    const mix = [
      M.direction[up > reversed ? 'up' : up < reversed ? 'down' : 'even'].replace('{u}', up).replace('{r}', reversed),
      M.major[suits.major === 0 ? 'none' : suits.major * 3 >= draw.length ? 'many' : 'some'].replace('{n}', suits.major),
      M.suit[suits[minor[0]] > suits[minor[1]] ? minor[0] : 'even']
    ].join(' ');
    const pairs = sensitive ? '' : TAROT_PAIRS[draw.length].map(function (p) {
      return '<div><dt>' + p.label + '</dt><dd>' + escapeHtml(p[p.at.map(function (i) { return draw[i].orientation === 'upright' ? 'u' : 'r'; }).join('')]) + '</dd></div>';
    }).join('');
    const actor = draw[spread.action];
    const tail = sensitive ? pickRandom(getSensitiveReflections(category, selectedSubChoice)) : breakup ? pickRandom(TAROT_BREAKUP[actor.orientation]) : '';
    const notice = breakup ? breakupNoteHtml() : sensitive
      ? '<div class="reading-detail sensitive-note"><h4>먼저 알아 두세요</h4><p class="reading-body">' + escapeHtml(sensitive) + '</p></div>' : '';
    return (notice ? [notice] : []).concat(blocks, '<div class="reading-detail"><h4>' + spread.title + '</h4>' +
      '<p class="reading-lead">' + escapeHtml(lead) + '</p><p class="reading-body" data-share="main">' + escapeHtml(mix) + '</p>' + (pairs ? '<dl class="tarot-pairs">' + pairs + '</dl>' : '') +
      (tail ? '<p class="' + (breakup ? 'breakup-note' : 'reading-body') + '">' + escapeHtml(tail) + '</p>' : '') +
      (sensitive ? '' : '<p class="reading-lead-label">오늘 해볼 한 걸음</p><p class="card-action" data-share="tip">' + escapeHtml(TAROT_ONECARD[actor.card.cardId][actor.orientation].action) + '</p>') + '</div>');
  }

  // 3카드 결과: 위치별 카드 세 장과 하나의 이야기로 잇는 종합
  function renderThreeCardDetails(draw, category) {
    const positionTexts = (draw.map(function (item, index) {
      const sensitive = getSensitiveReading(category, selectedSubChoice, item.card.keywords && item.card.keywords[item.orientation]);
      return threeCardPositionText(item, THREECARD_POSITIONS[index].key, category, sensitive);
    }));
    const blocks = draw.map(function (item, index) {
      const pos = THREECARD_POSITIONS[index];
      const text = positionTexts[index];
      const orientationLabel = item.orientation === 'upright' ? '정방향' : '역방향';
      const slug = (typeof TAROT_SLUGS !== 'undefined') ? TAROT_SLUGS[item.card.cardId] : null;
      return '<div class="reading-detail">' +
        '<h4 data-share="card">' + pos.label + ' · ' + item.card.name + ' (' + orientationLabel + ')</h4>' +
        '<p class="card-keywords">키워드: ' + pickKeywords(item.card.keywords[item.orientation], 3).join(' · ') + '</p>' +
        '<p class="reading-body">' + escapeHtml(text) + '</p>' +
        (slug ? '<a class="card-detail-link" href="tarot/' + slug + '.html">이 카드 자세히 보기 →</a>' : '') +
        '</div>';
    });

    const key = draw.map(function (item) { return item.orientation === 'upright' ? 'u' : 'r'; }).join('');
    const words = draw.map(function (item) { return pickKeywords(item.card.keywords[item.orientation], 1)[0]; });
    const stories = THREECARD_STORY.map(function (t) {
      return t.replace('{a}', words[0]).replace('{b}', words[1]).replace('{c}', words[2]);
    });
    const patterns = THREECARD_PATTERN[key];
    const sensitiveAny = draw.some(function (item) {
      return getSensitiveReading(category, selectedSubChoice, item.card.keywords && item.card.keywords[item.orientation]);
    });
    let story;
    let action = '';
    if (sensitiveAny) {
      const reflections = getSensitiveReflections(category, selectedSubChoice);
      const sensitiveCombos = [];
      stories.forEach(function (s) {
        patterns.forEach(function (p) {
          reflections.forEach(function (r) { sensitiveCombos.push({ lead: s, body: p + ' ' + r, text: s + ' ' + p + ' ' + r }); });
        });
      });
      story = pickWithinRange(sensitiveCombos, THREECARD_SUMMARY_RANGE, function (c) { return c.text; });
    } else {
      const actions = draw.map(function (item) { return TAROT_ONECARD[item.card.cardId][item.orientation].action; });
      const combos = [];
      stories.forEach(function (s) {
        patterns.forEach(function (p) {
          actions.forEach(function (a) { combos.push({ lead: s, body: p, action: a, text: s + ' ' + p + ' ' + a }); });
        });
      });
      story = pickWithinRange(combos, THREECARD_SUMMARY_RANGE, function (c) { return c.text; });
      action = story.action;
    }
    const summaryHtml = '<div class="reading-detail">' +
      '<h4>세 장을 하나로 이으면</h4>' +
      '<p class="reading-lead">' + escapeHtml(story.lead) + '</p>' +
      '<p class="reading-body" data-share="main">' + escapeHtml(story.body) + '</p>' +
      (action ? '<p class="reading-lead-label">오늘 해볼 한 걸음</p><p class="card-action" data-share="tip">' + escapeHtml(action) + '</p>' : '') +
      '</div>';
    const noticeHtml = sensitiveAny
      ? '<div class="reading-detail sensitive-note"><h4>먼저 알아 두세요</h4><p class="reading-body">' +
        escapeHtml(getSensitiveReading(category, selectedSubChoice, [])) + '</p></div>'
      : '';
    if (isBreakupReading(category)) {
      return [breakupNoteHtml()].concat(blocks, summaryHtml, '<div class="reading-detail"><h4>이별 뒤의 나에게</h4><p class="breakup-note">' +
        escapeHtml(pickRandom(TAROT_BREAKUP[draw[1].orientation])) + '</p></div>');
    }
    return (noticeHtml ? [noticeHtml] : []).concat(blocks, summaryHtml);
  }

  // 원카드 결과: 키워드, 카드 의미 해석(기본 상징 + 그림 해석), 질문에 대한 조언(주제별 문장 + 구체적 행동)
  function renderOneCardDetail(item, category, sensitiveText) {
    const extra = TAROT_ONECARD[item.card.cardId][item.orientation];
    const base = item.orientation === 'upright' ? item.card.upright : item.card.reversed;
    // 기본 문장 두 개를 모두 쓰면 길이가 넘치는 카드는 첫 문장만 쓰는 후보도 함께 둔다
    const interpretation = pickWithinRange(combineSentences(base.a, base.b).concat(base.a).map(function (t) { return t + ' ' + extra.deepen; }));
    const keywords = pickKeywords(item.card.keywords[item.orientation], 4);

    // 조언은 주제(또는 카드 조언) 문장과 카드별 행동 문장을 두 단락으로 나눠 보여 준다. 길이는 합쳐서 맞춘다.
    let advice;
    let action = '';
    const categoryReading = category && item.card.categories && item.card.categories[category];
    if (sensitiveText) {
      advice = pickWithinRange(getSensitiveReflections(category, selectedSubChoice).map(function (r) { return sensitiveText + ' ' + r; }));
    } else if (isBreakupReading(category)) {
      advice = pickRandom(TAROT_BREAKUP[item.orientation]) + ' ' + extra.action;
      action = extra.action;
    } else if (categoryReading) {
      const value = resolveSubchoiceValue(category, categoryReading[item.orientation], selectedSubChoice);
      const texts = (typeof value === 'string') ? [value] : combineSentences(value.a, value.b).concat(value.a, value.b);
      advice = pickWithinRange(texts.map(function (t) { return t + ' ' + extra.action; }));
      action = extra.action;
    } else {
      // 조언 묶음에 본문(기본 의미)과 같은 문장이 있어, 본문에 이미 나온 문장은 조언 후보에서 뺀다
      const advicePool = item.card.advice[item.orientation].filter(function (t) { return interpretation.indexOf(t) === -1; });
      advice = pickWithinRange((advicePool.length ? advicePool : item.card.advice[item.orientation]).map(function (t) { return t + ' ' + extra.action; }));
      action = extra.action;
    }
    if (action) advice = advice.slice(0, advice.length - action.length - 1);

    const orientationLabel = item.orientation === 'upright' ? '정방향' : '역방향';
    const slug = (typeof TAROT_SLUGS !== 'undefined') ? TAROT_SLUGS[item.card.cardId] : null;
    const family = item.card.cardId.split('_');
    const familyText = [TAROT_RANK_NOTE[family[0] === 'major' ? '' : family[1]], TAROT_FAMILY[family[0]][item.orientation]].filter(Boolean).join(' ');
    return (isBreakupReading(category) ? breakupNoteHtml() : '') + '<div class="reading-detail">' +
      '<h4 data-share="card">' + item.card.name + ' (' + orientationLabel + ')</h4>' +
      '<p class="card-keywords" data-share="keywords">키워드: ' + keywords.join(' · ') + '</p>' +
      renderReadingMeaning(interpretation) +
      '<p class="reading-lead-label">카드의 무리와 숫자로 한 번 더</p><p class="card-family">' + escapeHtml(familyText) + '</p>' +
      '<p class="reading-lead-label">' + (category ? '질문에 대한 조언' : '오늘의 조언') + '</p>' +
      '<p class="card-advice"' + (category && !isBreakupReading(category) ? ' data-share="main"' : '') + '>' + escapeHtml(advice) + '</p>' +
      (action ? '<p class="reading-lead-label">오늘 해볼 한 걸음</p><p class="card-action" data-share="tip">' + escapeHtml(action) + '</p>' : '') +
      (slug ? '<a class="card-detail-link" href="tarot/' + slug + '.html">이 카드 자세히 보기 →</a>' : '') +
      '</div>';
  }

  function renderKeywordsAdviceHtml(keywordsList, adviceText) {
    const resolvedKeywords = pickKeywords(keywordsList);
    const resolvedAdvice = pickAdvice(adviceText);
    return (resolvedKeywords && resolvedAdvice)
      ? '<div class="card-extra"><p class="card-keywords">키워드: ' + resolvedKeywords.join(' · ') + '</p><p class="card-advice">조언: ' + resolvedAdvice + '</p></div>'
      : '';
  }

  function updatePeriodLock() {
    // 타로는 기간이 실천 안내에만 쓰여 주제를 고른 뒤에 열고, 나머지는 기간마다 풀이가 달라 언제나 고를 수 있다
    const locked = !selectedCategory && selectedMode === 'tarot';
    periodButtons.forEach(function (b) { b.disabled = locked; });
    if (locked) {
      periodButtons.forEach(function (b) { b.classList.remove('selected'); });
      periodButtons[0].classList.add('selected');
      selectedPeriod = 'today';
    }
  }

  categoryButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      categoryButtons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedCategory = btn.dataset.category || null;
      renderSubChoices();
      updatePeriodLock();
    });
  });

  periodButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      periodButtons.forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedPeriod = btn.dataset.period;
    });
  });

  renderSubChoices();
  updatePeriodLock();

  drawButton.addEventListener('click', function () {
    if (selectedMode === 'zodiac') {
      cardsContainer.innerHTML = '';
      screenStart.classList.add('hidden');
      screenReading.classList.remove('hidden');
      showZodiacSummary();
      saveZodiacReading();
      setupPromiseBox();
      return;
    }

    if (selectedMode === 'ddi') {
      if (!selectedBirthYear) {
        ddiErrorEl.textContent = birthYearInput.value
          ? '태어난 연도를 ' + BIRTH_YEAR_RANGE_TEXT + '의 네 자리 숫자로 입력해주세요.'
          : '태어난 연도를 입력해주세요.';
        ddiErrorEl.classList.remove('hidden');
        birthYearInput.focus();
        return;
      }
      cardsContainer.innerHTML = '';
      screenStart.classList.add('hidden');
      screenReading.classList.remove('hidden');
      showDdiSummary();
      saveDdiReading();
      setupPromiseBox();
      return;
    }

    if (selectedMode === 'saju') {
      const input = resolveSajuInput();
      if (!input) return;
      const saju = calculateSaju(input);
      cardsContainer.innerHTML = '';
      screenStart.classList.add('hidden');
      screenReading.classList.remove('hidden');
      showSajuSummary(input, saju);
      saveSajuReading(input, saju);
      setupPromiseBox();
      return;
    }

    if (selectedMode === 'compatibility') {
      let label1, label2, tier;
      let saju1, saju2;
      let factors;
      let people;
      let notes = [];
      if (selectedCompatSubtype === 'zodiac') {
        people = [getZodiacByKey(selectedCompatZodiac1), getZodiacByKey(selectedCompatZodiac2)];
        label1 = people[0].name_kr;
        label2 = people[1].name_kr;
        tier = getZodiacCompatibility(selectedCompatZodiac1, selectedCompatZodiac2);
        factors = zodiacFactors(selectedCompatZodiac1, selectedCompatZodiac2);
      } else if (selectedCompatSubtype === 'ddi') {
        const input = resolveCompatDdiInput();
        if (!input) return;
        people = [getDdiByYear(input.year1), getDdiByYear(input.year2)];
        label1 = input.year1 + '년생 ' + people[0].name_kr;
        label2 = input.year2 + '년생 ' + people[1].name_kr;
        tier = getDdiCompatibility(input.year1, input.year2);
        factors = ddiFactors(people[0].key, people[1].key);
        notes = input.notes;
      } else {
        const input = resolveCompatSajuInput();
        if (!input) return;
        const sajuResult = getSajuCompatibility(input.date1, input.date2);
        label1 = sajuResult.ilganName1 + ' 일간';
        label2 = sajuResult.ilganName2 + ' 일간';
        tier = sajuResult.tier;
        saju1 = sajuResult.saju1;
        saju2 = sajuResult.saju2;
        people = [getIlganByIndex(saju1.day.stemIdx), getIlganByIndex(saju2.day.stemIdx)];
        factors = sajuFactors(saju1, saju2);
      }
      const tierInfo = getCompatTierInfo(tier, label1, label2, createRng(['compat-text', selectedCompatSubtype, label1, label2]));
      cardsContainer.innerHTML = '';
      screenStart.classList.add('hidden');
      screenReading.classList.remove('hidden');
      showCompatibilitySummary(label1, label2, tierInfo, saju1, saju2, { tier: tier, factors: factors, people: people, notes: notes, labels: [label1, label2] });
      saveCompatibilityReading(selectedCompatSubtype, label1, label2, tierInfo);
      return;
    }

    if (selectedCategory && !tarotFullDone) {
      drawButton.disabled = true;
      drawButton.textContent = '카드를 섞고 있어요…';
      loadTarotFull().then(function () {
        drawButton.disabled = false;
        drawButton.textContent = MODE_BUTTON_LABELS[selectedMode];
        if (selectedMode === 'tarot') drawButton.click();
      });
      return;
    }

    currentQuestion = questionInput.value.trim();
    questionIntent = currentQuestion ? classifyQuestion(currentQuestion) : null;
    if (questionIntent && questionIntent.safety) {
      questionSafety.textContent = questionIntent.safetyMessage;
      questionSafety.classList.remove('hidden');
      questionSafety.scrollIntoView({ block: 'center' });
      return;
    }
    questionTopic = questionIntent ? questionIntent.topic : null;
    activeRng = Math.random;
    currentTarotSeed = Math.random().toString(36).slice(2, 10);
    const currentDraw = drawCards(deck, selectedSpread);
    flippedCount = 0;
    historySaved = false;

    renderCards(currentDraw);

    screenStart.classList.add('hidden');
    screenReading.classList.remove('hidden');
    summaryEl.classList.add('hidden');
    summaryEl.innerHTML = '';
    newReadingButton.classList.add('hidden');
    shareButton.classList.add('hidden');
    saveImageButton.classList.add('hidden');
  });

  function renderReadingMeaning(meaning) {
    const boundary = meaning.search(/[.!?](?:\s|$)/);
    const lead = boundary < 0 ? meaning : meaning.slice(0, boundary + 1);
    const rest = boundary < 0 ? '' : meaning.slice(boundary + 1).trim();
    return '<p class="reading-lead-label">이번 리딩의 한마디</p>' +
      '<p class="reading-lead">' + escapeHtml(lead) + '</p>' +
      (rest ? '<p class="reading-body">' + escapeHtml(rest) + '</p>' : '');
  }

  function renderEvidence(lines) {
    return '<details class="evidence"><summary>이 풀이는 어떻게 나왔나요?</summary><ul>' +
      lines.map(function (line) { return '<li>' + escapeHtml(line) + '</li>'; }).join('') +
      '</ul></details>';
  }

  function renderPracticePlan() {
    const plan = getPracticePlan(selectedPeriod, selectedCategory);
    return '<aside class="practice-plan"><h4>' + escapeHtml(plan.label) + ' 실천 안내</h4><p>' +
      escapeHtml(plan.focus) + '</p><p>' + escapeHtml(plan.schedule) +
      '</p><p class="editorial-meta">선택한 기간은 실천과 회고를 위한 기간입니다. 사건이 일어날 시점을 예측하지 않습니다. 리딩 문장은 준비된 해석 중에서 고르며, 같은 조건이면 같은 문장이 나오도록 정해져 있습니다.</p></aside>';
  }

  // 날짜 풀이의 목록(날짜별·달별 안내)
  function flowListHtml(title, list) {
    if (!list || !list.length) return '';
    return '<h4>' + escapeHtml(title) + '</h4><ol class="flow-list">' + list.map(function (x) {
      return '<li' + (x.tone ? ' class="is-' + x.tone + '"' : '') + '><p class="flow-when">' + escapeHtml(x.label) + '<span>' + escapeHtml(x.tag) + '</span></p><p>' + escapeHtml(x.text) + '</p></li>';
    }).join('') + '</ol>';
  }
  function flowNotesHtml(notes) {
    const rows = (notes || []).filter(function (n) { return n.text; });
    if (!rows.length) return '';
    return '<dl class="flow-notes">' + rows.map(function (n) { return '<div><dt>' + escapeHtml(n.label) + '</dt><dd>' + escapeHtml(n.text) + '</dd></div>'; }).join('') + '</dl>';
  }
  function flowSeed() { return ['flow', readingVariant() || '']; }

  // 띠운세·별자리 결과 본문. flow는 날짜로 정해진 풀이(js/flow-reading.js), sections는 { label, texts, main } 목록이다.
  function renderFlowReading(cls, flow, sections, keywordLine, tipLabel) {
    return '<div class="reading-detail ' + cls + '">' +
      '<p class="flow-chips">' + flow.chips.map(function (c) { return '<span>' + escapeHtml(c) + '</span>'; }).join('') + '</p>' +
      '<h4>' + escapeHtml(flow.title) + '</h4>' + renderReadingMeaning(flow.lead) +
      (flow.after ? '<p class="reading-body">' + escapeHtml(flow.after) + '</p>' : '') +
      (flow.period === 'today' ? '' : flowListHtml(flow.listTitle, flow.list)) +
      sections.map(function (s) {
        return '<h4>' + escapeHtml(s.label) + '</h4>' + s.texts.map(function (t, i) {
          return '<p class="reading-body"' + (s.main && i === 0 ? ' data-share="main"' : '') + '>' + escapeHtml(t) + '</p>';
        }).join('');
      }).join('') +
      (flow.hours ? '<h4>하루 시간표</h4>' + flowNotesHtml(flow.hours) : '') +
      flowNotesHtml(flow.notes) +
      '<h4>' + tipLabel + '</h4><p class="card-advice" data-share="tip">' + escapeHtml(flow.tip) + '</p>' +
      '<p class="card-keywords" data-share="keywords">' + escapeHtml(keywordLine) + '</p></div>';
  }

  // 고른 주제를 맨 앞에 둔다. areaKey가 있으면 그 영역의 날짜 풀이 앞에 주제 글을 붙이고, 안전 문구가 필요한 주제는 안전 문구만 보여 준다.
  function flowSections(entity, areas, areaKeyOf) {
    const list = areas.map(function (a) { return { key: a.key, label: a.label, texts: [a.text] }; });
    if (!selectedCategory) return list;
    const areaKey = areaKeyOf[selectedCategory];
    const sensitive = getSensitiveReading(selectedCategory, selectedSubChoice, []);
    const main = sensitive || resolveCategoryMeaning(entity, selectedCategory, selectedPeriod, selectedSubChoice, true);
    const same = list.filter(function (s) { return s.key === areaKey; })[0];
    return [{ label: CATEGORY_LABELS[selectedCategory], main: true, texts: same && !sensitive ? [main].concat(same.texts) : [main] }]
      .concat(list.filter(function (s) { return s !== same; }));
  }

  const ZODIAC_AREA_OF = { love: 'love', relationships: 'people', career: 'work', workplace: 'work', business: 'work', study: 'work', health: 'rest' };
  const DDI_AREA_OF = { love: 'love', money: 'money', career: 'work', workplace: 'work', business: 'work', study: 'work', relationships: 'people', health: 'health' };

  function rotatedFrom(pool, name) { return DayFlow.rotate(pool, DayFlow.dayTurn(readingDay()), flowSeed().concat(name)); }

  // 별자리: 달이 지나는 자리로 고른 풀이 + 내 별자리의 마음
  function renderZodiacDay(zodiac, flow) {
    const daily = ZODIAC_DAILY[zodiac.key];
    const isToday = flow.period === 'today';
    const sections = flowSections(zodiac, flow.areas, ZODIAC_AREA_OF);
    if (isToday) {
      sections.push({ label: '선택의 순간', texts: [rotatedFrom(daily.choice, 'choice')] });
    } else {
      if (selectedCategory !== 'love') sections.push({ label: '사랑', texts: [daySectionText(zodiac, 'love')] });
      if (selectedCategory !== 'relationships') sections.push({ label: '관계', texts: [daySectionText(zodiac, 'relationships')] });
      sections.push({ label: '선택의 순간', texts: [rotatedFrom(daily.choice, 'choice')] });
    }
    sections.unshift({ label: zodiac.name_kr + '의 마음', texts: [isToday ? rotatedFrom(daily.mood, 'mood') : pickRandom(combineSentences(zodiac.trait.a, zodiac.trait.b))] });
    return renderFlowReading('zodiac-day', flow, sections, (isToday ? '오늘의 ' : '') + '마음 키워드 ' + pickKeywords(zodiac.keywords, 3).join(' · '), '마음을 돌보는 한마디');
  }

  // 한 결과 안에서 같은 맺음말이 거듭 나오지 않게 한다
  function varyFlowEndings(sections) {
    const flat = varyPeriodEndings([].concat.apply([], sections.map(function (s) { return s.texts; })));
    let i = 0;
    sections.forEach(function (s) { s.texts = s.texts.map(function () { i += 1; return flat[i - 1]; }); });
  }

  function showZodiacSummary() {
    activeRng = createRng(['zodiac', selectedZodiac, readingDay()].concat(variantParts(), ['daily']));
    const zodiac = getZodiacByKey(selectedZodiac);
    const category = selectedCategory;
    const period = selectedPeriod;
    const heading = zodiac.name_kr + ' · ' + (category ? CATEGORY_LABELS[category] : '운세') + ' 리딩';

    const flow = FlowReading.zodiacReading(zodiac.key, readingDay(), selectedPeriod, flowSeed());
    const dayHtml = renderZodiacDay(zodiac, flow);

    const evidenceHtml = renderEvidence([
      '선택한 별자리: ' + zodiac.name_kr + ' (' + zodiac.dateRange + ')',
      flow.evidence,
      '문장은 준비된 글 가운데 별자리, 날짜, 이 기기를 기준으로 골라요. 같은 조건이면 오늘은 같은 문장이고, 같은 별자리여도 기기마다 다른 문장을 받을 수 있어요.',
      '달과 별의 위치는 실제로 계산하지만 그 뜻은 전통 점성술의 비유예요. 일어날 일을 미리 알려 주는 것은 아니에요.'
    ]);

    const voiceKey = [selectedZodiac, readingDay(), selectedCategory, selectedSubChoice, selectedPeriod].join('|');
    summaryEl.innerHTML = TextEnding.vary('<h3>' + heading + '</h3>' + renderOwnerIntro('zodiac', voiceKey) +
      dayHtml + renderPracticePlan() + renderOwnerOutro(voiceKey) + evidenceHtml + renderResultLinks('zodiac'));
    summaryEl.classList.remove('hidden');
    newReadingButton.classList.remove('hidden');
    setShareState(heading, [], { kind: 'zodiac', z: selectedZodiac, c: selectedCategory, b: linkSubChoice(), p: selectedPeriod, d: readingDay(), v: readingVariant() });
    shareButton.classList.remove('hidden');
  }

  function saveZodiacReading() {
    if (!storage) return;
    const entry = {
      date: new Date().toISOString(),
      mode: 'zodiac',
      zodiac: selectedZodiac,
      category: selectedCategory,
      period: selectedPeriod,
      subChoice: selectedSubChoice,
      cards: []
    };
    currentEntryId = saveReading(storage, entry)[0].id;
  }

  const DDI_SECTION_RANGE = { min: 70, max: 100 };
  // 하루 구성의 한 섹션 문장: 고른 주제면 선택한 하위선택을, 아니면 첫 하위선택을 쓴다. 민감 주제는 안전 문구로 대신한다.
  function daySectionText(entity, category, range) {
    if (category === selectedCategory) {
      const sensitive = getSensitiveReading(category, selectedSubChoice, []);
      if (sensitive) return sensitive;
    }
    const sub = (category === selectedCategory) ? selectedSubChoice : (CATEGORY_SUBCHOICES[category] ? CATEGORY_SUBCHOICES[category][0].key : null);
    const value = resolveSubchoiceValue(category, entity.categories[category], sub);
    return (typeof value === 'string') ? value : pickWithinRange(combineSentences(value.a, value.b), range || DDI_SECTION_RANGE);
  }

  // 띠운세: 일진과 내 띠의 관계로 고른 풀이 + 내 띠의 하루 + 행운의 숫자·색
  function renderDdiDay(ddi, flow) {
    const daily = DDI_DAILY[ddi.key];
    const isToday = flow.period === 'today';
    const sections = flowSections(ddi, flow.areas, DDI_AREA_OF);
    sections.unshift({ label: ddi.name_kr + (isToday ? '의 하루' : '의 바탕'), texts: [isToday ? rotatedFrom(daily.daily, 'daily') : pickRandom(combineSentences(ddi.trait.a, ddi.trait.b))] });

    const shuffled = daily.numbers.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(activeRng() * (i + 1));
      const t = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = t;
    }
    const numbers = shuffled.slice(0, 2).sort(function (x, y) { return x - y; });
    return renderFlowReading('ddi-day', flow, sections, '행운의 숫자 ' + numbers.join(', ') + ' · 행운의 색 ' + pickRandom(daily.colors), isToday ? '오늘의 조언' : '실천 조언');
  }

  function showDdiSummary() {
    const ddi = getDdiByYear(selectedBirthYear);
    activeRng = createRng(['ddi', ddi.key, readingDay()].concat(variantParts(), ['daily']));
    const category = selectedCategory;
    const period = selectedPeriod;
    const heading = ddi.name_kr + ' · ' + (category ? CATEGORY_LABELS[category] : '운세') + ' 리딩';

    const flow = FlowReading.ddiReading(ddi.key, readingDay(), selectedPeriod, flowSeed());
    const dayHtml = renderDdiDay(ddi, flow);

    const evidenceHtml = renderEvidence([
      sharedView ? '공유된 띠: ' + ddi.name_kr : '입력한 출생연도: ' + selectedBirthYear + '년 → ' + ddi.name_kr,
      sharedView ? '공유된 링크는 띠만 담고 있어요.' : (selectedDdiNote || '생일을 입력하지 않으면 출생연도만으로 띠를 정해요. 1~2월생은 생일을 함께 입력하면 설날 기준으로 계산합니다.'),
      '띠는 설날, 사주의 연주는 입춘이 기준이라 두 결과가 다를 수 있어요.',
      flow.evidence,
      '문장은 준비된 글 가운데 띠, 날짜, 이 기기를 기준으로 골라요. 같은 조건이면 오늘은 같은 문장이고, 같은 띠여도 기기마다 다른 문장을 받을 수 있어요.',
      '행운의 색은 띠의 전통적인 오행 연상이고, 숫자는 날짜를 기준으로 후보 중에서 골라요. 결과를 보장하는 값은 아니에요.'
    ]);

    const voiceKey = [ddi.key, readingDay(), selectedCategory, selectedSubChoice, selectedPeriod].join('|');
    summaryEl.innerHTML = TextEnding.vary('<h3>' + heading + '</h3>' + renderOwnerIntro('ddi', voiceKey) +
      dayHtml + renderPracticePlan() + renderOwnerOutro(voiceKey) + evidenceHtml + renderResultLinks('ddi'));
    summaryEl.classList.remove('hidden');
    newReadingButton.classList.remove('hidden');
    setShareState(heading, [], { kind: 'ddi', a: ddi.key, c: selectedCategory, b: linkSubChoice(), p: selectedPeriod, d: readingDay(), v: readingVariant() });
    shareButton.classList.remove('hidden');
  }

  function saveDdiReading() {
    if (!storage) return;
    const entry = {
      date: new Date().toISOString(),
      mode: 'ddi',
      birthYear: selectedBirthYear,
      category: selectedCategory,
      period: selectedPeriod,
      subChoice: selectedSubChoice,
      cards: []
    };
    currentEntryId = saveReading(storage, entry)[0].id;
  }

  // '윤달이에요'를 골랐는데 그 달이 윤달이 아니면 안내 문구를, 맞으면 빈 문자열을 돌려준다
  function leapMonthMismatch(year, month, personText) {
    const leap = getLunarLeapMonth(year);
    if (leap === month) return '';
    return personText + (leap
      ? year + '년의 윤달은 ' + leap + '월이에요. 음력 ' + month + '월이 맞다면 ‘윤달이에요’ 체크를 풀어주세요.'
      : year + '년에는 윤달이 없어요. ‘윤달이에요’ 체크를 풀어주세요.');
  }

  // 입력을 검증하고 calculateSaju에 넘길 형태로 정규화. 실패 시 null을 반환하고 에러 메시지를 표시.
  function resolveSajuInput() {
    sajuErrorEl.classList.add('hidden');

    // 음력 입력은 양력 <input type="date">가 아니라 별도의 텍스트 입력(19900215, 1990-02-15 등)을 사용한다.
    // 양력 달력의 일수 제한(예: 2월 28/29일)이 음력(29/30일)에는 적용되지 않기 때문.
    const activeDateInput = selectedCalendarType === 'lunar' ? sajuLunarDateInput : sajuDateInput;

    if (!activeDateInput.value) {
      sajuErrorEl.textContent = '생년월일을 입력해주세요.';
      sajuErrorEl.classList.remove('hidden');
      return null;
    }
    if (!selectedTimeUnknown && !sajuTimeInput.value) {
      sajuErrorEl.textContent = '태어난 시각을 고르거나 "시간을 몰라요"를 선택해주세요.';
      sajuErrorEl.classList.remove('hidden');
      return null;
    }

    // 양력 칸은 항상 1990-02-15 꼴이라 같은 함수로 읽는다
    const parsed = parseLunarDateText(activeDateInput.value);
    if (!parsed) {
      sajuErrorEl.textContent = '음력 생년월일을 19900215처럼 숫자 8자리로 입력해주세요.';
      sajuErrorEl.classList.remove('hidden');
      return null;
    }
    let year = parsed.year;
    let month = parsed.month;
    let day = parsed.day;

    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day) || year < 1900 || year > 2050) {
      sajuErrorEl.textContent = '1900년~2050년 사이의 생년월일만 지원합니다.';
      sajuErrorEl.classList.remove('hidden');
      return null;
    }

    if (selectedCalendarType === 'lunar') {
      const leapError = selectedIntercalation ? leapMonthMismatch(year, month, '') : '';
      if (leapError) {
        sajuErrorEl.textContent = leapError;
        sajuErrorEl.classList.remove('hidden');
        return null;
      }
      const solar = lunarToSolar(year, month, day, selectedIntercalation);
      if (!solar) {
        sajuErrorEl.textContent = '입력한 음력 날짜를 양력으로 변환할 수 없습니다. 날짜를 다시 확인해주세요.';
        sajuErrorEl.classList.remove('hidden');
        return null;
      }
      year = solar.year;
      month = solar.month;
      day = solar.day;

      // 음력 입력 자체는 1900~2050 범위였더라도, 변환된 양력 날짜가 그 범위를 벗어날 수 있다
      // (예: 음력 2050년 12월 -> 양력 2051년). 변환 후 최종 날짜로 다시 검증한다.
      if (year < 1900 || year > 2050) {
        sajuErrorEl.textContent = '1900년~2050년 사이의 생년월일만 지원합니다.';
        sajuErrorEl.classList.remove('hidden');
        return null;
      }
    }

    if (isFutureDate(year, month, day)) {
      sajuErrorEl.textContent = FUTURE_DATE_MESSAGE;
      sajuErrorEl.classList.remove('hidden');
      return null;
    }

    let hour = 0;
    let minute = 0;
    if (!selectedTimeUnknown) {
      const timeParts = sajuTimeInput.value.split(':').map(Number);
      hour = timeParts[0];
      minute = timeParts[1];
    }

    return { year: year, month: month, day: day, hour: hour, minute: minute, timeUnknown: selectedTimeUnknown };
  }

  function resolveCompatDdiInput() {
    compatErrorEl.classList.add('hidden');
    if (!compatDdiYear1Input.value && !compatDdiDate1Input.value) {
      compatErrorEl.textContent = '사람 1의 태어난 연도를 ' + BIRTH_YEAR_RANGE_TEXT + '로 입력해주세요.';
      compatErrorEl.classList.remove('hidden');
      return null;
    }
    if (!compatDdiYear2Input.value && !compatDdiDate2Input.value) {
      compatErrorEl.textContent = '사람 2의 태어난 연도를 ' + BIRTH_YEAR_RANGE_TEXT + '로 입력해주세요.';
      compatErrorEl.classList.remove('hidden');
      return null;
    }
    const person1 = resolveDdiYear(compatDdiYear1Input, compatDdiDate1Input, '사람 1: ');
    const person2 = resolveDdiYear(compatDdiYear2Input, compatDdiDate2Input, '사람 2: ');
    if (!person1) {
      compatErrorEl.textContent = '사람 1의 태어난 연도를 ' + BIRTH_YEAR_RANGE_TEXT + '로 입력해주세요.';
      compatErrorEl.classList.remove('hidden');
      return null;
    }
    if (!person2) {
      compatErrorEl.textContent = '사람 2의 태어난 연도를 ' + BIRTH_YEAR_RANGE_TEXT + '로 입력해주세요.';
      compatErrorEl.classList.remove('hidden');
      return null;
    }
    return { year1: person1.year, year2: person2.year, notes: [person1.note, person2.note].filter(Boolean) };
  }

  // 궁합 사주 날짜 한 사람분을 검증. 실패 시 null을 반환하고 compatErrorEl에 에러를 표시.
  function resolveCompatSajuDate(dateInput, lunarDateInput, intercalation, personLabel, person) {
    const isLunar = selectedCompatCalendar[person] === 'lunar';
    const activeInput = isLunar ? lunarDateInput : dateInput;

    if (!activeInput.value) {
      compatErrorEl.textContent = personLabel + '의 생년월일을 입력해주세요.';
      compatErrorEl.classList.remove('hidden');
      return null;
    }

    const parsed = parseLunarDateText(activeInput.value);
    if (!parsed) {
      compatErrorEl.textContent = personLabel + '의 음력 생년월일을 19900215처럼 숫자 8자리로 입력해주세요.';
      compatErrorEl.classList.remove('hidden');
      return null;
    }
    let year = parsed.year;
    let month = parsed.month;
    let day = parsed.day;

    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day) || year < 1900 || year > 2050) {
      compatErrorEl.textContent = personLabel + '의 생년월일은 1900년~2050년 사이만 지원합니다.';
      compatErrorEl.classList.remove('hidden');
      return null;
    }

    if (isLunar) {
      const leapError = intercalation ? leapMonthMismatch(year, month, personLabel + ': ') : '';
      if (leapError) {
        compatErrorEl.textContent = leapError;
        compatErrorEl.classList.remove('hidden');
        return null;
      }
      const solar = lunarToSolar(year, month, day, intercalation);
      if (!solar) {
        compatErrorEl.textContent = personLabel + '의 음력 날짜를 양력으로 변환할 수 없습니다. 날짜를 다시 확인해주세요.';
        compatErrorEl.classList.remove('hidden');
        return null;
      }
      year = solar.year;
      month = solar.month;
      day = solar.day;

      if (year < 1900 || year > 2050) {
        compatErrorEl.textContent = personLabel + '의 생년월일은 1900년~2050년 사이만 지원합니다.';
        compatErrorEl.classList.remove('hidden');
        return null;
      }
    }

    if (isFutureDate(year, month, day)) {
      compatErrorEl.textContent = personLabel + ': ' + FUTURE_DATE_MESSAGE;
      compatErrorEl.classList.remove('hidden');
      return null;
    }

    const time = /^(\d{1,2}):(\d{2})$/.exec(compatTimeInputs[person - 1].value);
    return time ? { year: year, month: month, day: day, hour: Number(time[1]), minute: Number(time[2]) } : { year: year, month: month, day: day };
  }

  function resolveCompatSajuInput() {
    compatErrorEl.classList.add('hidden');
    const date1 = resolveCompatSajuDate(compatSajuDate1Input, compatSajuLunarDate1Input, compatIntercalation1Checkbox.checked, '사람 1', 1);
    if (!date1) return null;
    const date2 = resolveCompatSajuDate(compatSajuDate2Input, compatSajuLunarDate2Input, compatIntercalation2Checkbox.checked, '사람 2', 2);
    if (!date2) return null;
    return { date1: date1, date2: date2 };
  }

  function pillarText(pillar) {
    return CHEONGAN[pillar.stemIdx] + JIJI[pillar.branchIdx];
  }

  const ELEMENT_CLASS = { 목: 'el-wood', 화: 'el-fire', 토: 'el-earth', 금: 'el-metal', 수: 'el-water' };

  function ganjiCellHtml(stemIdx, branchIdx) {
    const stemEl = getStemElement(stemIdx);
    const branchEl = JIJI_ELEMENT[branchIdx];
    return '<td class="ganji-cell">' +
      '<span class="' + ELEMENT_CLASS[stemEl] + '">' + CHEONGAN[stemIdx] + '</span>' +
      '<span class="' + ELEMENT_CLASS[branchEl] + '">' + JIJI[branchIdx] + '</span>' +
      '</td>';
  }

  // saju(연/월/일/시주)를 받아 십성/간지/지장간/12운성/납음 상세표 HTML을 만든다.
  // 시주가 없으면(시간 모름) 시주 컬럼 자체를 생략한다.
  function renderMyeongsikDetailTable(saju) {
    const pillars = [
      { key: 'hour', label: '시주', pillar: saju.hour },
      { key: 'day', label: '일주', pillar: saju.day },
      { key: 'month', label: '월주', pillar: saju.month },
      { key: 'year', label: '년주', pillar: saju.year }
    ].filter(function (p) { return p.pillar; });

    const dayStemIdx = saju.day.stemIdx;

    const headerHtml = pillars.map(function (p) { return '<th>' + p.label + '</th>'; }).join('');

    const sipsinStemRowHtml = pillars.map(function (p) {
      const text = p.key === 'day' ? '일간(나)' : getSipsin(dayStemIdx, p.pillar.stemIdx);
      return '<td>' + text + '</td>';
    }).join('');

    const ganjiRowHtml = pillars.map(function (p) {
      return ganjiCellHtml(p.pillar.stemIdx, p.pillar.branchIdx);
    }).join('');

    const sipsinBranchRowHtml = pillars.map(function (p) {
      return '<td>' + getSipsin(dayStemIdx, getJijanggan(p.pillar.branchIdx)) + '</td>';
    }).join('');

    const jijangganRowHtml = pillars.map(function (p) {
      return '<td>' + CHEONGAN[getJijanggan(p.pillar.branchIdx)] + '</td>';
    }).join('');

    const lifeStageRowHtml = pillars.map(function (p) {
      return '<td>' + getTwelveLifeStage(dayStemIdx, p.pillar.branchIdx) + '</td>';
    }).join('');

    const napjeongRowHtml = pillars.map(function (p) {
      return '<td>' + getNapjeong(p.pillar.stemIdx, p.pillar.branchIdx) + '</td>';
    }).join('');

    const chungPairs = [];
    for (let i = 0; i < pillars.length; i += 1) {
      for (let j = i + 1; j < pillars.length; j += 1) {
        if (isChungBranchPair(pillars[i].pillar.branchIdx, pillars[j].pillar.branchIdx)) {
          chungPairs.push(pillars[i].label.replace('주', '지') + '·' + pillars[j].label.replace('주', '지') +
            ' 충 (' + JIJI[pillars[i].pillar.branchIdx] + '·' + JIJI[pillars[j].pillar.branchIdx] + ')');
        }
      }
    }
    const chungHtml = chungPairs.length ? '<p class="chung-note">' + chungPairs.join(', ') + '</p>' : '';
    const elementNames = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
    const elementColorNames = { 목: '초록색', 화: '빨간색', 토: '황토색', 금: '흰색', 수: '파란색' };
    const legendHtml = '<ul class="element-legend" aria-label="오행 색상 안내">' +
      ['목', '화', '토', '금', '수'].map(function (el) {
        return '<li><span class="element-swatch ' + ELEMENT_CLASS[el] + '" aria-hidden="true"></span>' + elementColorNames[el] + ' = ' + el + '(' + elementNames[el] + ')</li>';
      }).join('') + '</ul>';

    return '<div class="myeongsik-detail-wrap"><table class="myeongsik-detail-table">' +
      '<thead><tr><th></th>' + headerHtml + '</tr></thead>' +
      '<tbody>' +
      '<tr><th>천간 십성</th>' + sipsinStemRowHtml + '</tr>' +
      '<tr><th>간지</th>' + ganjiRowHtml + '</tr>' +
      '<tr><th>지지 십성</th>' + sipsinBranchRowHtml + '</tr>' +
      '<tr><th>지장간</th>' + jijangganRowHtml + '</tr>' +
      '<tr><th>12운성</th>' + lifeStageRowHtml + '</tr>' +
      '<tr><th>납음</th>' + napjeongRowHtml + '</tr>' +
      '</tbody></table></div>' + legendHtml + chungHtml;
  }

  const SAJU_GROUP_LABEL = { bigeop: '비겁', siksang: '식상', jaeseong: '재성', gwanseong: '관성', inseong: '인성' };
  const SAJU_CORE_CATEGORIES = ['money', 'career', 'love', 'relationships', 'health'];

  function sajuSection(title, bodyHtml, open) {
    return '<details class="saju-sec"' + (open ? ' open' : '') + '><summary>' + title + '</summary><div class="saju-sec-body">' + bodyHtml + '</div></details>';
  }

  // shareRoles: 문단 순서 → 공유 요약에서 맡는 역할('main' 또는 'tip')
  function sajuParagraphs(texts, shareRoles) {
    return texts.map(function (t, i) {
      if (!t) return '';
      const role = shareRoles && shareRoles[i];
      return '<p class="reading-body"' + (role ? ' data-share="' + role + '"' : '') + '>' + escapeHtml(t) + '</p>';
    }).join('');
  }

  // 사주 풀이 5섹션(아코디언): 총운과 오행, 재물과 직업, 연애와 인간관계, 건강과 주의할 시기, 개운법. 계산 결과는 interp에 있다.
  function renderSajuSections(ilgan, balanceText, interp, counts, saju) {
    const depth = SAJU_DEPTH_TEXT;
    const t = SAJU_ILGAN_TEXT[ilgan.key];
    const group = SAJU_GROUP_TEXT[interp.dominantGroup];
    const season = SAJU_SEASON_RELATION[interp.seasonRelation].replace('{season}', SAJU_SEASON_LABEL[interp.monthElement]);

    const chartLine = SAJU_CHART_LINE.replace('{ilgan}', ilgan.name_kr).replace('{month}', elementWithMeaning(interp.monthElement))
      .replace('{counts}', elementCountsText(counts))
      .replace('{strong}', elementWithMeaning(interp.strongElement));
    const overallHtml = renderReadingMeaning(resolveMeaningText(ilgan.trait)) +
      sajuParagraphs([pickRandom(t.overall), chartLine, balanceText, depth.power[interp.power], depth.polarity[interp.polarity], season, group.lead]);
    const mainIf = function (category) { return category === selectedCategory ? 'main' : ''; };
    const moneyHtml = sajuParagraphs([daySectionText(ilgan, 'money'), daySectionText(ilgan, 'career'), pickRandom(t.work), depth.wealth[interp.levels.jaeseong], depth.duty[interp.levels.gwanseong], depth.talent[interp.levels.siksang], SAJU_WORK_ELEMENT[interp.dayElement], group.money], [mainIf('money'), mainIf('career')]);
    const loveHtml = sajuParagraphs([daySectionText(ilgan, 'love'), daySectionText(ilgan, 'relationships'), depth.seat[interp.seat], pickRandom(t.bond), depth.peers[interp.levels.bigeop], SAJU_LOVE_ELEMENT[interp.dayElement], group.love], [mainIf('love'), mainIf('relationships')]);
    const healthHtml = sajuParagraphs([SAJU_HEALTH_DISCLAIMER, SAJU_HEALTH_ELEMENT[interp.healthElement], daySectionText(ilgan, 'health'),
      depth.climate[interp.birthSeason], depth.nurture[interp.levels.inseong],
      interp.currentMonthElement ? SAJU_NOW_CARE[interp.currentMonthElement] : '',
      interp.yearGroup ? SAJU_GROUP_TEXT[interp.yearGroup].year : '']);
    const remedy = interp.remedyElement ? SAJU_REMEDY_ELEMENT[interp.remedyElement] : SAJU_REMEDY_BALANCED;
    const keywordLine = '일간의 키워드는 ‘' + pickKeywords(ilgan.keywords, 3).join('·') + '’입니다. 하루에 한 번 이 말을 떠올리며 오늘의 선택 하나를 정해 보세요.';
    const remedyHtml = sajuParagraphs([pickAdvice(ilgan.advice), remedy, depth.place[interp.remedyElement || interp.weakElement], depth.practice[interp.weakGroup], pickRandom(t.practice), SAJU_ROUTINE_ELEMENT[interp.dayElement], keywordLine], ['tip']);

    // 기간 풀이는 생년월일이 같으면 어느 기기에서 봐도 같도록 기기 값을 쓰지 않는다
    const flow = FlowReading.sajuReading(saju.day, readingDay(), selectedPeriod, [saju.year, saju.month, saju.day].map(function (p) { return p.stemIdx + '-' + p.branchIdx; }));
    const flowHtml = '<p class="flow-chips">' + flow.chips.map(function (c) { return '<span>' + escapeHtml(c) + '</span>'; }).join('') + '</p>' +
      sajuParagraphs(flow.texts) + flowListHtml(selectedPeriod === 'week' ? '날짜별 안내' : '달마다의 안내', flow.list) +
      flowNotesHtml(flow.areas) + flowNotesHtml(flow.notes);
    const sections = [
      sajuSection(flow.title, flowHtml, true),
      sajuSection('총운과 오행', overallHtml, true),
      sajuSection('재물과 직업', moneyHtml, false),
      sajuSection('연애와 인간관계', loveHtml, false),
      sajuSection('건강과 주의할 시기', healthHtml, false)
    ];
    if (selectedCategory && SAJU_CORE_CATEGORIES.indexOf(selectedCategory) === -1) {
      sections.push(sajuSection('고른 주제 · ' + CATEGORY_LABELS[selectedCategory], sajuParagraphs([resolveCategoryMeaning(ilgan, selectedCategory, selectedPeriod, selectedSubChoice)], ['main']), false));
    }
    sections.push(sajuSection('개운법', remedyHtml, false));
    return '<div class="saju-acc"><button type="button" class="saju-acc-toggle">모두 펼치기</button>' + sections.join('') + '</div>';
  }

  // 긴 풀이를 읽기 전에 여섯 줄로 먼저 보고, 궁금한 곳으로 바로 갈 수 있게 한다
  function sajuBriefHtml(ilgan, counts, interp, year, hasTime) {
    const B = SAJU_DEPTH_TEXT.brief, els = ['목', '화', '토', '금', '수'];
    const max = Math.max.apply(null, els.map(function (e) { return counts[e]; }));
    const plain = function (list) { return list.map(function (e) { return ELEMENT_MEANING[e]; }).join('·'); };
    const many = els.filter(function (e) { return counts[e] === max; }), none = els.filter(function (e) { return counts[e] === 0; });
    const rows = [
      ['타고난 성격', pickKeywords(ilgan.keywords, 3).join(' · ')],
      ['힘의 모양', B.power[interp.power]],
      ['다섯 기운', '많은 것은 ' + plain(many) + ', ' + (none.length ? '없는 것은 ' + plain(none) + '입니다.' : '빠진 것은 없습니다.')],
      ['힘이 나는 때', B.most[interp.dominantGroup]]
    ].concat(interp.yearGroup ? [[year + '년', B.year[interp.yearGroup]]] : [], [['먼저 해 볼 것', B.start[interp.weakGroup]]]);
    const jumps = [['.saju-acc', '기간별 풀이'], ['.sc-board', '여덟 글자'], ['.sc-names', '신살']].concat(hasTime ? [['.sc-daeun', '10년 흐름'], ['.sc-seun', '해마다 흐름']] : []);
    return '<section class="saju-brief" aria-label="한눈에 보기"><h4>한눈에 보기</h4><dl>' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + escapeHtml(r[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '<p class="saju-jumps-label">궁금한 곳부터 보세요</p><p class="saju-jumps">' + jumps.map(function (j) { return '<button type="button" data-jump="' + j[0] + '">' + j[1] + '</button>'; }).join('') + '</p></section>';
  }

  function showSajuSummary(input, saju) {
    activeRng = createRng(['saju', JSON.stringify(input), selectedGender, 'sections']);
    const category = selectedCategory;
    const period = selectedPeriod;
    const ilgan = getIlganByIndex(saju.day.stemIdx);
    const heading = ilgan.name_kr + ' 일간 · ' + (category ? CATEGORY_LABELS[category] : '운세') + ' 리딩';

    const counts = getElementCounts(saju);
    let flowHtml = '';
    if (saju.hour) {
      const direction = getDaeunDirection(saju.year.stemIdx, selectedGender);
      const startAge = getDaeunStartAge(saju.instant, saju.monthOffset, direction);
      const today = new Date();
      // 대운 구간은 한국식 세는나이 기준으로 판단
      const currentAge = today.getFullYear() - input.year + 1;
      const daeunList = getDaeunList(saju.month.stemIdx, saju.month.branchIdx, direction, startAge).map(function (d) {
        return Object.assign({ label: d.startAge + '세', title: d.startAge + '~' + d.endAge + '세', current: currentAge >= d.startAge && currentAge <= d.endAge }, d);
      });
      flowHtml = SajuChart.renderFlow('daeun', '10년마다의 흐름 (대운)', '세는나이로 ' + startAge + '세부터 10년씩 바뀝니다. 세는나이는 태어난 해를 1세로 세는 나이입니다. 칸을 누르면 풀이가 나옵니다.', daeunList, saju);

      const activeDaeun = daeunList.find(function (d) { return d.current; });
      if (activeDaeun) {
        const seunList = getSeunList(input.year + activeDaeun.startAge - 1, 10).map(function (s) {
          return Object.assign({ label: String(s.year), title: s.year + '년(' + (s.year - input.year + 1) + '세)', age: s.year - input.year + 1, current: s.year === today.getFullYear() }, s);
        });
        flowHtml += SajuChart.renderFlow('seun', '해마다의 흐름 (세운)', '지금 지나는 10년을 한 해씩 나눠 봅니다. 사주에서는 1월 1일이 아니라 2월 4일 무렵인 입춘에 해가 바뀝니다.', seunList, saju);

        // 월운은 호스트 시간대와 무관하게 KST의 입춘 기준 연도를 사용한다.
        const kstCalendarYear = new Date(today.getTime() + 9 * 60 * 60 * 1000).getUTCFullYear();
        const wolunYear = getSajuYear(today, kstCalendarYear);
        const currentMonthOffset = getMonthOffset(solarLongitude(today));
        const wolunList = getWolunList(getYearPillar(wolunYear).stemIdx).map(function (w) {
          const month = (w.monthOffset + 1) % 12 + 1;
          return Object.assign({ label: month + '월', title: (month === 1 ? wolunYear + 1 : wolunYear) + '년 ' + month + '월', current: w.monthOffset === currentMonthOffset }, w);
        });
        flowHtml += SajuChart.renderFlow('wolun', wolunYear + '년 달마다의 흐름 (월운)', '달은 1일이 아니라 매달 4일에서 9일 사이의 절기에 바뀝니다. 절기는 해의 위치로 한 해를 나눈 날입니다.', wolunList, saju);
      }
    }

    const balance = classifyElementBalance(counts);
    const balanceText = getElementBalanceText(balance);
    // 올해 세운(입춘 기준 연도)의 천간으로 올해의 십성 묶음을 계산한다
    const kstNow = new Date(new Date().getTime() + 9 * 60 * 60 * 1000);
    const sajuYear = getSajuYear(new Date(), kstNow.getUTCFullYear());
    const yearStemIdx = getYearPillar(sajuYear).stemIdx;
    // 오늘이 속한 달의 지지(절기 기준)로 지금 계절을 계산한다
    const currentBranchIdx = (getMonthOffset(solarLongitude(new Date())) + 2) % 12;
    const interp = interpretSaju(saju, counts, { getSipsin: getSipsin, getJijanggan: getJijanggan, classifyElementBalance: classifyElementBalance }, yearStemIdx, currentBranchIdx);
    const sectionsHtml = renderSajuSections(ilgan, balanceText, interp, counts, saju);

    const voiceKey = [JSON.stringify(input), selectedGender, selectedCategory, selectedSubChoice, selectedPeriod].join('|');
    summaryEl.innerHTML = TextEnding.vary('<h3>' + heading + '</h3>' + ilganPlainLine(ilgan) + renderOwnerIntro('saju', voiceKey) +
      sajuBriefHtml(ilgan, counts, interp, sajuYear, !!saju.hour) + SajuChart.renderIntro() + SajuChart.renderChart(saju) + sectionsHtml + SajuChart.renderTerms(sectionsHtml) +
      SajuChart.renderRelations(saju) + SajuChart.renderSinsal(saju) + (flowHtml || SajuChart.renderNoTime()) + SajuChart.renderDetails(saju) + '<p class="saju-jumps"><button type="button" data-jump=".saju-brief">↑ 한눈에 보기로 돌아가기</button></p>' +
      renderPracticePlan() + renderOwnerOutro(voiceKey) + renderEvidence([
        '일간(나를 뜻하는 글자): ' + ilgan.name_kr + ', 오행은 ' + elementWithMeaning(ilgan.element),
        '오행 분포(글자를 다섯 기운으로 센 수): ' + elementCountsText(counts),
        '태어난 달의 오행: ' + elementWithMeaning(interp.monthElement) + ' (일간과의 관계: ' + SAJU_GROUP_LABEL[interp.seasonRelation] + ' 묶음)',
        '십성 묶음 분포: ' + SAJU_GROUP_ORDER.map(function (g) { return SAJU_GROUP_LABEL[g] + ' ' + interp.groupCounts[g]; }).join(' · ') + ' (위 글자, 그리고 아래 글자의 가장 센 기운으로 셌습니다)',
        '올해 세운과 일간의 관계: ' + (interp.yearGroup ? SAJU_GROUP_LABEL[interp.yearGroup] + ' 묶음' : '계산하지 않음'),
        '비겁은 나와 같은 힘, 식상은 표현, 재성은 돈과 결과, 관성은 책임, 인성은 배움과 돌봄을 뜻합니다.',
        '해 기둥은 2월 4일 무렵의 입춘에, 달 기둥은 다달의 절기에 바뀌는 규칙으로 사주표를 계산했고, 같은 생년월일시면 타고난 풀이는 같은 달 안에서 언제 봐도 같은 문장이 나옵니다. 맨 위의 기간 흐름은 오늘 날짜의 간지로 날마다 다시 계산해요. 올해 세운 문장은 해가 바뀌면, 지금 계절에 맞춘 돌봄 문장은 달이 바뀌면 달라질 수 있어요.'
      ]) + renderResultLinks('saju'));
    summaryEl.querySelectorAll('[data-jump]').forEach(function (b) {
      b.addEventListener('click', function () {
        const target = summaryEl.querySelector(b.getAttribute('data-jump'));
        if (!target) return;
        if (target.tagName === 'DETAILS') target.open = true;
        target.scrollIntoView({ block: 'start' });
      });
    });
    const accToggle = summaryEl.querySelector('.saju-acc-toggle');
    if (accToggle) {
      accToggle.addEventListener('click', function () {
        const all = Array.prototype.slice.call(summaryEl.querySelectorAll('.saju-sec'));
        const open = all.some(function (d) { return !d.open; });
        all.forEach(function (d) { d.open = open; });
        accToggle.textContent = open ? '모두 접기' : '모두 펼치기';
      });
    }
    summaryEl.classList.remove('hidden');
    SajuChart.bind(summaryEl);
    newReadingButton.classList.remove('hidden');
    setShareState(heading, [], null);
    shareButton.classList.remove('hidden');
  }

  // 사주를 처음 보는 사람도 읽을 수 있도록 오행에 뜻을 붙이고, 일간을 한 줄로 풀어 준다
  const ELEMENT_MEANING = { '목': '나무', '화': '불', '토': '흙', '금': '쇠', '수': '물' };
  const ILGAN_PLAIN = {
    '갑목': '곧게 자라는 큰 나무', '을목': '풀과 꽃 같은 여린 나무', '병화': '세상을 비추는 태양', '정화': '주변을 밝히는 촛불',
    '무토': '든든한 큰 산', '기토': '곡식을 키우는 밭흙', '경금': '바위나 무쇠 같은 단단한 쇠', '신금': '다듬어진 보석',
    '임수': '넓고 깊은 바다', '계수': '땅을 적시는 비와 이슬'
  };
  function elementWithMeaning(el) {
    return ELEMENT_MEANING[el] ? el + '(' + ELEMENT_MEANING[el] + ')' : el;
  }
  function elementCountsText(counts) {
    return ['목', '화', '토', '금', '수'].map(function (el) { return ELEMENT_MEANING[el] + ' ' + counts[el]; }).join(', ');
  }
  function topicJosa(word) {
    const code = word.charCodeAt(word.length - 1) - 0xAC00;
    return (code >= 0 && code % 28 !== 0) ? '은' : '는';
  }
  function ilganPlainLine(ilgan) {
    const plain = ILGAN_PLAIN[ilgan.name_kr];
    return '<p class="saju-plain">일간은 사주에서 ‘나’를 나타내는 글자예요.' + (plain ? ' ' + ilgan.name_kr + topicJosa(ilgan.name_kr) + ' ' + plain + '의 기운이에요.' : '') + '</p>';
  }

  function saveSajuReading(input, saju) {
    if (!storage) return;
    const entry = {
      date: new Date().toISOString(),
      mode: 'saju',
      calendarType: selectedCalendarType,
      birthDate: input.year + '-' + String(input.month).padStart(2, '0') + '-' + String(input.day).padStart(2, '0'),
      birthTime: input.timeUnknown ? null : (String(input.hour).padStart(2, '0') + ':' + String(input.minute).padStart(2, '0')),
      timeUnknown: input.timeUnknown,
      gender: selectedGender,
      dayIlganName: getIlganByIndex(saju.day.stemIdx).name_kr,
      category: selectedCategory,
      period: selectedPeriod,
      subChoice: selectedSubChoice,
      cards: []
    };
    currentEntryId = saveReading(storage, entry)[0].id;
  }

  function pickFactorTexts(factors, field) {
    return factors.map(function (f) { return COMPAT_FACTOR_TEXT[f.key][field]; }).join(' ');
  }

  // 궁합 본문 네 부분을 두 사람(같은 두 사람이면 같은 결과)의 유형과 관계 요소로 조립한다.
  function buildCompatibilityParts(tierInfo, detail) {
    const text = COMPAT_SECTION_TEXT[detail.tier];
    const extra = COMPAT_SECTION_EXTRA[detail.tier];
    const summary = pickRandom(text.summary);
    const keywordGroups = detail.people.map(function (p) { return pickKeywords(p.keywords, 2).join('·'); });
    const keywordLine = pickRandom(COMPAT_KEYWORD_LINE).replace('{a}', '‘' + keywordGroups[0] + '’').replace('{b}', '‘' + keywordGroups[1] + '’');
    const overview = tierInfo.text + ' ' + pickRandom(text.overview) + ' ' + pickFactorTexts(detail.factors, 'overview') + ' ' + keywordLine;
    const sameKind = detail.people[0].key === detail.people[1].key;
    // 사람별 문단: 기질 풀이와 관계 속 모습(대인관계 풀이의 기존 문장). 같은 별자리·띠·일간끼리는 한 사람의 풀이만 있으므로
    // 새 인연과 기존 관계 문장을 모두 쓴다.
    const personParagraphs = (sameKind ? [detail.people[0]] : detail.people).map(function (p, i) {
      const relations = sameKind ? [p.categories.relationships.existing, p.categories.relationships.new] : [p.categories.relationships.existing];
      return {
        label: sameKind ? detail.labels[0] + ', ' + detail.labels[1] : detail.labels[i],
        text: resolveMeaningText(p.trait) + ' ' + relations.map(resolveMeaningText).join(' ')
      };
    });
    const chemistry = pickRandom(text.chemistry) + ' ' + pickRandom(extra.signal);
    const conflict = pickRandom(text.conflict) + ' ' + pickFactorTexts(detail.factors, 'conflict') + ' ' + pickRandom(extra.trap);
    const resolve = pickRandom(text.resolve);
    const ownAdvice = sameKind ? [pickAdvice(detail.people[0].advice)] : detail.people.map(function (p) { return pickAdvice(p.advice); });
    const keep = pickAdvice(tierInfo.advice) + ' ' + pickRandom(text.keep) + ' ' + pickRandom(extra.practice) + (ownAdvice.length ? ' ' + ownAdvice.join(' ') : '');
    return { summary: summary, overview: overview, persons: personParagraphs, chemistry: chemistry, conflict: conflict, resolve: resolve, keep: keep };
  }

  // 고른 관계에 맞춘 풀이. 본문의 다른 문장이 바뀌지 않게 따로 시드를 쓴다.
  function compatRelationHtml(tier, label1, label2) {
    const T = COMPAT_RELATION_TEXT, r = selectedCompatRelation;
    const rng = createRng(['compat-relation', r, selectedCompatSubtype, label1, label2]);
    const pick = function (list) { return list[Math.floor(rng() * list.length)]; };
    return '<h4>' + T.labels[r] + ' 사이로 보면</h4><p class="reading-body">' + escapeHtml(pick(T.body[r][T.toneOf[tier]])) + '</p>' +
      flowNotesHtml([{ label: '건네면 좋은 말', text: '“' + pick(T.say[r]) + '”' }, { label: '줄이면 좋은 것', text: pick(T.avoid[r]) }]);
  }

  // 사주 궁합: 한 사람의 사주표에 없는 오행을 상대가 가지고 있으면 채워 주는 모양으로 읽는다
  function compatFillHtml(saju1, saju2) {
    const counts = [getElementCounts(saju1), getElementCounts(saju2)];
    const lines = [0, 1].map(function (i) {
      const give = ['목', '화', '토', '금', '수'].filter(function (el) { return counts[i][el] > 0 && counts[1 - i][el] === 0; });
      return give.map(function (el) { return { label: '사람 ' + (i + 1) + ' → 사람 ' + (2 - i), text: COMPAT_RELATION_TEXT.fill[el] }; });
    });
    const rows = lines[0].concat(lines[1]);
    return '<h4>서로 채워 주는 기운</h4>' + (rows.length ? flowNotesHtml(rows) : '<p class="reading-body">' + escapeHtml(COMPAT_RELATION_TEXT.fillNone) + '</p>');
  }

  function showCompatibilitySummary(label1, label2, tierInfo, saju1, saju2, detail) {
    activeRng = createRng(['compat', selectedCompatSubtype, label1, label2]);
    const heading = label1 + ' × ' + label2 + ' 궁합';
    const parts = buildCompatibilityParts(tierInfo, detail);
    const chartsHtml = saju1 && saju2 ?
      '<h5 class="table-label">사람 1</h5>' + renderMyeongsikDetailTable(saju1) +
      '<h5 class="table-label">사람 2</h5>' + renderMyeongsikDetailTable(saju2) : '';
    const voiceKey = [selectedCompatSubtype, label1, label2].join('|');
    summaryEl.innerHTML = TextEnding.vary('<h3>' + heading + '</h3>' + renderOwnerIntro('compat', voiceKey) +
      '<p class="compat-tier-label" data-share="card">' + tierInfo.tierLabel + '</p>' +
      '<div class="reading-detail compat-day">' +
      '<p class="reading-lead-label">두 사람의 관계를 한 줄로</p><p class="reading-lead">' + escapeHtml(parts.summary) + '</p>' +
      '<h4>개요</h4><p class="reading-body">' + escapeHtml(parts.overview) + '</p>' +
      compatRelationHtml(detail.tier, label1, label2) + (saju1 && saju2 ? compatFillHtml(saju1, saju2) : '') +
      '<h4>성격 상성</h4>' + parts.persons.map(function (p) { return '<p class="reading-body"><strong>' + escapeHtml(p.label) + '</strong> ' + escapeHtml(p.text) + '</p>'; }).join('') +
      '<p class="reading-body">' + escapeHtml(parts.chemistry) + '</p>' +
      '<h4>갈등의 원인과 해결</h4><p class="reading-body">' + escapeHtml(parts.conflict) + '</p><p class="reading-body">' + escapeHtml(parts.resolve) + '</p>' +
      '<h4>관계를 오래 이어 가려면</h4><p class="card-advice" data-share="tip">' + escapeHtml(parts.keep) + '</p>' +
      '</div>' + chartsHtml + renderOwnerOutro(voiceKey) + renderEvidence(
        ['비교한 두 사람: ' + label1 + ' × ' + label2,
          '고른 관계: ' + COMPAT_RELATION_TEXT.labels[selectedCompatRelation],
          '관계 유형: ' + tierInfo.tierLabel]
          .concat(detail.factors.map(function (f) { return '관계 요소: ' + f.label; }))
          .concat(detail.notes || [])
          .concat(['점수나 순위를 매기지 않고, 위 유형과 요소에 맞는 문장을 골라 보여 줘요.', '같은 두 사람과 같은 관계를 고르면 언제 봐도 같은 결과가 나옵니다.'])
      ) + renderResultLinks('compat'));
    summaryEl.classList.remove('hidden');
    newReadingButton.classList.remove('hidden');
    setShareState(heading.replace(/\d{4}년생 /g, ''), [], null);
    shareButton.classList.remove('hidden');
  }

  function saveCompatibilityReading(subtype, label1, label2, tierInfo) {
    if (!storage) return;
    const entry = {
      date: new Date().toISOString(),
      mode: 'compatibility',
      subtype: subtype,
      person1Label: label1,
      person2Label: label2,
      tierLabel: tierInfo.tierLabel,
      cards: []
    };
    currentEntryId = saveReading(storage, entry)[0].id;
  }

  function renderCards(draw) {
    cardsContainer.innerHTML = '';
    cardsContainer.classList.toggle('many-cards', draw.length > 3);
    const labels = draw.length === 3 ? THREECARD_POSITIONS.map(function (p) { return p.label; })
      : TAROT_SPREADS[draw.length] ? TAROT_SPREADS[draw.length].positions.map(function (p, i) { return (i + 1) + '. ' + p.label; }) : [];

    draw.forEach(function (item, index) {
      const cardEl = document.createElement('div');
      cardEl.className = 'card';
      cardEl.setAttribute('tabindex', '0');
      cardEl.setAttribute('role', 'button');
      cardEl.setAttribute('aria-label', (labels[index] ? labels[index] + ' ' : '') + '카드 뒤집기');

      const orientationLabel = item.orientation === 'upright' ? '정방향' : '역방향';
      const imgClass = item.orientation === 'reversed' ? 'reversed' : '';

      cardEl.innerHTML =
        '<div class="card-inner">' +
          '<div class="card-back"></div>' +
          '<div class="card-front">' +
            '<img class="' + imgClass + '" src="' + item.card.image + '" alt="' + item.card.name + '" ' +
              'onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';">' +
            '<div class="card-fallback">' + item.card.name + '</div>' +
            '<p class="card-name">' + item.card.name + ' (' + orientationLabel + ')</p>' +
          '</div>' +
        '</div>' + (labels[index] ? '<span class="card-pos">' + labels[index] + '</span>' : '');

      function flipCard() {
        if (cardEl.classList.contains('flipped')) return;
        cardEl.classList.add('flipped');
        flippedCount += 1;

        if (flippedCount === draw.length && !historySaved) {
          showSummary(draw);
          saveCurrentReading(draw);
          setupPromiseBox();
          historySaved = true;
        }
      }

      cardEl.addEventListener('click', flipCard);
      cardEl.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          flipCard();
        }
      });

      cardsContainer.appendChild(cardEl);
    });
    if (draw.length > 3) {
      const all = document.createElement('button');
      all.type = 'button';
      all.className = 'flip-all';
      all.textContent = '모두 뒤집기';
      all.addEventListener('click', function () {
        cardsContainer.querySelectorAll('.card').forEach(function (el) { el.click(); });
        all.remove();
      });
      cardsContainer.appendChild(all);
    }
  }

  function showSummary(draw) {
    activeRng = createRng(['tarot', currentTarotSeed]);
    const category = selectedCategory;
    const period = selectedPeriod;
    const heading = (category ? CATEGORY_LABELS[category] : '운세') + ' 리딩 요약';

    const useThreeCard = draw.length === 3 && typeof TAROT_ONECARD !== 'undefined' && typeof THREECARD_FRAMES !== 'undefined' &&
      draw.every(function (item) { return TAROT_ONECARD[item.card.cardId]; });
    const details = TAROT_SPREADS[draw.length] ? renderSpreadDetails(draw, category) : useThreeCard ? renderThreeCardDetails(draw, category) : draw.map(function (item) {
      if (draw.length === 1 && typeof TAROT_ONECARD !== 'undefined' && TAROT_ONECARD[item.card.cardId]) {
        return renderOneCardDetail(item, category, getSensitiveReading(category, selectedSubChoice, item.card.keywords && item.card.keywords[item.orientation]));
      }
      const orientationLabel = item.orientation === 'upright' ? '정방향' : '역방향';
      const categoryReading = category && item.card.categories && item.card.categories[category];
      const baseMeaning = categoryReading
        ? resolveMeaningText(resolveSubchoiceValue(category, categoryReading[item.orientation], selectedSubChoice))
        : resolveMeaningText(item.orientation === 'upright' ? item.card.upright : item.card.reversed);
      const meaning = getSensitiveReading(category, selectedSubChoice, item.card.keywords && item.card.keywords[item.orientation]) || baseMeaning;

      const keywordsList = item.card.keywords && item.card.keywords[item.orientation];
      const adviceText = item.card.advice && item.card.advice[item.orientation];
      const extraHtml = renderKeywordsAdviceHtml(keywordsList, adviceText);
      const slug = (typeof TAROT_SLUGS !== 'undefined') ? TAROT_SLUGS[item.card.cardId] : null;
      const detailLinkHtml = slug
        ? '<a class="card-detail-link" href="tarot/' + slug + '.html">이 카드 자세히 보기 →</a>'
        : '';

      return '<div class="reading-detail">' +
        '<h4>' + item.card.name + ' (' + orientationLabel + ')</h4>' +
        renderReadingMeaning(meaning) +
        extraHtml +
        detailLinkHtml +
        '</div>';
    });
    const tarotEvidence = renderEvidence(
      draw.map(function (item) {
        return '뽑힌 카드: ' + item.card.name + ' (' + (item.orientation === 'upright' ? '정방향' : '역방향') + ')';
      }).concat(['카드는 78장 덱에서 무작위로 뽑았고, 정방향과 역방향은 각각 절반의 확률입니다. 다시 뽑으면 새 카드가 나옵니다.'])
    );
    summaryEl.innerHTML = TextEnding.vary('<h3>' + heading + '</h3>' + renderOwnerIntro('tarot', currentTarotSeed) + renderQuestionQuote() + details.join('') + renderPracticePlan() + renderOwnerOutro(currentTarotSeed) + tarotEvidence + (draw.length > 3 ? renderResultLinks('tarotMany') : renderResultLinks(draw.length === 3 ? 'tarot3' : 'tarot1', draw)));
    summaryEl.classList.remove('hidden');
    newReadingButton.classList.remove('hidden');
    // 공유 그림에는 세 장까지만 들어가므로 5장·10장은 중심이 되는 카드만 넣는다
    const shareCards = TAROT_SPREADS[draw.length] ? TAROT_SPREADS[draw.length].key.map(function (i) { return draw[i]; }) : draw;
    setShareState(heading, shareCards.map(function (item) { return { src: item.card.image, reversed: item.orientation === 'reversed' }; }), {
      kind: 'tarot',
      cards: draw.map(function (item) { return item.card.cardId + '.' + (item.orientation === 'upright' ? 'u' : 'r'); }).join(','),
      // 이별을 물었다는 사실이 받는 사람에게 드러나지 않도록 주제를 빼고 카드의 뜻만 담는다
      c: isBreakupReading(category) ? null : selectedCategory, b: isBreakupReading(category) ? null : linkSubChoice(), p: selectedPeriod, d: todayKey(), k: currentTarotSeed
    });
    shareButton.classList.remove('hidden');
  }

  function saveCurrentReading(draw) {
    if (!storage || sharedView) return;
    const entry = {
      date: new Date().toISOString(),
      mode: 'tarot',
      question: currentQuestion || undefined,
      category: selectedCategory,
      period: selectedPeriod,
      subChoice: selectedSubChoice,
      spreadType: String(selectedSpread),
      cards: draw.map(function (item) {
        return { name: item.card.name, orientation: item.orientation };
      })
    };
    currentEntryId = saveReading(storage, entry)[0].id;
  }

  const SITE_URL = 'https://nwb010118.github.io/tarot-reading/';
  function firstSentence(text) {
    const boundary = text.search(/[.!?](?:\s|$)/);
    return boundary < 0 ? text : text.slice(0, boundary + 1);
  }

  // 공유 글 본문은 핵심만: (카드 이름·관계 유형) + 고른 주제의 첫 문장 + 조언 한 문장 + 키워드. 전체 풀이는 링크로 본다.
  // 결과 화면에서 data-share로 표시한 문단만 쓴다. 건강·투자 안내문은 뜻이 달라지지 않게 줄이지 않는다.
  function buildShareSummary() {
    const textOf = function (el) { return el ? el.textContent.trim() : ''; };
    const pick = function (role) { return summaryEl.querySelector('[data-share="' + role + '"]'); };
    const heads = Array.prototype.map.call(summaryEl.querySelectorAll('[data-share="card"]'), textOf).join('\n');
    const sensitive = selectedMode === 'compatibility' ? null : getSensitiveReading(selectedCategory, selectedSubChoice, []);
    const main = sensitive || firstSentence(textOf(pick('main') || summaryEl.querySelector('.reading-lead')));
    const tip = firstSentence(textOf(pick('tip')));
    return [heads, main, tip ? '조언: ' + tip : '', textOf(pick('keywords'))].filter(Boolean).join('\n\n');
  }

  // 메신저 미리보기에서 링크가 잘리지 않도록 제목 바로 아래에 둔다
  function buildShareText(link) {
    return summaryEl.querySelector('h3').textContent.trim() + '\n' + link + '\n\n' + buildShareSummary();
  }

  function cardSpec(title, lead, images) {
    return { title: title, lead: lead, images: images, dateText: readingDay().replace(/-/g, '. '), siteText: SITE_URL.replace('https://', '') };
  }

  saveImageButton.addEventListener('click', function () {
    if (shareState) saveShareImage(shareState.file, saveImageButton);
  });

  shareButton.addEventListener('click', function () {
    if (!shareState) return;
    const link = shareState.params ? SITE_URL + buildShareHash(shareState.params) : SITE_URL;
    shareText(buildShareText(link), shareButton);
  });

  newReadingButton.addEventListener('click', function () {
    if (sharedView) {
      sharedView = false;
      readingDateOverride = null;
      variantOverride = null;
      sharedBanner.classList.add('hidden');
      newReadingButton.textContent = '새 리딩 시작';
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    }
    questionInput.value = '';
    currentQuestion = '';
    questionIntent = null;
    lastAppliedIntent = '';
    questionChip.classList.add('hidden');
    hideQuestionSuggest();
    questionSafety.classList.add('hidden');
    screenReading.classList.add('hidden');
    screenStart.classList.remove('hidden');
    categoryButtons.forEach(function (b) { b.classList.remove('selected'); });
    categoryButtons[0].classList.add('selected');
    selectedCategory = null;
    renderSubChoices();
    periodButtons.forEach(function (b) { b.classList.remove('selected'); });
    periodButtons[0].classList.add('selected');
    selectedPeriod = 'today';
    updatePeriodLock();
    zodiacButtons.forEach(function (b) { b.classList.remove('selected'); });
    zodiacButtons[0].classList.add('selected');
    selectedZodiac = 'aries';
    updateZodiacResult();
    birthYearInput.value = '';
    birthDateInput.value = '';
    selectedDdiNote = '';
    ddiResultEl.classList.add('hidden');
    selectedBirthYear = null;
    calendarTypeButtons.forEach(function (b) { b.classList.remove('selected'); });
    calendarTypeButtons[0].classList.add('selected');
    selectedCalendarType = 'solar';
    intercalationSelect.classList.add('hidden');
    intercalationCheckbox.checked = false;
    selectedIntercalation = false;
    sajuDateSolarGroup.classList.remove('hidden');
    sajuDateLunarGroup.classList.add('hidden');
    sajuDateInput.value = '';
    sajuLunarDateInput.value = '';
    sajuTimeInput.value = '';
    sajuTimeInput.disabled = false;
    sajuTimeSelect.sync();
    timeUnknownCheckbox.checked = false;
    selectedTimeUnknown = false;
    genderButtons.forEach(function (b) { b.classList.remove('selected'); });
    genderButtons[0].classList.add('selected');
    selectedGender = 'male';
    sajuErrorEl.classList.add('hidden');
    compatSubtypeButtons.forEach(function (b) { b.classList.remove('selected'); });
    compatSubtypeButtons[0].classList.add('selected');
    selectedCompatSubtype = 'zodiac';
    compatZodiacGroup.classList.remove('hidden');
    compatDdiGroup.classList.add('hidden');
    compatSajuGroup.classList.add('hidden');
    compatZodiac1Buttons.forEach(function (b) { b.classList.remove('selected'); });
    compatZodiac1Buttons[0].classList.add('selected');
    selectedCompatZodiac1 = 'aries';
    compatZodiac2Buttons.forEach(function (b) { b.classList.remove('selected'); });
    compatZodiac2Buttons[0].classList.add('selected');
    selectedCompatZodiac2 = 'aries';
    compatDdiYear1Input.value = '';
    compatDdiDate1Input.value = '';
    compatDdiDate2Input.value = '';
    compatDdiYear2Input.value = '';
    setCompatCalendar(1, 'solar');
    setCompatCalendar(2, 'solar');
    setCompatRelation('lover');
    compatTimeInputs.forEach(function (input, i) { input.value = ''; compatTimeSelects[i].sync(); });
    compatSajuDate1Input.value = '';
    compatSajuLunarDate1Input.value = '';
    compatSajuDate2Input.value = '';
    compatSajuLunarDate2Input.value = '';
    compatIntercalation1Checkbox.checked = false;
    compatIntercalation2Checkbox.checked = false;
    compatErrorEl.classList.add('hidden');
  });

  historyOpenButton.addEventListener('click', function () {
    renderHistory();
    historyModal.classList.remove('hidden');
  });

  function closeHistoryModal() {
    historyModal.classList.add('hidden');
  }

  historyCloseButton.addEventListener('click', closeHistoryModal);

  historyModal.addEventListener('click', function (event) {
    if (event.target === historyModal) closeHistoryModal();
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !historyModal.classList.contains('hidden')) {
      closeHistoryModal();
    }
  });

  clearHistoryButton.addEventListener('click', function () {
    if (!storage) return;
    clearHistory(storage);
    renderHistory();
  });

  const HISTORY_MODE_LABELS = { tarot: '타로', zodiac: '별자리', ddi: '띠운세', saju: '사주', compatibility: '궁합' };

  const PROMISE_STATUS_LABELS = { pending: '⏳ 확인 대기', done: '✓ 했어요', partial: '△ 조금 했어요', skipped: '✗ 못 했어요' };

  function renderHistoryPromise(entry) {
    if (!entry.promise) return '';
    return '<p class="history-promise">약속: ' + escapeHtml(entry.promise.text) +
      ' <span class="promise-status">' + (PROMISE_STATUS_LABELS[entry.promise.status] || '') + '</span></p>';
  }

  function renderHistory() {
    if (!storage) {
      historyList.innerHTML = '<p>이 브라우저에서는 기록 저장을 사용할 수 없습니다.</p>';
      return;
    }

    const history = getHistory(storage);

    if (history.length === 0) {
      historyList.innerHTML = '<p>저장된 기록이 없습니다.</p>';
      return;
    }

    historyList.innerHTML = history.map(function (entry, index) {
      let cardsText;
      if (entry.mode === 'zodiac') {
        cardsText = ZODIAC_LABELS[entry.zodiac] || '별자리';
      } else if (entry.mode === 'ddi') {
        cardsText = entry.birthYear ? entry.birthYear + '년생 ' + getDdiByYear(entry.birthYear).name_kr : '띠운세';
      } else if (entry.mode === 'saju') {
        cardsText = escapeHtml(entry.birthDate + ' ' + (entry.timeUnknown ? '(시간 모름)' : entry.birthTime) + ' · ' + entry.dayIlganName + ' 일간');
      } else if (entry.mode === 'compatibility') {
        cardsText = escapeHtml(entry.person1Label + ' × ' + entry.person2Label);
      } else {
        cardsText = entry.cards.map(function (c) {
          return c.name + '(' + (c.orientation === 'upright' ? '정' : '역') + ')';
        }).join(', ');
      }
      const date = new Date(entry.date);
      const dateText = date.toLocaleString('ko-KR', Object.assign(
        date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' },
        { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
      const periodLabel = entry.period && PERIOD_LABELS[entry.period] ? PERIOD_LABELS[entry.period] : '오늘';
      const categoryLabel = entry.category && CATEGORY_LABELS[entry.category] ? CATEGORY_LABELS[entry.category] : '오늘의 운세';
      const topicText = entry.mode === 'compatibility'
        ? escapeHtml(COMPAT_SUBTYPE_LABELS[entry.subtype] + ' · ' + entry.tierLabel)
        : escapeHtml(categoryLabel + ' · 실천 기간 ' + periodLabel);
      const modeLabel = HISTORY_MODE_LABELS[entry.mode] || '타로';

      return '<div class="history-item" data-mode="' + escapeHtml(entry.mode || 'tarot') + '">' +
        '<div class="history-head"><span class="history-mode">' + modeLabel + '</span>' +
        '<span class="history-date">' + escapeHtml(dateText) + '</span></div>' +
        '<p class="history-question">' + topicText + '</p>' +
        '<p class="history-cards">' + cardsText + '</p>' +
        (entry.mode === 'tarot' && entry.question ? '<p class="history-asked">질문: ' + escapeHtml(entry.question) + '</p>' : '') +
        renderHistoryPromise(entry) +
        '<button type="button" class="history-delete-button" data-index="' + index + '" aria-label="이 기록 삭제">삭제</button>' +
        '</div>';
    }).join('');

    historyList.querySelectorAll('.history-delete-button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        deleteReading(storage, Number(btn.dataset.index));
        renderHistory();
      });
    });
  }

  // 오늘의 한 장: 기기 ID와 날짜가 같으면 하루 종일 같은 카드가 나온다 (기록에는 저장하지 않음)
  function renderDailyCard(shared) {
    const body = document.getElementById('daily-card-body');
    if (!body) return;
    const day = shared ? shared.d : todayKey();
    const owner = shared ? shared.k : getDeviceId(storage);
    if (!shared) recordVisit(storage, day);
    const streak = shared ? 0 : getStreak(storage, day);
    const rng = createRng(['daily', owner, day]);
    const item = drawCards(deck, 1, rng)[0];
    const orientation = item.orientation;
    const label = orientation === 'upright' ? '정방향' : '역방향';
    activeRng = rng;
    const keywords = pickKeywords(item.card.keywords && item.card.keywords[orientation]);
    const advice = pickAdvice(item.card.advice && item.card.advice[orientation]);
    activeRng = Math.random;
    const slug = (typeof TAROT_SLUGS !== 'undefined') ? TAROT_SLUGS[item.card.cardId] : null;
    // 한 화면을 차지하지 않도록 이름·한 줄 조언만 보이고 나머지는 접어 둔다
    body.innerHTML =
      '<img class="daily-card-img' + (orientation === 'reversed' ? ' reversed' : '') + '" src="' + item.card.image + '" alt="' + escapeHtml(item.card.name) + '" width="64" height="110">' +
      '<div class="daily-card-text"><h3>' + escapeHtml(item.card.name) + ' <small>(' + label + ')</small></h3>' +
      '<p class="owner-intro">' + escapeHtml(getVoiceLine('daily', createRng(['voice-intro', 'daily', owner, day]))) + '</p>' +
      (advice ? '<p class="daily-advice">' + escapeHtml(advice) + '</p>' : '') +
      (streak >= 2 ? '<p class="streak">' + streak + '일 연속 방문 중이에요.</p>' : '') +
      '<details class="daily-more"><summary>키워드와 자세한 설명</summary>' +
      (keywords ? '<p>키워드: ' + escapeHtml(keywords.join(' · ')) + '</p>' : '') +
      (slug ? '<a class="card-detail-link" href="tarot/' + slug + '.html">이 카드 자세히 보기 →</a>' : '') +
      (shared ? '<p class="streak">친구가 공유한 오늘의 한 장이에요.</p>' : '<p class="editorial-meta">오늘 날짜와 이 기기를 기준으로 뽑았어요. 오늘은 계속 같은 카드이고, 내일이면 새 카드가 나옵니다.</p>') +
      '</details>' +
      '<div class="daily-actions"><button type="button" class="daily-share">공유하기</button>' +
      '<button type="button" class="daily-share daily-save">이미지 저장</button></div></div>';
    const dailyShare = body.querySelector('.daily-share');
    const dailySave = body.querySelector('.daily-save');
    const title = item.card.name + ' (' + label + ')';
    const lead = (keywords ? '키워드: ' + keywords.join(' · ') + '. ' : '') + (advice || '');
    const spec = cardSpec(title, lead, [{ src: item.card.image, reversed: orientation === 'reversed' }]);
    spec.dateText = day.replace(/-/g, '. ');
    const holder = prepareShareFile(spec);
    dailyShare.addEventListener('click', function () {
      const link = SITE_URL + buildShareHash({ kind: 'daily', k: owner, d: day });
      const text = '오늘의 한 장 · ' + title + '\n' + link + '\n\n' + lead;
      shareText(text, dailyShare);
    });
    dailySave.addEventListener('click', function () { saveShareImage(holder, dailySave); });
  }

  // 결과 화면의 실천 안내 아래에 "약속하기"를 붙인다 (저장소를 못 쓰거나 실천 안내가 없으면 생략)
  function setupPromiseBox() {
    if (!storage || !currentEntryId || sharedView) return;
    const plan = summaryEl.querySelector('.practice-plan');
    if (!plan) return;
    const entryId = currentEntryId;
    const period = selectedPeriod;
    const defaultText = getPracticePlan(period, selectedCategory).focus;
    const days = PROMISE_DUE_DAYS[period] || 1;
    const box = document.createElement('div');
    box.className = 'promise-box';
    box.innerHTML = '<button type="button" class="promise-open">이 실천을 약속할게요</button>';
    plan.appendChild(box);
    box.querySelector('.promise-open').addEventListener('click', function () {
      box.innerHTML = '<label for="promise-input">나의 한 줄 약속</label>' +
        '<input type="text" id="promise-input" maxlength="80">' +
        '<button type="button" class="promise-save">약속하기</button>';
      const input = box.querySelector('input');
      input.value = defaultText;
      input.focus();
      box.querySelector('.promise-save').addEventListener('click', function () {
        const text = input.value.trim() || defaultText;
        updateReading(storage, entryId, {
          promise: { text: text, status: 'pending', dueDate: dueDateFor(period, todayKey()), answeredAt: null }
        });
        box.innerHTML = '<p class="promise-done">약속했어요 ✓ ' + (days === 1 ? '내일 ' : days + '일 뒤에 ') + '어땠는지 물어볼게요.</p>';
        renderPromiseCheck();
      });
    });
  }

  // 홈 화면: 확인일이 지난 약속을 묻는다
  function renderPromiseCheck() {
    const el = document.getElementById('promise-check');
    if (!el) return;
    const due = storage ? getDueEntries(getHistory(storage), todayKey()) : [];
    if (!due.length) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('hidden');
    el.innerHTML = '<p class="eyebrow">약속 확인</p><h2>지난번 약속, 해봤나요?</h2>' +
      due.map(function (entry) {
        return '<div class="promise-item" data-id="' + escapeHtml(entry.id) + '">' +
          '<p class="promise-text">“' + escapeHtml(entry.promise.text) + '”</p>' +
          '<div class="promise-actions">' +
          '<button type="button" data-status="done">했어요</button>' +
          '<button type="button" data-status="partial">조금 했어요</button>' +
          '<button type="button" data-status="skipped">못 했어요</button>' +
          '</div></div>';
      }).join('');
    el.querySelectorAll('.promise-item').forEach(function (item) {
      item.querySelectorAll('button').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const entry = getHistory(storage).find(function (e) { return e.id === item.dataset.id; });
          if (!entry || !entry.promise) return;
          updateReading(storage, entry.id, {
            promise: Object.assign({}, entry.promise, { status: btn.dataset.status, answeredAt: todayKey() })
          });
          item.innerHTML = '<p class="promise-reply">' + escapeHtml(PROMISE_REPLIES[btn.dataset.status]) + '</p>';
        });
      });
    });
  }

  // 공유 링크로 들어온 경우: 검증을 통과한 값으로만 같은 결과를 읽기 전용으로 보여준다
  function buildShareContext() {
    const ddiKeys = new Set();
    DDI_DATA.forEach(function (d) { ddiKeys.add(d.key); });
    const cardIds = new Set();
    deck.forEach(function (c) { cardIds.add(c.cardId); });
    return {
      cardIds: cardIds, categories: CATEGORY_LABELS, subchoices: CATEGORY_SUBCHOICES, periods: PERIOD_LABELS,
      zodiacKeys: new Set(Object.keys(ZODIAC_LABELS)), ddiKeys: ddiKeys
    };
  }

  function showSharedReading(shared) {
    selectedCategory = shared.c || null;
    selectedSubChoice = shared.b || null;
    selectedPeriod = shared.p;
    readingDateOverride = shared.d;
    variantOverride = shared.v === undefined ? null : shared.v;
    sharedView = true;
    currentQuestion = '';
    questionIntent = null;
    questionTopic = null;
    sharedBanner.classList.remove('hidden');
    newReadingButton.textContent = '나도 운세 보기';
    screenStart.classList.add('hidden');
    screenReading.classList.remove('hidden');
    cardsContainer.innerHTML = '';
    if (shared.kind === 'zodiac') {
      selectedZodiac = shared.z;
      showZodiacSummary();
    } else if (shared.kind === 'ddi') {
      let year = 2000;
      while (getDdiByYear(year).key !== shared.a) year += 1;
      selectedBirthYear = year;
      showDdiSummary();
    } else {
      currentTarotSeed = shared.k;
      selectedSpread = shared.cards.length;
      flippedCount = 0;
      historySaved = false;
      const draw = shared.cards.map(function (c) {
        return { card: deck.find(function (d) { return d.cardId === c.cardId; }), orientation: c.orientation };
      });
      renderCards(draw);
      cardsContainer.querySelectorAll('.card').forEach(function (el) { el.click(); });
    }
  }

  renderPromiseCheck();
  const sharedReading = parseShareHash(location.hash, buildShareContext());
  if (sharedReading && sharedReading.kind === 'daily') {
    renderDailyCard(sharedReading);
    document.getElementById('daily-card').scrollIntoView();
  } else {
    renderDailyCard();
    if (sharedReading && sharedReading.kind === 'tarot' && sharedReading.c) loadTarotFull().then(function () { showSharedReading(sharedReading); });
    else if (sharedReading) showSharedReading(sharedReading);
  }
})();
