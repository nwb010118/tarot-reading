const assert = require('assert');
const { REPORT_2027_TEXT } = require('../data/report-2027.js');
const { REPORT_2027_MONTHS } = require('../data/report-2027-months.js');
const Report = require('../js/report-2027.js');
const { CHEONGAN, getSipsin, getJijanggan, getWolunList, getYearPillar, isChungBranchPair, findIpchun } = require('../js/saju-calc.js');
const { lunarToSolar, getLunarLeapMonth } = require('../js/lunar-convert.js');
const { findBannedPhrases } = require('./helpers/banned-phrases.js');
const { splitSentences, wordJaccard, trigramJaccard } = require('./helpers/dedup.js');

const solar = function (y, m, d, h, min) { return { calendar: 'solar', year: y, month: m, day: d, hour: h, minute: min || 0 }; };

// 1. 문장 데이터: 빠진 칸, 금지 표현, 일본어, 말투, 완전 중복
const FORBIDDEN = ['반드시', '무조건', '확실', '틀림없', '예언', '절대', '100%', '합격', '이혼', '질병', '사고가', '역술인'];
const strings = [];
(function walk(v, trail) {
  if (typeof v === 'string') { strings.push([trail, v]); return; }
  Object.keys(v).forEach(function (k) { walk(v[k], trail + '.' + k); });
})({ text: REPORT_2027_TEXT, months: REPORT_2027_MONTHS }, '');
const isKeyCell = function (trail) { return /^\.months\.\w+\.\d+\.0$/.test(trail); };
strings.filter(function (s) { return !isKeyCell(s[0]); }).forEach(function (s) {
  assert.ok(s[1].trim() === s[1] && s[1].length > 0, 'trimmed: ' + s[0]);
  assert.ok(!/[぀-ヿ]/.test(s[1]), 'no Japanese: ' + s[0]);
  assert.deepStrictEqual(findBannedPhrases(s[1]), [], s[0] + ' ' + s[1]);
  FORBIDDEN.forEach(function (w) { assert.ok(s[1].indexOf(w) === -1, 'forbidden "' + w + '": ' + s[0] + ' ' + s[1]); });
  if (/\.$/.test(s[1])) {
    splitSentences(s[1]).forEach(function (line) { assert.ok(/(니다|세요)\.$/.test(line), 'polite ending: ' + s[0] + ' ' + line); });
  }
});
assert.deepStrictEqual(Object.keys(REPORT_2027_MONTHS), Report.ILGAN_KEYS);

// 2. 달마다 문장에 적어 둔 글자 관계가 실제 계산과 같은지 (120칸 전부)
const wolun = getWolunList(getYearPillar(2027).stemIdx);
Report.ILGAN_KEYS.forEach(function (key, stem) {
  const rows = REPORT_2027_MONTHS[key];
  assert.strictEqual(rows.length, 12, key);
  rows.forEach(function (row, i) {
    assert.strictEqual(row.length, 4, key + i);
    assert.strictEqual(row[0], getSipsin(stem, wolun[i].stemIdx) + '/' + getSipsin(stem, getJijanggan(wolun[i].branchIdx)), key + ' month ' + i);
  });
  REPORT_2027_TEXT.area[key].forEach(function (a) { assert.strictEqual(a.length, 3); });
  assert.strictEqual(REPORT_2027_TEXT.area[key].length, 4);
  assert.strictEqual(REPORT_2027_TEXT.year[key].length, 5);
});

// 3. 달마다 문장끼리는 누구의 것이든 서로 비슷하지 않다
const monthLines = [];
Report.ILGAN_KEYS.forEach(function (key) {
  REPORT_2027_MONTHS[key].forEach(function (row, i) {
    [1, 2, 3].forEach(function (c) { splitSentences(row[c]).forEach(function (s) { monthLines.push([key + i, s]); }); });
  });
});
for (let i = 0; i < monthLines.length; i += 1) {
  for (let j = i + 1; j < monthLines.length; j += 1) {
    const a = monthLines[i][1];
    const b = monthLines[j][1];
    if (wordJaccard(a, b) < 0.34) continue;
    assert.ok(wordJaccard(a, b) < 0.6 && trigramJaccard(a, b) < 0.4, 'similar: ' + monthLines[i][0] + ' / ' + monthLines[j][0] + ': ' + a + ' / ' + b);
  }
}

