// 2027 신년 리포트: 생년월일시로 리포트에 들어갈 내용을 모두 골라 하나의 객체로 돌려준다.
// 계산은 saju-calc.js, 음력 변환은 lunar-convert.js를 그대로 쓰고, 문장은 data/report-2027*.js에서 고른다.
// 브라우저 안에서만 계산하며 난수와 오늘 날짜를 쓰지 않으므로 같은 입력이면 결과가 항상 같다.
const Report2027 = (function () {
  const isNode = typeof module !== 'undefined' && module.exports;
  if (isNode && typeof LUNAR_TABLE_DATA === 'undefined') {
    global.LUNAR_TABLE_DATA = require('../data/lunar-table.js').LUNAR_TABLE_DATA;
  }
  const calc = isNode ? require('./saju-calc.js') : {
    CHEONGAN, JIJI, normalizeMod, solarLongitude, getMonthOffset, findIpchun, findSolarTermMoment, kstDateToInstant,
    calculateSaju, getElementCounts, getYearPillar, getWolunList, getSipsin, getJijanggan, isChungBranchPair,
    getDaeunDirection, getDaeunStartAge, getDaeunList
  };
  const interp = isNode ? require('./saju-interpret.js') : {
    sajuElementDistanceGroup, SAJU_ELEMENTS, SAJU_GROUP_ORDER, SAJU_SIPSIN_GROUP
  };
  const toSolar = isNode ? require('./lunar-convert.js').lunarToSolar : lunarToSolar;
  const text = isNode ? require('../data/report-2027.js').REPORT_2027_TEXT : REPORT_2027_TEXT;
  const monthText = isNode ? require('../data/report-2027-months.js').REPORT_2027_MONTHS : REPORT_2027_MONTHS;

  const YEAR = 2027;
  const DAY_MS = 86400000;
  const KST_MS = 9 * 60 * 60 * 1000;
  const NEAR_TERM_MS = 15 * 60 * 1000; // 절기 계산 오차(1900년 이후 최대 약 13분)를 감안해 안내를 붙이는 폭
  const HANJA_STEM = '甲乙丙丁戊己庚辛壬癸';
  const HANJA_BRANCH = '子丑寅卯辰巳午未申酉戌亥';
  const TERMS = ['입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설', '소한'];
  const ILGAN_KEYS = ['gap', 'eul', 'byeong', 'jeong', 'mu', 'gi', 'gyeong', 'sin', 'im', 'gye'];
  const ELEMENT_WORD = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
  const STEM_ELEMENTS = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  const BRANCH_ELEMENTS = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  const SUMMER_TIME_YEARS = [1948, 1949, 1950, 1951, 1955, 1956, 1957, 1958, 1959, 1960, 1987, 1988];
  const COUNT_WORD = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟'];
  const NTH_YEAR = ['첫해', '두 번째 해', '세 번째 해', '네 번째 해', '다섯 번째 해', '여섯 번째 해', '일곱 번째 해', '여덟 번째 해', '아홉 번째 해', '마지막 해'];
  const ADULT_AGE = 20; // 2027년의 세는나이. 이 나이부터 연인·배우자 이야기를 넣고 10년 흐름을 일과 돈으로 푼다
  const ELDER_START = 65; // 이 나이가 지나 시작한 대운은 그때의 생활로 푼다(사주 화면과 같은 기준)
  const SEAT_ORDER = ['year', 'month', 'day', 'hour'];
  const SEAT_LABEL = { year: '해', month: '달', day: '날', hour: '시간' };
  // 여러 자리가 한꺼번에 마주 볼 때 어느 자리의 문장을 쓸지 정하는 순서
  const SEAT_PRIORITY = ['day', 'month', 'year', 'hour'];

  function finalIndex(word) { return (word.charCodeAt(word.length - 1) - 0xAC00) % 28; }
  function josa(word, withFinal, withoutFinal) { return word + (finalIndex(word) ? withFinal : withoutFinal); }
  function withRo(word) { return word + (finalIndex(word) && finalIndex(word) !== 8 ? '으로' : '로'); }
  function joinWords(words) {
    if (words.length > 2) return words.join(', ');
    return words.reduce(function (acc, w) { return acc ? josa(acc, '과 ', '와 ') + w : w; }, '');
  }
  function kstParts(date) {
    const d = new Date(date.getTime() + KST_MS);
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
  }
  // 해를 넘긴 1월과 2월에는 연도를 붙인다
  function dateLabel(p) { return (p.year > YEAR ? p.year + '년 ' : '') + p.month + '월 ' + p.day + '일'; }
  function rangeLabel(from, to, glue) {
    return dateLabel(from) + glue + (from.year === to.year ? to.month + '월 ' + to.day + '일' : dateLabel(to));
  }
  function pillarView(p) {
    return {
      stemIdx: p.stemIdx, branchIdx: p.branchIdx,
      name: calc.CHEONGAN[p.stemIdx] + calc.JIJI[p.branchIdx],
      hanja: HANJA_STEM[p.stemIdx] + HANJA_BRANCH[p.branchIdx],
      elements: [STEM_ELEMENTS[p.stemIdx], BRANCH_ELEMENTS[p.branchIdx]]
    };
  }
  function branchName(idx) { return calc.JIJI[idx] + '(' + HANJA_BRANCH[idx] + ')'; }

  // 2027년 입춘부터 2028년 입춘까지 12개 절기 구간의 경계 시각 13개
  function getTermMoments() {
    const start = calc.findIpchun(YEAR);
    const list = [start];
    for (let i = 1; i <= 12; i += 1) {
      list.push(calc.findSolarTermMoment(new Date(start.getTime() + i * 30.44 * DAY_MS), calc.normalizeMod(315 + 30 * i, 360)));
    }
    return list;
  }

  function matchingSeats(saju, branchIdx) {
    return SEAT_ORDER.filter(function (seat) { return saju[seat] && calc.isChungBranchPair(saju[seat].branchIdx, branchIdx); });
  }
  function leadSeat(seats) { return SEAT_PRIORITY.filter(function (s) { return seats.indexOf(s) !== -1; })[0]; }

  // 태어난 때가 절기 경계에 걸려 해·달 글자가 달라질 수 있는지 확인한다
  function isNearTerm(solar, saju, timeUnknown) {
    const offsetAt = function (date) { return calc.getMonthOffset(calc.solarLongitude(date)); };
    if (timeUnknown) {
      const start = calc.kstDateToInstant(solar.year, solar.month, solar.day, 0, 0);
      return offsetAt(new Date(start.getTime() - NEAR_TERM_MS)) !== offsetAt(new Date(start.getTime() + DAY_MS + NEAR_TERM_MS));
    }
    const t = saju.instant.getTime();
    return offsetAt(new Date(t - NEAR_TERM_MS)) !== offsetAt(new Date(t + NEAR_TERM_MS));
  }

  function resolveSolarDate(input) {
    if (input.calendar === 'lunar') return toSolar(input.year, input.month, input.day, Boolean(input.leap));
    const d = new Date(Date.UTC(input.year, input.month - 1, input.day));
    if (d.getUTCFullYear() !== input.year || d.getUTCMonth() !== input.month - 1 || d.getUTCDate() !== input.day) return null;
    return { year: input.year, month: input.month, day: input.day };
  }

  // 2027년이 들어 있는 10년 흐름(대운). 나아가는 방향이 성별로 갈리고, 나이는 사주 화면과 같이 세는나이로 센다.
  function decadeView(saju, birthYear, gender, dayElement, groupOf) {
    const direction = calc.getDaeunDirection(saju.year.stemIdx, gender);
    const list = calc.getDaeunList(saju.month.stemIdx, saju.month.branchIdx, direction, calc.getDaeunStartAge(saju.instant, saju.monthOffset, direction));
    // 계산 함수는 아홉 번째 대운까지만 주므로, 아흔 살이 넘은 사람은 그 뒤를 이어서 센다
    const last = list[list.length - 1];
    const all = list.concat(calc.getDaeunList(last.stemIdx, last.branchIdx, direction, last.endAge + 1));
    const age = YEAR - birthYear + 1;
    const now = all.filter(function (d) { return age >= d.startAge && age <= d.endAge; })[0];
    const t = text.decade;
    const nameOf = function (d) { const v = pillarView(d); return v.name + '(' + v.hanja + ')'; };
    if (!now) {
      const first = list[0];
      return { headline: t.before, intro: t.about + ' 첫 대운은 세는나이 ' + first.startAge + '세가 되는 ' + (birthYear + first.startAge - 1) + '년에 시작하는 ' + nameOf(first) + ' 대운입니다. ' + t.beforeBase, body: '', year: '' };
    }
    const nth = age - now.startAge; // 0부터 9
    const from = birthYear + now.startAge - 1;
    const theme = groupOf(STEM_ELEMENTS[now.stemIdx]);
    const life = age < ADULT_AGE ? t.child : now.startAge >= ELDER_START ? t.elder : null;
    return {
      // 2027년에 바뀌는 사람은 해가 바뀌기 전에 읽어도 맞도록 '지금'이라고 하지 않는다
      headline: nth === 0 ? '2027년부터 ' + t.theme[theme][0] + ' 10년이 시작됩니다.' : '지금은 ' + t.theme[theme][0] + ' 10년입니다.',
      intro: t.about + ' 세는나이로 ' + now.startAge + '세부터 ' + now.endAge + '세까지, ' + from + '년부터 ' + (from + 9) + '년까지 ' + nameOf(now) + ' 대운을 지납니다. 2027년은 그 '
        + NTH_YEAR[nth] + '입니다. ' + t.position[nth < 3 ? 'early' : nth < 7 ? 'middle' : 'late'],
      body: life ? life[theme] : t.theme[theme][1] + ' ' + t.base[groupOf(BRANCH_ELEMENTS[now.branchIdx])],
      year: life ? '' : t.withYear[dayElement][theme]
    };
  }

  // input: { year, month, day, hour, minute, timeUnknown, calendar: 'solar' | 'lunar', leap, gender: 'male' | 'female' }
  // 없는 날짜이면 null을 돌려준다. 성별이 없으면 성별로 갈리는 내용(10년 흐름, 연인·배우자)만 빠진다.
  function build(input) {
    const solar = resolveSolarDate(input);
    if (!solar) return null;
    const timeUnknown = Boolean(input.timeUnknown);
    const saju = calc.calculateSaju({
      year: solar.year, month: solar.month, day: solar.day, hour: input.hour, minute: input.minute || 0, timeUnknown: timeUnknown
    });
    const dayStem = saju.day.stemIdx;
    const key = ILGAN_KEYS[dayStem];
    const dayElement = STEM_ELEMENTS[dayStem];
    const ilganName = calc.CHEONGAN[dayStem] + dayElement;
    const groupOf = function (el) { return interp.sajuElementDistanceGroup(dayElement, el); };
    const sipsinGroup = function (sipsin) { return interp.SAJU_SIPSIN_GROUP[sipsin]; };

    // 오행 분포: 셋 이상이면서 가장 많은 것이 하나뿐일 때만 '강한 성격'으로 본다
    const counts = calc.getElementCounts(saju);
    const total = timeUnknown ? 6 : 8;
    const max = Math.max.apply(null, interp.SAJU_ELEMENTS.map(function (el) { return counts[el]; }));
    const top = interp.SAJU_ELEMENTS.filter(function (el) { return counts[el] === max; });
    const missing = interp.SAJU_ELEMENTS.filter(function (el) { return counts[el] === 0; });
    const isStrong = top.length === 1 && max >= 3;
    const strongGroup = isStrong ? groupOf(top[0]) : 'even';
    const meaning = function (el) { return ilganName + '에게 ' + josa(ELEMENT_WORD[el], '은 ', '는 ') + text.groupMeaning[groupOf(el)] + '입니다. '; };

    let strongText = text.strong[strongGroup];
    let elementText = (timeUnknown ? '시간을 뺀 여섯' : '여덟') + ' 글자 가운데 ';
    if (isStrong) {
      elementText += josa(ELEMENT_WORD[top[0]], '이 ', '가 ') + withRo(COUNT_WORD[max]) + ' 가장 많습니다. ' + meaning(top[0]);
    } else if (top.length === 2 && max >= 3) {
      const pair = joinWords(top.map(function (el) { return ELEMENT_WORD[el]; }));
      elementText += josa(pair, '이 ', '가 ') + COUNT_WORD[max] + '씩 나란히 많습니다. ';
      strongText = text.strong.two;
    } else {
      elementText = (timeUnknown ? '시간을 뺀 여섯' : '여덟') + ' 글자가 어느 한쪽으로 크게 몰리지 않았습니다. ';
    }
    elementText += strongText;

    let missingText = text.missing.none;
    if (missing.length) {
      missingText = josa(joinWords(missing.map(function (el) { return ELEMENT_WORD[el]; })), '은 ', '는 ') + '하나도 없습니다. '
        + (missing.length === 1 ? meaning(missing[0]) + text.missing[groupOf(missing[0])] : text.missing.many);
    }

    // 2027년(정미)의 불과 흙이 내 사주에 없던 글자인지
    const arrives = ['화', '토'].filter(function (el) { return counts[el] === 0; });
    const arrivalText = text.arrival[arrives.length === 2 ? 'both' : (arrives[0] || 'none')];
    const yearPillar = calc.getYearPillar(YEAR);
    const yearSeats = matchingSeats(saju, yearPillar.branchIdx);
    const year = text.year[key];

    const moments = getTermMoments();
    const months = calc.getWolunList(yearPillar.stemIdx).map(function (w, i) {
      const from = kstParts(moments[i]);
      const to = kstParts(new Date(moments[i + 1].getTime() - DAY_MS));
      const stemSipsin = calc.getSipsin(dayStem, w.stemIdx);
      const branchSipsin = calc.getSipsin(dayStem, calc.getJijanggan(w.branchIdx));
      const seats = matchingSeats(saju, w.branchIdx);
      const row = monthText[key][i];
      let note = '';
      if (seats.length) {
        const mine = saju[seats[0]].branchIdx;
        note = '이 구간의 글자 ' + branchName(w.branchIdx) + (finalIndex(calc.JIJI[w.branchIdx]) ? '은' : '는')
          + ' 내가 태어난 ' + joinWords(seats.map(function (s) { return SEAT_LABEL[s]; })) + '의 글자 ' + branchName(mine)
          + (finalIndex(calc.JIJI[mine]) ? '과' : '와') + ' 마주 봅니다. ' + text.facing[leadSeat(seats)];
      }
      return {
        index: i, term: TERMS[i], pillar: pillarView(w), from: from, to: to,
        range: rangeLabel(from, to, ' ~ '),
        sipsinKey: stemSipsin + '/' + branchSipsin, group: sipsinGroup(stemSipsin), theme: text.theme[sipsinGroup(stemSipsin)],
        facingSeats: seats, headline: row[1], body: row[2], note: note, todo: row[3]
      };
    });

    // 두 구간씩 같은 주제로 묶인다. 첫 주제가 마지막에 한 번 더 온다.
    const stages = [0, 2, 4, 6, 8, 10].map(function (i, n) {
      return {
        range: rangeLabel(months[i].from, months[i + 1].to, ' ~ '), group: months[i].group,
        theme: months[i].theme, title: text.stage[months[i].group][n === 5 ? 1 : 0], firstMonth: i
      };
    });

    // 연인·배우자를 뜻하는 글자가 2027년과 어느 달에 들어오는지
    let partner = '';
    if (input.gender && YEAR - solar.year + 1 >= ADULT_AGE) {
      const el = interp.SAJU_ELEMENTS.filter(function (e) { return groupOf(e) === (input.gender === 'male' ? 'jaeseong' : 'gwanseong'); })[0];
      const when = stages.filter(function (s) { return STEM_ELEMENTS[months[s.firstMonth].pillar.stemIdx] === el; })
        .map(function (s) { return rangeLabel(months[s.firstMonth].from, months[s.firstMonth + 1].to, '부터 ') + '까지'; });
      partner = '전통 풀이에서는 ' + ilganName + '인 ' + (input.gender === 'male' ? '남자' : '여자') + '의 연인과 배우자를 ' + ELEMENT_WORD[el] + ' 글자에서 찾습니다. '
        + text.partner[dayElement][input.gender] + ' 달로 보면 ' + when.join(', ') + ' ' + josa(ELEMENT_WORD[el], '이', '가') + ' 들어오니, 이 무렵에 관계를 한 번 더 돌아보세요.';
    }
    const areas = text.areaNames.map(function (name, i) {
      const a = text.area[key][i];
      return { name: name, headline: a[0], body: a[1] + ' ' + text.areaByStrong[strongGroup][i], extra: name === '관계' ? partner : '', tip: a[2] };
    });
    const decade = input.gender && !timeUnknown ? decadeView(saju, solar.year, input.gender, dayElement, groupOf) : null;

    const dayMonth = months.filter(function (m) { return m.facingSeats.indexOf('day') !== -1; })[0];
    const three = [
      text.three.ilgan[key],
      missing.length ? text.three.missing[groupOf(missing[0])] : text.three.missing.none,
      [text.three.month[dayMonth.group][0], rangeLabel(dayMonth.from, dayMonth.to, '부터 ') + '까지는 내 태어난 날과 마주 보는 구간입니다. ' + text.three.month[dayMonth.group][1]]
    ].map(function (r) { return { headline: r[0], body: r[1] }; });

    const start = kstParts(moments[0]);
    const end = kstParts(moments[12]);
    const pillars = {};
    SEAT_ORDER.forEach(function (s) { pillars[s] = saju[s] ? pillarView(saju[s]) : null; });
    const notices = [];
    if (timeUnknown) notices.push(text.notice.timeUnknown);
    if (!timeUnknown) {
      if (input.hour === 23 && saju.hour.branchIdx === 0) notices.push(text.notice.lateNight);
      if (SUMMER_TIME_YEARS.indexOf(solar.year) !== -1 && solar.month >= 4 && solar.month <= 10) notices.push(text.notice.summerTime);
      const ym = solar.year * 100 + solar.month;
      if (ym >= 195403 && ym <= 196108) notices.push(text.notice.oldStandard);
    }
    if (isNearTerm(solar, saju, timeUnknown)) notices.push(timeUnknown ? text.notice.nearTermUnknown : text.notice.nearTerm);
    const calcNotes = ['정미년은 2027년 ' + dateLabel(start) + ' 입춘부터 ' + dateLabel(end) + ' 입춘 전까지입니다.'].concat(
      text.calcNotes.slice(0, -1),
      decade || partner ? text.calcGender[!partner ? 'decade' : !decade ? 'partner' : 'both'] : [],
      decade ? text.decade.calcNote : [],
      text.calcNotes.slice(-1)
    );

    return {
      solarDate: solar, timeUnknown: timeUnknown, ilganKey: key, ilganName: ilganName, ilganImage: text.image[key],
      pillars: pillars, counts: counts, total: total, strongGroup: strongGroup, missing: missing,
      cover: text.cover[key],
      me: [text.who[key], elementText, missingText,
        '태어난 때는 ' + text.season[saju.month.branchIdx] + '인 ' + calc.JIJI[saju.month.branchIdx] + '월(' + HANJA_BRANCH[saju.month.branchIdx] + '月)입니다. ' + text.seasonByGroup[groupOf(BRANCH_ELEMENTS[saju.month.branchIdx])]],
      decade: decade,
      year: { headline: year[0], intro: year[1] + ' 이 리포트에서 ‘올해’는 2027년 정미년을 뜻합니다.', detail: year[2], arrival: arrivalText, firstHalf: year[3], secondHalf: year[4], facing: yearSeats.length ? text.yearFacing[leadSeat(yearSeats)] : '' },
      stages: stages, areas: areas, months: months, three: three, notices: notices,
      facingGuide: text.facingGuide,
      period: { start: start, end: end, beforeText: '사주의 한 해는 입춘에 시작합니다. 2027년 1월 1일부터 ' + dateLabel(kstParts(new Date(moments[0].getTime() - DAY_MS))) + '까지는 아직 병오년이라 아래에 넣지 않았습니다.' },
      calcNotes: calcNotes,
      disclaimer: text.disclaimer
    };
  }

  // 공유 링크를 받은 사람에게 보여 줄 요약. 태어난 날의 글자(ILGAN_KEYS)만으로 만들며 모르는 값이면 null.
  function summary(key) {
    const stem = ILGAN_KEYS.indexOf(key);
    if (stem < 0) return null;
    return { ilganName: calc.CHEONGAN[stem] + STEM_ELEMENTS[stem], ilganImage: text.image[key], cover: text.cover[key], advice: text.three.ilgan[key][0] };
  }

  return { build: build, summary: summary, getTermMoments: getTermMoments, ILGAN_KEYS: ILGAN_KEYS };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Report2027;
}
