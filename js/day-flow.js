// 날짜로 정해지는 흐름: 오늘의 간지(일진)와 띠의 관계, 달·태양·목성·토성이 지나는 별자리를 계산한다.
// 난수와 현재 시각을 쓰지 않는다. 같은 날짜·같은 대상·같은 기기 값이면 결과가 항상 같다.
const DayFlow = (function () {
  const isNode = typeof module !== 'undefined' && module.exports;
  const calc = isNode ? require('./saju-calc.js') : { CHEONGAN, JIJI, JIJI_ELEMENT, getDayPillarIndex, getYearPillar, getMonthPillar, getMonthOffset, getSajuYear, solarLongitude, getStemElement, kstDateToInstant };
  const seeded = isNode ? require('./seeded-random.js') : { createRng, hashString };
  const DDI_KEYS = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'];
  const ZODIAC_KEYS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
  const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
  const ELEMENTS = ['목', '화', '토', '금', '수'];
  const GROUPS = ['bigeop', 'siksang', 'jaeseong', 'gwanseong', 'inseong'];
  const RAD = Math.PI / 180;

  function mod(n, m) { return ((n % m) + m) % m; }
  function parse(key) { const p = key.split('-').map(Number); return { year: p[0], month: p[1], day: p[2] }; }
  function dayNumber(d) { return Math.floor(Date.UTC(d.year, d.month - 1, d.day) / 86400000); }
  function addDays(d, n) { const t = new Date(Date.UTC(d.year, d.month - 1, d.day + n)); return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() }; }
  function addMonths(d, n) { const t = new Date(Date.UTC(d.year, d.month - 1 + n, 1)); return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: 15 }; }
  function weekday(d) { return WEEKDAY[mod(dayNumber(d) + 4, 7)]; }
  function dateLabel(d) { return d.month + '월 ' + d.day + '일(' + weekday(d) + ')'; }
  function noon(d) { return calc.kstDateToInstant(d.year, d.month, d.day, 12, 0); }

  // ---- 간지 ----
  function dayPillar(d) { const i = calc.getDayPillarIndex(d.year, d.month, d.day); return typeof i === 'number' ? { stemIdx: i % 10, branchIdx: i % 12 } : i; }
  function yearPillar(d) { return calc.getYearPillar(calc.getSajuYear(noon(d), d.year)); }
  function monthPillar(d) { return calc.getMonthPillar(yearPillar(d).stemIdx, calc.getMonthOffset(calc.solarLongitude(noon(d)))); }
  function pillarName(p) { return calc.CHEONGAN[p.stemIdx] + calc.JIJI[p.branchIdx]; }

  const PAIRS = {
    yukhap: [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]],
    wonjin: [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]],
    hae: [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]],
    hyeong: [[0, 3], [2, 5], [5, 8], [2, 8], [1, 10], [7, 10], [1, 7]],
    pa: [[0, 9], [1, 4], [2, 11], [3, 6], [5, 8], [7, 10]]
  };
  function hasPair(list, a, b) { return list.some(function (p) { return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); }); }
  // 겹치는 관계는 전통적으로 더 크게 보는 것을 먼저 쓴다
  function branchRelation(a, b) {
    if (a === b) return 'same';
    if (mod(a - b, 12) === 6) return 'chung';
    if (hasPair(PAIRS.yukhap, a, b)) return 'yukhap';
    if (mod(a - b, 4) === 0) return 'samhap';
    if (hasPair(PAIRS.wonjin, a, b)) return 'wonjin';
    if (hasPair(PAIRS.hae, a, b)) return 'hae';
    if (hasPair(PAIRS.hyeong, a, b)) return 'hyeong';
    if (hasPair(PAIRS.pa, a, b)) return 'pa';
    return 'none';
  }
  // 나(element)에게 상대 오행이 어떤 힘인지: 같은 힘, 내보내는 힘, 다루는 힘, 다잡는 힘, 길러 주는 힘
  function elementGroup(mine, other) { return GROUPS[mod(ELEMENTS.indexOf(other) - ELEMENTS.indexOf(mine), 5)]; }

  function ddiPillarFlow(key, pillar) {
    const branch = DDI_KEYS.indexOf(key);
    return { pillar: pillar, name: pillarName(pillar), relation: branchRelation(branch, pillar.branchIdx), group: elementGroup(calc.JIJI_ELEMENT[branch], calc.getStemElement(pillar.stemIdx)) };
  }
  function ddiDay(key, dateKey) { return ddiPillarFlow(key, dayPillar(parse(dateKey))); }
  function days(dateKey, count) { const d = parse(dateKey); return Array.from({ length: count }, function (_, i) { return addDays(d, i); }); }
  function ddiWeek(key, dateKey) { return days(dateKey, 7).map(function (d) { return Object.assign({ date: d, label: dateLabel(d) }, ddiPillarFlow(key, dayPillar(d))); }); }
  function ddiMonths(key, dateKey, count) {
    const d = parse(dateKey);
    return Array.from({ length: count }, function (_, i) {
      const m = i === 0 ? d : addMonths(d, i);
      return Object.assign({ date: m, label: m.year + '년 ' + m.month + '월' }, ddiPillarFlow(key, monthPillar(m)));
    });
  }
  function ddiYear(key, dateKey) { const d = parse(dateKey); return Object.assign({ year: calc.getSajuYear(noon(d), d.year) }, ddiPillarFlow(key, yearPillar(d))); }

  // ---- 별자리: 간추린 천문 계산식(달 약 0.3도, 행성 약 0.5도 이내) ----
  function centuries(date) { return (date.getTime() / 86400000 + 2440587.5 - 2451545) / 36525; }
  function moonLongitude(date) {
    const t = centuries(date);
    const D = (297.8501921 + 445267.1114034 * t) * RAD, M = (357.5291092 + 35999.0502909 * t) * RAD;
    const m = (134.9633964 + 477198.8675055 * t) * RAD, F = (93.272095 + 483202.0175233 * t) * RAD;
    const s = Math.sin;
    return mod(218.3164477 + 481267.88123421 * t + 6.288774 * s(m) + 1.274027 * s(2 * D - m) + 0.658314 * s(2 * D) + 0.213618 * s(2 * m) -
      0.185116 * s(M) - 0.114332 * s(2 * F) + 0.058793 * s(2 * D - 2 * m) + 0.057066 * s(2 * D - M - m) + 0.053322 * s(2 * D + m) +
      0.045758 * s(2 * D - M) - 0.040923 * s(M - m) - 0.03472 * s(D) - 0.030383 * s(M + m), 360);
  }
  // 궤도 요소: 긴반지름, 이심률, 기울기, 평균 황경, 근일점 황경, 승교점 황경(값과 100년당 변화)
  const ORBIT = {
    earth: [[1.00000261, 0.00000562], [0.01671123, -0.00004392], [-0.00001531, -0.01294668], [100.46457166, 35999.37244981], [102.93768193, 0.32327364], [0, 0]],
    jupiter: [[5.202887, -0.00011607], [0.04838624, -0.00013253], [1.30439695, -0.00183714], [34.39644051, 3034.74612775], [14.72847983, 0.21252668], [100.47390909, 0.20469106]],
    saturn: [[9.53667594, -0.0012506], [0.05386179, -0.00050991], [2.48599187, 0.00193609], [49.95424423, 1222.49362201], [92.59887831, -0.41897216], [113.66242448, -0.28867794]]
  };
  function heliocentric(name, t) {
    const e = ORBIT[name].map(function (x) { return x[0] + x[1] * t; });
    const M = mod(e[3] - e[4] + 180, 360) - 180;
    let E = M * RAD;
    for (let i = 0; i < 8; i += 1) E -= (E - e[1] * Math.sin(E) - M * RAD) / (1 - e[1] * Math.cos(E));
    const x = e[0] * (Math.cos(E) - e[1]), y = e[0] * Math.sqrt(1 - e[1] * e[1]) * Math.sin(E);
    const w = (e[4] - e[5]) * RAD, o = e[5] * RAD, inc = e[2] * RAD;
    return [(Math.cos(w) * Math.cos(o) - Math.sin(w) * Math.sin(o) * Math.cos(inc)) * x + (-Math.sin(w) * Math.cos(o) - Math.cos(w) * Math.sin(o) * Math.cos(inc)) * y,
      (Math.cos(w) * Math.sin(o) + Math.sin(w) * Math.cos(o) * Math.cos(inc)) * x + (-Math.sin(w) * Math.sin(o) + Math.cos(w) * Math.cos(o) * Math.cos(inc)) * y];
  }
  function planetLongitude(name, date) {
    const t = centuries(date), p = heliocentric(name, t), e = heliocentric('earth', t);
    // 궤도 요소는 2000년 춘분점 기준이라, 별자리에 쓰는 그날의 춘분점으로 옮긴다
    return mod(Math.atan2(p[1] - e[1], p[0] - e[0]) / RAD + 1.396971 * t, 360);
  }
  function signOf(longitude) { return Math.floor(mod(longitude, 360) / 30); }
  // 내 별자리를 1번째로 세었을 때 몇 번째 자리인지(1~12)
  function houseOf(key, signIdx) { return mod(signIdx - ZODIAC_KEYS.indexOf(key), 12) + 1; }
  // 달의 모양 여덟 가지: 0 새달, 2 상현, 4 보름, 6 하현
  function moonPhase(d) { const t = noon(d); return Math.floor(mod(moonLongitude(t) - calc.solarLongitude(t) + 22.5, 360) / 45); }

  function zodiacDay(key, dateKey) {
    const d = parse(dateKey), sign = signOf(moonLongitude(noon(d)));
    return { sign: sign, house: houseOf(key, sign), phase: moonPhase(d) };
  }
  function mergeRuns(list) {
    return list.reduce(function (out, x) {
      const last = out[out.length - 1];
      if (last && last.sign === x.sign) last.to = x.from; else out.push(Object.assign({ to: x.from }, x));
      return out;
    }, []);
  }
  function zodiacWeek(key, dateKey) {
    return mergeRuns(days(dateKey, 7).map(function (d) { const sign = signOf(moonLongitude(noon(d))); return { from: d, sign: sign, house: houseOf(key, sign) }; }));
  }
  // 앞으로 count달 동안 태양이 지나는 자리
  function zodiacSun(key, dateKey, count) {
    const d = parse(dateKey), start = dayNumber(d), end = dayNumber(Object.assign(addMonths(d, count), { day: 1 })) + d.day - 1;
    return mergeRuns(days(dateKey, Math.max(1, end - start)).map(function (x) { const sign = signOf(calc.solarLongitude(noon(x))); return { from: x, sign: sign, house: houseOf(key, sign) }; }));
  }
  function zodiacYear(key, dateKey) {
    const t = noon(parse(dateKey));
    return ['jupiter', 'saturn'].reduce(function (out, name) { const sign = signOf(planetLongitude(name, t)); out[name] = { sign: sign, house: houseOf(key, sign) }; return out; }, {});
  }

  // 글감을 섞어 둔 차례대로 하루에 하나씩 꺼낸다. 다 돌기 전에는 같은 글이 다시 나오지 않는다.
  function rotate(pool, turn, seedParts) {
    const rng = seeded.createRng(seedParts.concat('rotate'));
    const order = pool.map(function (_, i) { return i; });
    for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
    return pool[order[mod(turn, pool.length)]];
  }
  // 같은 오행의 날은 열흘에 이틀씩 온다: 그 묶음 안에서 몇 번째 날인지
  function groupTurn(dateKey) { const n = dayNumber(parse(dateKey)); const p = dayPillar(parse(dateKey)); return Math.floor((n - p.stemIdx) / 10) * 2 + p.stemIdx % 2; }
  // 같은 지지의 날은 열이틀에 한 번 온다
  function branchTurn(dateKey) { const n = dayNumber(parse(dateKey)); return Math.floor((n - dayPillar(parse(dateKey)).branchIdx) / 12); }
  function dayTurn(dateKey) { return dayNumber(parse(dateKey)); }

  return { DDI_KEYS: DDI_KEYS, ZODIAC_KEYS: ZODIAC_KEYS, parse: parse, addDays: addDays, dateLabel: dateLabel, weekday: weekday, dayPillar: dayPillar, monthPillar: monthPillar, yearPillar: yearPillar, pillarName: pillarName,
    branchRelation: branchRelation, elementGroup: elementGroup, ddiDay: ddiDay, ddiWeek: ddiWeek, ddiMonths: ddiMonths, ddiYear: ddiYear, days: days,
    moonLongitude: moonLongitude, planetLongitude: planetLongitude, signOf: signOf, houseOf: houseOf, moonPhase: moonPhase,
    zodiacDay: zodiacDay, zodiacWeek: zodiacWeek, zodiacSun: zodiacSun, zodiacYear: zodiacYear, rotate: rotate, groupTurn: groupTurn, branchTurn: branchTurn, dayTurn: dayTurn };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = { DayFlow };