// 4. 12개 구간의 날짜: 입춘에서 시작해 빈틈없이 이어지고, 1월과 입춘 전 2월은 들어가지 않는다
const sample = Report.build(solar(1995, 5, 20, 10, 30));
assert.deepStrictEqual(sample.months.map(function (m) { return m.range; }), [
  '2월 4일 ~ 3월 5일', '3월 6일 ~ 4월 4일', '4월 5일 ~ 5월 5일', '5월 6일 ~ 6월 5일', '6월 6일 ~ 7월 6일', '7월 7일 ~ 8월 7일',
  '8월 8일 ~ 9월 7일', '9월 8일 ~ 10월 7일', '10월 8일 ~ 11월 7일', '11월 8일 ~ 12월 6일', '12월 7일 ~ 2028년 1월 5일', '2028년 1월 6일 ~ 2월 3일'
]);
for (let i = 1; i < 12; i += 1) {
  const prev = sample.months[i - 1].to;
  const next = sample.months[i].from;
  assert.strictEqual(Date.UTC(next.year, next.month - 1, next.day) - Date.UTC(prev.year, prev.month - 1, prev.day), 86400000, 'gap at ' + i);
}
assert.strictEqual(sample.months.map(function (m) { return m.pillar.name; }).join(' '), '임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해 임자 계축');
assert.ok(sample.period.beforeText.indexOf('2월 3일까지는 아직 병오년') !== -1);

// 5. 1단계 견본 인물의 명식과 마주 보는 달
assert.strictEqual(['year', 'month', 'day', 'hour'].map(function (s) { return sample.pillars[s].name; }).join(' '), '을해 신사 신해 계사');
assert.strictEqual(sample.ilganName, '신금');
assert.deepStrictEqual(sample.months.filter(function (m) { return m.note; }).map(function (m) { return m.pillar.name + ':' + m.facingSeats.join(); }), ['을사:year,day', '신해:month,hour']);
sample.months.forEach(function (m) {
  ['year', 'month', 'day', 'hour'].forEach(function (s) {
    assert.strictEqual(m.facingSeats.indexOf(s) !== -1, isChungBranchPair(sample.pillars[s].branchIdx, m.pillar.branchIdx));
  });
});
assert.ok(sample.me[1].indexOf('여덟 글자 가운데 물이 셋으로 가장 많습니다. 신금에게 물은') === 0, sample.me[1]);
assert.ok(sample.me[2].indexOf('흙은 하나도 없습니다.') === 0, sample.me[2]);

// 6. 입춘 전후: 해의 글자가 입춘 시각에 바뀐다
const ipchun = new Date(findIpchun(1990).getTime() + 9 * 3600000);
const at = function (hours) {
  const d = new Date(ipchun.getTime() + hours * 3600000);
  return Report.build(solar(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()));
};
assert.strictEqual(at(-1).pillars.year.name, '기사');
assert.strictEqual(at(-1).pillars.month.name, '정축');
assert.strictEqual(at(1).pillars.year.name, '경오');
assert.strictEqual(at(1).pillars.month.name, '무인');
assert.deepStrictEqual(at(1).notices, []);
assert.deepStrictEqual(at(0.03).notices, [REPORT_2027_TEXT.notice.nearTerm], 'a few minutes from the term gets a notice');

// 절기 계산 오차는 최대 약 13분이므로 그 안쪽 출생에는 안내가 빠지지 않는다
assert.deepStrictEqual(at(0.22).notices, [REPORT_2027_TEXT.notice.nearTerm]);
assert.deepStrictEqual(at(-0.22).notices, [REPORT_2027_TEXT.notice.nearTerm]);

// 7. 태어난 시간 모름: 여섯 글자, 시간 자리 없음, 절기 날이면 안내
const unknown = Report.build({ calendar: 'solar', year: 1995, month: 5, day: 20, timeUnknown: true });
assert.strictEqual(unknown.pillars.hour, null);
assert.strictEqual(unknown.total, 6);
assert.strictEqual(Object.keys(unknown.counts).reduce(function (n, k) { return n + unknown.counts[k]; }, 0), 6);
assert.ok(unknown.me[1].indexOf('시간을 뺀 여섯 글자') === 0);
assert.deepStrictEqual(unknown.notices, [REPORT_2027_TEXT.notice.timeUnknown]);
assert.ok(unknown.months.every(function (m) { return m.facingSeats.indexOf('hour') === -1; }));
assert.deepStrictEqual(Report.build({ calendar: 'solar', year: 1990, month: 2, day: 4, timeUnknown: true }).notices,
  [REPORT_2027_TEXT.notice.timeUnknown, REPORT_2027_TEXT.notice.nearTermUnknown]);

// 여섯 글자에서 둘은 '많다'고 하지 않는다
const flat = Report.build({ calendar: 'solar', year: 1990, month: 2, day: 4, timeUnknown: true });
assert.strictEqual(flat.strongGroup, 'even');
assert.ok(flat.me[1].indexOf('크게 몰리지 않았습니다') !== -1);
// 두 가지가 나란히 많으면 고르다고 하지 않고 두 힘을 쓰는 문장을 붙인다
let tied = 0;
for (let d = 1; d <= 28; d += 1) {
  const r = Report.build(solar(1986, 5, d, 10));
  if (!/씩 나란히 많습니다/.test(r.me[1])) continue;
  tied += 1;
  assert.ok(r.me[1].endsWith(REPORT_2027_TEXT.strong.two), r.me[1]);
}
assert.ok(tied > 0, 'tie case covered');
// 계산 방식에 따라 달라질 수 있는 출생 시각에는 안내를 붙인다
assert.deepStrictEqual(Report.build(solar(1967, 7, 5, 23, 30)).notices, [REPORT_2027_TEXT.notice.lateNight]);
assert.deepStrictEqual(Report.build(solar(1988, 7, 20, 9)).notices, [REPORT_2027_TEXT.notice.summerTime]);
assert.deepStrictEqual(Report.build(solar(1988, 1, 20, 9)).notices, []);
assert.deepStrictEqual(Report.build(solar(1958, 7, 20, 9)).notices, [REPORT_2027_TEXT.notice.summerTime, REPORT_2027_TEXT.notice.oldStandard]);
// 해를 넘긴 날짜에는 연도가 붙는다 (태어난 날이 미일이면 축월과 마주 본다)
assert.ok(Report.build(solar(1958, 11, 2, 4)).three[2].body.indexOf('2028년 1월 6일부터 2월 3일까지') === 0);

