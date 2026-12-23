// 사주표: 여덟 글자 사이의 관계와 신살을 찾고, 색 칸과 해석이 있는 표를 그린다.
// 간지·십성·12운성 같은 기본 계산은 js/saju-calc.js를 그대로 쓴다. 신살은 이름 풀이로만 쓰고 길흉을 판정하지 않는다.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./saju-calc.js'), require('../data/saju-chart-text.js').SAJU_CHART_TEXT, require('../data/saju-guide-text.js').SAJU_GUIDE_TEXT);
  else root.SajuChart = factory({
    CHEONGAN: CHEONGAN, JIJI: JIJI, JIJI_ELEMENT: JIJI_ELEMENT, getStemElement: getStemElement, getSipsin: getSipsin, getJijanggan: getJijanggan,
    getTwelveLifeStage: getTwelveLifeStage, getNapjeong: getNapjeong, getGanjiIndex: getGanjiIndex, getElementCounts: getElementCounts, findSolarTermMoment: findSolarTermMoment
  }, SAJU_CHART_TEXT, SAJU_GUIDE_TEXT);
})(typeof self !== 'undefined' ? self : this, function (calc, text, guide) {
  const HANJA_STEM = '甲乙丙丁戊己庚辛壬癸';
  const HANJA_BRANCH = '子丑寅卯辰巳午未申酉戌亥';
  const ELEMENT_CLASS = { 목: 'el-wood', 화: 'el-fire', 토: 'el-earth', 금: 'el-metal', 수: 'el-water' };
  const ELEMENT_PLAIN = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
  const ELEMENTS = ['목', '화', '토', '금', '수'];
  const SIPSIN_GROUP = { 비견: '비겁', 겁재: '비겁', 식신: '식상', 상관: '식상', 편재: '재성', 정재: '재성', 편관: '관성', 정관: '관성', 편인: '인성', 정인: '인성' };
  const SEATS = ['hour', 'day', 'month', 'year'];
  const SEAT_AGE = ['year', 'month', 'day', 'hour'];
  const SEAT_SHORT = { hour: '시간', day: '날', month: '달', year: '해' };

  // 지장간 전체와 월령(절기부터 며칠째인지에 따라 힘을 쓰는 글자) 날수
  const JIJANGGAN = [
    [[8, 10], [9, 20]], [[9, 9], [7, 3], [5, 18]], [[4, 7], [2, 7], [0, 16]], [[0, 10], [1, 20]],
    [[1, 9], [9, 3], [4, 18]], [[4, 7], [6, 7], [2, 16]], [[2, 10], [5, 9], [3, 11]], [[3, 9], [1, 3], [5, 18]],
    [[4, 7], [8, 7], [6, 16]], [[6, 10], [7, 20]], [[7, 9], [3, 3], [4, 18]], [[4, 7], [0, 7], [8, 16]]
  ];

  const TWELVE_SINSAL = ['겁살', '재살', '천살', '지살', '년살', '월살', '망신살', '장성살', '반안살', '역마살', '육해살', '화개살'];
  // 일간(갑~계)마다 해당하는 지지
  const BY_DAY_STEM = {
    천을귀인: ['丑未', '子申', '亥酉', '亥酉', '丑未', '子申', '丑未', '寅午', '卯巳', '卯巳'],
    건록: ['寅', '卯', '巳', '午', '巳', '午', '申', '酉', '亥', '子'],
    암록: ['亥', '戌', '申', '未', '申', '未', '巳', '辰', '寅', '丑'],
    금여: ['辰', '巳', '未', '申', '未', '申', '戌', '亥', '丑', '寅'],
    천주귀인: ['巳', '午', '巳', '午', '申', '酉', '亥', '子', '寅', '卯'],
    문곡귀인: ['亥', '子', '寅', '卯', '寅', '卯', '巳', '午', '申', '酉'],
    관귀학관: ['巳', '巳', '申', '申', '亥', '亥', '寅', '寅', '申', '申'],
    문창귀인: ['巳', '午', '申', '酉', '申', '酉', '亥', '子', '寅', '卯'],
    학당귀인: ['亥', '午', '寅', '酉', '寅', '酉', '巳', '子', '申', '卯'],
    태극귀인: ['子午', '子午', '卯酉', '卯酉', '辰戌丑未', '辰戌丑未', '寅亥', '寅亥', '巳申', '巳申'],
    복성귀인: ['寅', '丑', '子', '酉', '申', '未', '午', '巳', '辰', '卯'],
    천복귀인: ['酉', '申', '子', '亥', '卯', '寅', '午', '巳', '午', '巳'],
    양인살: ['卯', '', '午', '', '午', '', '酉', '', '子', ''],
    비인살: ['酉', '', '子', '', '子', '', '卯', '', '午', ''],
    낙정관살: ['巳', '子', '申', '戌', '卯', '巳', '子', '申', '戌', '卯'],
    홍염살: ['午', '申', '寅', '未', '辰', '辰', '戌', '酉', '子', '申']
  };
  // 월지(자~해)마다 해당하는 글자
  const CHEONDEOK = '巳庚丁申壬辛亥甲癸寅丙乙';
  const WOLDEOK = '壬庚丙甲壬庚丙甲壬庚丙甲';
  const CHEONDEOK_HAP = '申乙壬巳丁丙寅己戊亥辛庚';
  const WOLDEOK_HAP = '丁乙辛己丁乙辛己丁乙辛己';
  const WOLGONG = '丙甲壬庚丙甲壬庚丙甲壬庚';
  const HWANGEUN = '申未戌丑寅巳酉卯子午亥辰'; // 날과 시간에서만 본다
  const CHEONUI = '亥子丑寅卯辰巳午未申酉戌'; // 태어난 달의 바로 앞 글자
  const GEUPGAK = ['丑辰', '丑辰', '亥子', '亥子', '亥子', '卯未', '卯未', '卯未', '寅戌', '寅戌', '寅戌', '丑辰'];
  // 연지(자~해)마다 해당하는 지지
  const BY_YEAR_BRANCH = {
    홍란성: '卯寅丑子亥戌酉申未午巳辰',
    천희성: '酉申未午巳辰卯寅丑子亥戌',
    고신살: '寅寅巳巳巳申申申亥亥亥寅',
    과숙살: '戌戌丑丑丑辰辰辰未未未戌'
  };
  // 태어난 날의 두 글자로 정해지는 이름
  const BY_DAY_PILLAR = {
    고란살: ['甲寅', '乙巳', '丁巳', '戊申', '辛亥'],
    음양차착살: ['丙子', '丁丑', '戊寅', '辛卯', '壬辰', '癸巳', '丙午', '丁未', '戊申', '辛酉', '壬戌', '癸亥'],
    효신살: ['甲子', '乙亥', '丙寅', '丁卯', '戊午', '己巳', '庚辰', '庚戌', '辛丑', '辛未', '壬申', '癸酉']
  };
  const NET = '戌亥 辰巳'; // 천라지망
  const BAEKHO = ['甲辰', '乙未', '丙戌', '丁丑', '戊辰', '壬戌', '癸丑'];
  const GOEGANG = ['庚辰', '庚戌', '壬辰', '壬戌', '戊戌'];
  const NEEDLE = '甲辛卯午申';
  const NOBLE_ORDER = ['천을귀인', '천덕귀인', '월덕귀인', '천덕합', '월덕합', '월공', '문창귀인', '문곡귀인', '학당귀인', '관귀학관', '태극귀인', '복성귀인', '천복귀인', '천주귀인', '건록', '암록', '금여', '황은대사', '천의성', '홍란성', '천희성'];
  const TRAIT_ORDER = ['양인살', '비인살', '홍염살', '현침살', '백호대살', '괴강살', '귀문관살', '원진살', '고신살', '과숙살', '고란살', '음양차착살', '효신살', '낙정관살', '급각살', '천라지망', '공망'];
  const SPECIAL_ORDER = NOBLE_ORDER.concat(TRAIT_ORDER);

  const SAMHAP = ['申子辰', '巳酉丑', '寅午戌', '亥卯未'];
  const BANGHAP = ['寅卯辰', '巳午未', '申酉戌', '亥子丑'];
  const PAIRS = {
    육합: '子丑 寅亥 卯戌 辰酉 巳申 午未', 충: '子午 丑未 寅申 卯酉 辰戌 巳亥', 형: '寅巳 巳申 寅申 丑戌 戌未 丑未 子卯 辰辰 午午 酉酉 亥亥',
    원진: '子未 丑午 寅酉 卯申 辰亥 巳戌', 귀문: '子酉 丑午 寅未 卯申 辰亥 巳戌', 해: '子未 丑午 寅巳 卯辰 申亥 酉戌', 파: '子酉 丑辰 寅亥 卯午 巳申 未戌'
  };
  // 한 쌍에 이름이 여럿이면 앞의 것으로 해석한다
  const RELATION_ORDER = ['천간충', '천간합', '삼합', '충', '육합', '반합', '형', '원진', '귀문', '해', '파', '방합'];

  function mod(n, m) { return ((n % m) + m) % m; }
  function hanja(p) { return HANJA_STEM[p.stemIdx] + HANJA_BRANCH[p.branchIdx]; }
  function seatsOf(saju) { return SEATS.filter(function (s) { return saju[s]; }); }
  function branchSipsin(dayStem, branchIdx) { return calc.getSipsin(dayStem, calc.getJijanggan(branchIdx)); }

  // 기준 지지가 속한 삼합의 첫 글자 바로 앞에서 겁살이 시작된다 (사유축이면 인부터)
  function twelveSinsal(baseBranch, branchIdx) {
    const start = { 0: 5, 1: 2, 2: 11, 3: 8 }[baseBranch % 4];
    return TWELVE_SINSAL[mod(branchIdx - start, 12)];
  }

  function gongmang(pillar) {
    const first = calc.getGanjiIndex(pillar.stemIdx, pillar.branchIdx);
    const base = first - (first % 10);
    return [mod(base + 10, 12), mod(base + 11, 12)];
  }

  // 귀인·살. 자리(seat)를 비우면 대운·세운·월운처럼 밖에서 온 간지로 보고, 태어난 날과 해로 정해지는 이름만 찾는다
  function specialSinsal(saju, pillar, seat) {
    const names = [];
    const branch = HANJA_BRANCH[pillar.branchIdx];
    const letters = hanja(pillar);
    Object.keys(BY_DAY_STEM).forEach(function (name) {
      if (BY_DAY_STEM[name][saju.day.stemIdx].indexOf(branch) !== -1) names.push(name);
    });
    Object.keys(BY_YEAR_BRANCH).forEach(function (name) {
      if (seat !== 'year' && BY_YEAR_BRANCH[name][saju.year.branchIdx] === branch) names.push(name);
    });
    const month = saju.month.branchIdx;
    if (letters.indexOf(CHEONDEOK[month]) !== -1) names.push('천덕귀인');
    if (letters.indexOf(WOLDEOK[month]) !== -1) names.push('월덕귀인');
    if (NEEDLE.indexOf(letters[0]) !== -1 || NEEDLE.indexOf(letters[1]) !== -1) names.push('현침살');
    if (BAEKHO.indexOf(letters) !== -1) names.push('백호대살');
    if ((seat !== 'day' && gongmang(saju.day).indexOf(pillar.branchIdx) !== -1) ||
      (seat !== 'year' && gongmang(saju.year).indexOf(pillar.branchIdx) !== -1)) names.push('공망');
    if (seat) {
      if (letters.indexOf(CHEONDEOK_HAP[month]) !== -1) names.push('천덕합');
      if (letters.indexOf(WOLDEOK_HAP[month]) !== -1) names.push('월덕합');
      if (letters.indexOf(WOLGONG[month]) !== -1) names.push('월공');
      if ((seat === 'day' || seat === 'hour') && HWANGEUN[month] === branch) names.push('황은대사');
      if (seat !== 'month' && CHEONUI[month] === branch) names.push('천의성');
      if (seat !== 'month' && GEUPGAK[month].indexOf(branch) !== -1) names.push('급각살');
      const others = seatsOf(saju).filter(function (s) { return s !== seat; }).map(function (s) { return HANJA_BRANCH[saju[s].branchIdx]; });
      [['귀문관살', PAIRS.귀문], ['원진살', PAIRS.원진], ['천라지망', NET]].forEach(function (rule) {
        if (others.some(function (b) { return pairIn(rule[1], branch, b); })) names.push(rule[0]);
      });
    }
    if (seat === 'day') {
      if (GOEGANG.indexOf(letters) !== -1) names.push('괴강살');
      Object.keys(BY_DAY_PILLAR).forEach(function (name) { if (BY_DAY_PILLAR[name].indexOf(letters) !== -1) names.push(name); });
    }
    return names.sort(function (a, b) { return SPECIAL_ORDER.indexOf(a) - SPECIAL_ORDER.indexOf(b); });
  }

  function pairName(a, b) { return SEAT_AGE.indexOf(a) < SEAT_AGE.indexOf(b) ? a + '-' + b : b + '-' + a; }
  function pairIn(list, x, y) { return list.split(' ').some(function (p) { return p === x + y || p === y + x; }); }
  function hasPair(type, x, y) { return pairIn(PAIRS[type], x, y); }

  // [{ letters, seats: [[자리, 자리], ...], types }] 같은 글자 쌍은 한 줄로 묶는다
  function findRelations(saju) {
    const seats = SEAT_AGE.filter(function (s) { return saju[s]; });
    const rows = {};
    const add = function (letters, elements, pair, types) {
      if (!types.length) return;
      if (!rows[letters]) rows[letters] = { letters: letters, elements: elements, seats: [], types: types };
      rows[letters].seats.push(pair);
    };
    const branches = seats.map(function (s) { return HANJA_BRANCH[saju[s].branchIdx]; });
    const full = SAMHAP.concat(BANGHAP).filter(function (set) { return set.split('').every(function (c) { return branches.indexOf(c) !== -1; }); });
    full.forEach(function (set) {
      add(set, set.split('').map(function (c) { return calc.JIJI_ELEMENT[HANJA_BRANCH.indexOf(c)]; }),
        seats.filter(function (s, i) { return set.indexOf(branches[i]) !== -1; }), [SAMHAP.indexOf(set) !== -1 ? '삼합' : '방합']);
    });
    for (let i = 0; i < seats.length; i += 1) {
      for (let j = i + 1; j < seats.length; j += 1) {
        const a = saju[seats[i]];
        const b = saju[seats[j]];
        const pair = [seats[i], seats[j]];
        const stems = [a.stemIdx, b.stemIdx].sort(function (x, y) { return x - y; });
        const gap = stems[1] - stems[0];
        add(HANJA_STEM[stems[0]] + HANJA_STEM[stems[1]], stems.map(calc.getStemElement), pair,
          gap === 5 ? ['천간합'] : (gap === 6 ? ['천간충'] : []));
        const x = HANJA_BRANCH[a.branchIdx];
        const y = HANJA_BRANCH[b.branchIdx];
        const inSet = function (sets) { return x !== y && sets.some(function (s) { return full.indexOf(s) === -1 && s.indexOf(x) !== -1 && s.indexOf(y) !== -1; }); };
        const types = Object.keys(PAIRS).filter(function (t) { return hasPair(t, x, y); });
        if (inSet(SAMHAP) && ('子午卯酉'.indexOf(x) !== -1 || '子午卯酉'.indexOf(y) !== -1)) types.push('반합');
        if (inSet(BANGHAP)) types.push('방합');
        const letters = a.branchIdx <= b.branchIdx ? x + y : y + x;
        add(letters, letters.split('').map(function (c) { return calc.JIJI_ELEMENT[HANJA_BRANCH.indexOf(c)]; }), pair, types);
      }
    }
    return Object.keys(rows).map(function (k) {
      const r = rows[k];
      r.types.sort(function (p, q) { return RELATION_ORDER.indexOf(p) - RELATION_ORDER.indexOf(q); });
      return r;
    }).sort(function (p, q) { return RELATION_ORDER.indexOf(p.types[0]) - RELATION_ORDER.indexOf(q.types[0]); });
  }

  // 태어난 때가 절기에서 며칠째인지로 월지 속에서 힘을 쓰는 천간을 고른다
  function monthRuler(saju) {
    const start = calc.findSolarTermMoment(saju.instant, mod(315 + saju.monthOffset * 30, 360));
    let days = (saju.instant.getTime() - start.getTime()) / 86400000;
    const list = JIJANGGAN[saju.month.branchIdx];
    for (let i = 0; i < list.length; i += 1) {
      if (days < list[i][1] || i === list.length - 1) return list[i][0];
      days -= list[i][1];
    }
    return list[list.length - 1][0];
  }

  // ---- 화면 ----
  function tile(char, name, element, cls) {
    return '<span class="' + cls + ' ' + ELEMENT_CLASS[element] + '">' + char + (name ? '<small>' + name + '</small>' : '') + '</span>';
  }
  function stemTile(idx, cls, named) { return tile(HANJA_STEM[idx], named ? calc.CHEONGAN[idx] : '', calc.getStemElement(idx), cls); }
  function branchTile(idx, cls, named) { return tile(HANJA_BRANCH[idx], named ? calc.JIJI[idx] : '', calc.JIJI_ELEMENT[idx], cls); }
  function label(sipsin) { return text.plain[sipsin] + ' · ' + sipsin; }
  function para(body, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + body + '</p>'; }
  function terms(rows) { return '<dl class="sc-terms">' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>'; }
  function hasFinal(word) { return (word.charCodeAt(word.length - 1) - 0xAC00) % 28 !== 0; }
  function josa(word, withFinal, without) { return word + (hasFinal(word) ? withFinal : without); }

  // 왜 그런 십성 이름이 붙었는지 나와 그 글자의 기운으로 설명한다
  function whyTenGod(dayStem, element, sipsin) {
    const me = calc.getStemElement(dayStem);
    const group = SIPSIN_GROUP[sipsin];
    if (group === '비겁') return '나도 ' + ELEMENT_PLAIN[me] + ', 이 글자도 ' + josa(ELEMENT_PLAIN[element], '이라서 ', '라서 ') + guide.bond[group] + '.';
    const like = { 식상: guide.feeds[me], 인성: guide.feeds[element], 재성: guide.tames[me], 관성: guide.tames[element] }[group];
    return '나는 ' + ELEMENT_PLAIN[me] + ', 이 글자는 ' + ELEMENT_PLAIN[element] + '입니다. ' + like + ' ' + guide.bond[group] + '.';
  }

  // 한 기둥을 자리의 뜻 → 위 글자 → 아래 글자 → 힘의 단계 순서로 푼다
  function seatReading(saju, seat) {
    const day = saju.day.stemIdx;
    const p = saju[seat];
    const below = branchSipsin(day, p.branchIdx);
    const above = seat === 'day' ? null : calc.getSipsin(day, p.stemIdx);
    const stage = calc.getTwelveLifeStage(day, p.branchIdx);
    const part = function (role, name, bodies) { return '<div class="sc-part"><span class="sc-role">' + role + '</span><b>' + name + '</b>' + bodies.map(function (b) { return para(b); }).join('') + '</div>'; };
    const stemName = HANJA_STEM[p.stemIdx] + ' ' + calc.CHEONGAN[p.stemIdx];
    const branchName = HANJA_BRANCH[p.branchIdx] + ' ' + calc.JIJI[p.branchIdx];
    const same = above === below;
    const reading = seat === 'day' ? text.dayBranch[below] : text.seatSipsin[seat][below];
    return '<b class="sc-title">' + text.seat[seat].title + '</b>' + para(guide.seatAbout[seat]) +
      (seat === 'day' ? part('위 글자', stemName + ' · 나', [text.ilgan[day]])
        : part('위 글자', stemName + '(' + text.image[p.stemIdx] + ') · ' + label(above), [whyTenGod(day, calc.getStemElement(p.stemIdx), above) + ' ' + guide.tenGod[above], text.seatSipsin[seat][above]])) +
      part('아래 글자', branchName + ' · ' + label(below), [guide.branch[p.branchIdx]].concat(
        same ? ['위 글자와 같은 ' + josa(below, '이라', '라') + ' 위에서 읽은 뜻이 더 또렷합니다.'] : [whyTenGod(day, calc.JIJI_ELEMENT[p.branchIdx], below) + ' ' + guide.tenGod[below], reading])) +
      part('힘의 단계(12운성)', stage, [guide.stage[stage]]) + para(guide.stageAbout, 'sc-meta');
  }

  // 사주를 처음 보는 사람이 표를 읽기 전에 알아 둘 것
  function renderIntro() {
    return '<details class="sc-fold sc-intro"><summary>사주가 처음이라면 먼저 읽어 보세요</summary>' + terms(guide.steps) + para(guide.stepsNote, 'sc-sub') + '</details>';
  }

  // 본문에 나온 어려운 말만 골라 뜻을 붙인다
  function renderTerms(html) {
    const rows = guide.terms.filter(function (t) { return html.indexOf(t[0]) !== -1; });
    if (!rows.length) return '';
    return '<details class="sc-fold"><summary>위 글에 나온 어려운 말 풀이 <span>' + rows.length + '개</span></summary>' +
      terms(rows.map(function (t) { return [t[0] === '의 결' ? '결' : t[0], t[1]]; })) + '</details>';
  }

  function mostGroups(saju) {
    const counts = {};
    seatsOf(saju).forEach(function (s) {
      if (s !== 'day') add(calc.getSipsin(saju.day.stemIdx, saju[s].stemIdx));
      add(branchSipsin(saju.day.stemIdx, saju[s].branchIdx));
    });
    function add(name) { const g = SIPSIN_GROUP[name]; counts[g] = (counts[g] || 0) + 1; }
    const max = Math.max.apply(null, Object.keys(counts).map(function (g) { return counts[g]; }));
    return Object.keys(text.most).filter(function (g) { return counts[g] === max; }).slice(0, 2);
  }

  function renderChart(saju) {
    const day = saju.day.stemIdx;
    const seats = seatsOf(saju);
    const counts = calc.getElementCounts(saju);
    const columns = seats.map(function (s) {
      const p = saju[s];
      const on = s === 'day';
      return '<button type="button" class="sc-col' + (on ? ' me' : '') + '" data-pick="' + s + '" aria-pressed="' + on + '">' +
        '<span class="sc-seat">' + text.seat[s].label + '</span>' + stemTile(p.stemIdx, 'sc-tile', true) +
        '<span class="sc-ten">' + (on ? '나' : calc.getSipsin(day, p.stemIdx)) + '</span>' + branchTile(p.branchIdx, 'sc-tile', true) +
        '<span class="sc-ten">' + branchSipsin(day, p.branchIdx) + '</span></button>';
    }).join('');
    const present = ELEMENTS.filter(function (el) { return counts[el]; });
    const missing = ELEMENTS.filter(function (el) { return !counts[el]; });
    return '<section class="saju-chart sc-board"><h4>내 여덟 글자</h4><p class="sc-sub">' +
      (saju.hour ? '기둥을 누르면 설명이 바뀝니다. ‘날 · 나’에서 시작해 읽어 보세요.' : '태어난 시간을 몰라 여섯 글자로 읽습니다. 기둥을 누르면 설명이 바뀝니다.') + '</p>' +
      '<div class="sc-group" data-group><div class="sc-chart n' + seats.length + '">' + columns + '</div><div class="sc-read" aria-live="polite">' +
      seats.map(function (s) { return '<div data-panel="' + s + '"' + (s === 'day' ? '' : ' hidden') + '>' + seatReading(saju, s) + '</div>'; }).join('') + '</div></div>' +
      '<p class="sc-lead">' + text.season[saju.month.branchIdx] + ' 태어난 ' + text.image[day] + '입니다.</p>' +
      mostGroups(saju).map(function (g) { return '<p>' + text.most[g] + '</p>'; }).join('') +
      '<div class="sc-bar" role="img" aria-label="오행 ' + ELEMENTS.map(function (el) { return ELEMENT_PLAIN[el] + ' ' + counts[el] + '개'; }).join(', ') + '">' +
      present.map(function (el) { return '<span class="' + ELEMENT_CLASS[el] + '" style="flex:' + counts[el] + '">' + ELEMENT_PLAIN[el] + ' ' + counts[el] + '</span>'; }).join('') + '</div>' +
      para(guide.elementAbout + (missing.length ? '' : ' ' + text.noMissing), 'sc-sub') + '<ul class="sc-elements">' +
      ELEMENTS.map(function (el) {
        const n = counts[el];
        return '<li><span class="sc-el ' + ELEMENT_CLASS[el] + '">' + ELEMENT_PLAIN[el] + ' ' + n + '</span><p>' + guide.element[el].about + ' ' +
          (n === 0 ? text.missing[el] : n >= 3 ? guide.element[el].many : guide.element[el].some) + '</p></li>';
      }).join('') + '</ul></section>';
  }

  function renderRelations(saju) {
    const rows = findRelations(saju);
    const told = {};
    const explained = {};
    if (!rows.length) return '<section class="saju-chart"><h4>글자끼리의 사이</h4><p class="sc-sub">' + guide.relationAbout + '</p><p>' + text.noRelation + '</p></section>';
    return '<details class="saju-chart sc-big"><summary>글자끼리의 사이 <span>' + rows.length + '쌍</span></summary><p class="sc-sub">' + guide.relationAbout + ' 부딪히는 글자는 나쁜 징조가 아니라, 두 마음이 함께 있는 자리입니다.</p><ul class="sc-rel">' +
      rows.map(function (r) {
        // 나(날)와 이어진 쌍을 먼저 읽는다
        const main = r.seats.find(function (p) { return p.indexOf('day') !== -1; }) || r.seats[0];
        const type = r.types[0];
        // 같은 관계가 또 나오면 조언은 되풀이하지 않는다
        const body = told[type] ? text.relation[type][1].split('. ')[0] + '.' : text.relation[type][1];
        const what = r.types.filter(function (t) { return !explained[t]; }).map(function (t) { explained[t] = true; return para('<b>' + t + '</b> ' + guide.relationWhat[t], 'sc-what'); }).join('');
        told[type] = true;
        const where = r.seats.map(function (p) { return p.map(function (s) { return SEAT_SHORT[s]; }).join('·'); }).join(', ');
        return '<li><span class="sc-pair">' + r.letters.split('').map(function (c, i) { return tile(c, '', r.elements[i], 'sc-mini'); }).join('') + '</span>' +
          '<div><b>' + text.relation[type][0] + '<small>' + r.types.join(', ') + ' · ' + where + '</small></b>' + what + '<p>' +
          body.replace('{pair}', text.pair[pairName(main[0], main[1])]) + '</p></div></li>';
      }).join('') + '</ul></details>';
  }

  // 이름마다 어느 자리에 있는지 모은다. 12신살은 태어난 해를 기준으로 한다.
  // [{ name, seats, basis }] basis는 12신살이 해 기준인지 날 기준인지 나눠 담는다
  function collectSinsal(saju) {
    const found = [];
    const put = function (name, seat, base) {
      let row = found.find(function (r) { return r.name === name; });
      if (!row) { row = { name: name, seats: [], basis: {} }; found.push(row); }
      if (row.seats.indexOf(seat) === -1) row.seats.push(seat);
      if (base) (row.basis[base] = row.basis[base] || []).push(seat);
    };
    seatsOf(saju).forEach(function (s) { specialSinsal(saju, saju[s], s).forEach(function (n) { put(n, s); }); });
    ['year', 'day'].forEach(function (base) {
      seatsOf(saju).forEach(function (s) { put(twelveSinsal(saju[base].branchIdx, saju[s].branchIdx), s, base); });
    });
    const order = SPECIAL_ORDER.concat(TWELVE_SINSAL);
    return found.sort(function (a, b) { return order.indexOf(a.name) - order.indexOf(b.name); });
  }

  function seatNames(seats) { return seats.map(function (s) { return SEAT_SHORT[s]; }).join('·'); }

  function renderSinsal(saju) {
    const all = collectSinsal(saju);
    const group = function (title, about, order) {
      const rows = all.filter(function (r) { return order.indexOf(r.name) !== -1; });
      if (!rows.length) return '';
      return '<details class="sc-fold"><summary>' + title + ' <span>' + rows.length + '개 · ' + rows.map(function (r) { return r.name; }).join(', ') + '</span></summary>' + para(about, 'sc-sub') + '<dl class="sc-sinsal">' + rows.map(function (r) {
        const where = Object.keys(r.basis).length
          ? ['year', 'day'].filter(function (b) { return r.basis[b]; }).map(function (b) { return SEAT_SHORT[b] + ' 기준 ' + seatNames(r.basis[b]); }).join(', ')
          : seatNames(r.seats);
        return '<div><dt>' + (r.name === '년살' ? '년살(도화살)' : r.name) + '<small>' + where + '</small></dt><dd><span class="sc-name">이름 뜻: ' + guide.sinsal[r.name][0] + '</span>' + guide.sinsal[r.name][1] + ' ' + text.sinsal[r.name] + '</dd></div>';
      }).join('') + '</dl></details>';
    };
    return '<section class="saju-chart sc-names"><h4>내 신살</h4><p class="sc-sub">옛사람이 글자의 짝에 붙인 별명입니다. 이름이 무서워도 사고나 불운을 뜻하지 않고, 많다고 더 좋거나 나쁘지도 않습니다. 제목을 누르면 뜻이 나옵니다. ' + guide.sinsalSeat + '</p>' +
      group('도움과 재주의 이름', guide.sinsalGroup.noble, NOBLE_ORDER) + group('성격과 습관의 이름', guide.sinsalGroup.trait, TRAIT_ORDER) + group('움직임을 보는 12신살', guide.sinsalGroup.twelve, TWELVE_SINSAL) + '</section>';
  }

  // items: [{ stemIdx, branchIdx, label, title, current }]
  function renderFlow(kind, heading, sub, items, saju) {
    const day = saju.day.stemIdx;
    const found = items.findIndex(function (x) { return x.current; });
    const selected = found === -1 ? 0 : found;
    // 지금의 10년만 펼쳐 두고, 해마다·달마다는 눌러서 본다
    const fold = kind !== 'daeun';
    return (fold ? '<details class="saju-chart sc-big sc-' + kind + '"><summary>' + heading + ' <span>지금 ' + (found === -1 ? '' : items[found].label) + '</span></summary><p>' : '<section class="saju-chart sc-daeun"><h4>' + heading + '</h4><p>') + guide.flowAbout[kind] + '</p><p class="sc-sub">' + sub + '</p><div class="sc-group" data-group><div class="sc-flow" data-flow="' + kind + '">' +
      items.map(function (x, i) {
        return '<button type="button" class="sc-step' + (x.current ? ' current' : '') + '" data-pick="' + i + '" aria-pressed="' + (i === selected) + '"><span>' + x.label + '</span>' +
          '<span class="sc-duo">' + stemTile(x.stemIdx, 'sc-half') + branchTile(x.branchIdx, 'sc-half') + '</span><span>' + (x.current ? '<em>지금</em>' : calc.getSipsin(day, x.stemIdx)) + '</span></button>';
      }).join('') + '</div><div class="sc-read" aria-live="polite">' +
      items.map(function (x, i) {
        const above = calc.getSipsin(day, x.stemIdx);
        const below = branchSipsin(day, x.branchIdx);
        const clash = mod(x.branchIdx - saju.day.branchIdx, 12) === 6;
        const names = [twelveSinsal(saju.year.branchIdx, x.branchIdx)].concat(specialSinsal(saju, x));
        const group = SIPSIN_GROUP[above];
        const child = kind === 'daeun' ? x.startAge < 15 : x.age < 15;
        const elder = kind === 'daeun' && x.startAge >= 65;
        const stage = calc.getTwelveLifeStage(day, x.branchIdx);
        const main = child ? guide.child[group] : text.flow[kind][above] + ' ' +
          (above === below ? '위아래 글자가 같은 뜻이라 이 주제가 더 또렷합니다.' : kind === 'daeun' ? guide.below[below] : '바탕에는 ‘' + text.plain[below] + '’도 함께 놓입니다.');
        const areas = child || !guide.area[kind] ? '' : elder ? para(guide.elder[group])
          : terms(guide.area[kind][above].map(function (t, n) { return [guide.areaLabel[n], t]; })) + para(guide.areaNote, 'sc-meta');
        const words = [
          [calc.CHEONGAN[x.stemIdx] + calc.JIJI[x.branchIdx], '이때 들어오는 두 글자의 이름입니다. ' + (calc.getStemElement(x.stemIdx) === calc.JIJI_ELEMENT[x.branchIdx] ? '위아래 글자가 모두 ' : '위 글자는 ' + ELEMENT_PLAIN[calc.getStemElement(x.stemIdx)] + ', 아래 글자는 ') + ELEMENT_PLAIN[calc.JIJI_ELEMENT[x.branchIdx]] + '입니다.'],
          [above, whyTenGod(day, calc.getStemElement(x.stemIdx), above) + ' ' + guide.tenGod[above]]
        ].concat(above === below ? [] : [[below, whyTenGod(day, calc.JIJI_ELEMENT[x.branchIdx], below) + ' ' + guide.tenGod[below]]],
          [['12운성 ' + stage, guide.stage[stage]]], names.map(function (n) { return [n, '이름 뜻은 ‘' + guide.sinsal[n][0] + '’입니다. ' + text.sinsal[n]]; }));
        return '<div data-panel="' + i + '"' + (i === selected ? '' : ' hidden') + '><b class="sc-title">' + x.title + ' · ' + text.plain[above] + '</b>' + para(main) +
          (clash ? para('내 날의 아래 글자와 마주 보는 때라, 생활을 바꿀 일은 서두르지 않는 편이 좋습니다.') : '') + areas +
          '<details class="sc-fold sc-why"><summary>왜 이렇게 풀이했나요?</summary>' + terms(words) + '</details></div>';
      }).join('') + '</div></div>' + (fold ? '</details>' : '</section>');
  }
  function renderNoTime() { return '<section class="saju-chart"><h4>앞으로의 흐름</h4>' + para(guide.noTime) + '</section>'; }

  function renderDetails(saju) {
    const day = saju.day.stemIdx;
    const seats = seatsOf(saju);
    const row = function (name, fn) { return '<tr><th scope="row">' + name + '</th>' + seats.map(function (s) { return '<td>' + fn(saju[s], s) + '</td>'; }).join('') + '</tr>'; };
    const names = function (list) { return list.map(function (b) { return calc.JIJI[b]; }).join('·'); };
    return '<details class="fortune-tables sc-details"><summary>만세력 자세한 표 보기</summary><p class="sc-sub">위에서 풀어 드린 내용을 전문가가 쓰는 표로 모았습니다. 줄 이름의 뜻은 표 아래에 있습니다.</p><table class="sc-table"><thead><tr><th></th>' +
      seats.map(function (s) { return '<th scope="col">' + SEAT_SHORT[s] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      row('간지', function (p) { return calc.CHEONGAN[p.stemIdx] + calc.JIJI[p.branchIdx]; }) +
      row('천간 십성', function (p, s) { return s === 'day' ? '나' : calc.getSipsin(day, p.stemIdx); }) +
      row('지지 십성', function (p) { return branchSipsin(day, p.branchIdx); }) +
      row('지장간', function (p) { return JIJANGGAN[p.branchIdx].map(function (x) { return calc.CHEONGAN[x[0]]; }).join(' '); }) +
      row('12운성<br>나 기준', function (p) { return calc.getTwelveLifeStage(day, p.branchIdx); }) +
      row('12운성<br>기둥 기준', function (p) { return calc.getTwelveLifeStage(p.stemIdx, p.branchIdx); }) +
      row('납음', function (p) { return calc.getNapjeong(p.stemIdx, p.branchIdx); }) +
      row('12신살<br>해 기준', function (p) { return twelveSinsal(saju.year.branchIdx, p.branchIdx); }) +
      row('12신살<br>날 기준', function (p) { return twelveSinsal(saju.day.branchIdx, p.branchIdx); }) +
      row('귀인과 살', function (p, s) { return specialSinsal(saju, p, s).join('<br>') || '없음'; }) +
      '</tbody></table><p class="sc-sub">공망은 해 기준 ' + names(gongmang(saju.year)) + ', 날 기준 ' + names(gongmang(saju.day)) + '입니다.' +
      (saju.hour ? ' 월령은 ' + calc.CHEONGAN[monthRuler(saju)] + '입니다.' : '') + ' 신살은 책과 만세력마다 규칙이 조금씩 달라 다른 곳과 다를 수 있습니다.</p>' +
      '<h5 class="sc-title">표에 나온 말 풀이</h5>' + terms(guide.tableAbout) +
      '<h5 class="sc-title">내 납음의 뜻</h5>' + terms(seats.map(function (s) {
        const p = saju[s];
        return [SEAT_SHORT[s] + ' · ' + calc.getNapjeong(p.stemIdx, p.branchIdx), guide.napeum[Math.floor(calc.getGanjiIndex(p.stemIdx, p.branchIdx) / 2)] + '에 빗댄 이름입니다.'];
      })) + '</details>';
  }

  // 누른 칸의 설명만 보여 준다. 화면에 붙인 뒤 한 번 부른다.
  function bind(rootEl) {
    Array.prototype.forEach.call(rootEl.querySelectorAll('[data-group]'), function (group) {
      const picks = Array.prototype.slice.call(group.querySelectorAll('[data-pick]'));
      const panels = Array.prototype.slice.call(group.querySelectorAll('[data-panel]'));
      picks.forEach(function (button) {
        button.addEventListener('click', function () {
          picks.forEach(function (b) { b.setAttribute('aria-pressed', String(b === button)); });
          panels.forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== button.getAttribute('data-pick'); });
        });
      });
      const flow = group.querySelector('.sc-flow');
      const on = flow && flow.querySelector('[aria-pressed="true"]');
      const center = function () { if (on) flow.scrollLeft = on.offsetLeft - flow.offsetLeft - (flow.clientWidth - on.offsetWidth) / 2; };
      center();
      // 접혀 있을 때는 자리를 잴 수 없으므로 펼칠 때 다시 가운데로 맞춘다
      const box = flow && flow.closest('details');
      if (box) box.addEventListener('toggle', center);
    });
  }

  return { renderIntro: renderIntro, renderTerms: renderTerms, renderNoTime: renderNoTime, twelveSinsal: twelveSinsal, gongmang: gongmang, specialSinsal: specialSinsal, findRelations: findRelations, monthRuler: monthRuler, collectSinsal: collectSinsal,
    renderChart: renderChart, renderRelations: renderRelations, renderSinsal: renderSinsal, renderFlow: renderFlow, renderDetails: renderDetails, bind: bind, JIJANGGAN: JIJANGGAN };
});