// 8. 음력과 윤달: 바꾼 양력 날짜로 넣은 것과 같다. 윤달과 평달은 다른 날이다
assert.strictEqual(getLunarLeapMonth(1995), 8);
const lunarLeap = { calendar: 'lunar', year: 1995, month: 8, day: 10, leap: true, hour: 7, minute: 0 };
const conv = lunarToSolar(1995, 8, 10, true);
assert.deepStrictEqual(Report.build(lunarLeap), Report.build(solar(conv.year, conv.month, conv.day, 7)));
assert.notDeepStrictEqual(Report.build(lunarLeap).solarDate, Report.build(Object.assign({}, lunarLeap, { leap: false })).solarDate);
assert.deepStrictEqual(Report.build({ calendar: 'lunar', year: 2026, month: 1, day: 1, hour: 12 }).solarDate, { year: 2026, month: 2, day: 17 });

// 9. 없는 날짜는 null
assert.strictEqual(Report.build(solar(2023, 2, 29, 10)), null);
assert.strictEqual(Report.build({ calendar: 'lunar', year: 2024, month: 1, day: 31, hour: 10 }), null);

// 10. 일간 10개 전체를 60일 연속으로 만들어 빈칸, 결정성, 한 사람 안의 겹침을 확인한다
const seenIlgan = {};
for (let n = 0; n < 60; n += 1) {
  const d = new Date(Date.UTC(1960 + n, (n * 5) % 12, 1 + n % 28 + (n % 2)));
  const input = solar(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), (n * 7) % 24, 15);
  if (n % 5 === 0) input.timeUnknown = true;
  const r = Report.build(input);
  const json = JSON.stringify(r);
  assert.strictEqual(json, JSON.stringify(Report.build(input)), 'same input, same result');
  assert.ok(!/undefined|NaN|\[object/.test(json), 'no holes: ' + json.slice(0, 200));
  seenIlgan[r.ilganKey] = true;
  assert.strictEqual(r.ilganName[0], CHEONGAN[r.pillars.day.stemIdx]);
  const lines = [r.cover].concat(r.me, r.year.headline, r.year.intro, r.year.detail, r.year.arrival, r.year.firstHalf, r.year.secondHalf);
  r.areas.concat(r.three).forEach(function (a) { lines.push(a.headline, a.body); if (a.tip) lines.push(a.tip); });
  // 마주 보는 글자를 알리는 첫 문장은 사실 표시라 빼고, 뒤의 풀이만 견준다
  r.months.forEach(function (m) { lines.push(m.headline, m.body, m.todo); if (m.note) lines.push(m.note.replace(/^.*?마주 봅니다\. /, '')); });
  lines.push(r.facingGuide, r.year.facing || r.disclaimer);
  const sentences = [].concat.apply([], lines.map(splitSentences));
  assert.strictEqual(new Set(sentences).size, sentences.length, 'repeated sentence in one report');
  for (let i = 0; i < sentences.length; i += 1) {
    for (let j = i + 1; j < sentences.length; j += 1) {
      if (wordJaccard(sentences[i], sentences[j]) >= 0.5) assert.ok(trigramJaccard(sentences[i], sentences[j]) < 0.4, 'echo: ' + sentences[i] + ' / ' + sentences[j]);
    }
  }
}
assert.strictEqual(Object.keys(seenIlgan).length, 10, 'all ten day stems covered');

// 11. 브라우저처럼 script로 차례대로 불러와도 같은 결과가 나온다
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const ctx = vm.createContext({});
['data/lunar-table.js', 'js/lunar-convert.js', 'js/saju-calc.js', 'js/saju-interpret.js', 'data/report-2027.js', 'data/report-2027-months.js', 'js/report-2027.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
});
[solar(1995, 5, 20, 10, 30), lunarLeap].forEach(function (input) {
  assert.strictEqual(vm.runInContext('JSON.stringify(Report2027.build(' + JSON.stringify(input) + '))', ctx), JSON.stringify(Report.build(input)));
});

console.log('report-2027 ok (' + strings.filter(function (s) { return !isKeyCell(s[0]); }).length + ' strings)');
