const assert = require('assert');
const { REPORT_2027_TEXT } = require('../data/report-2027.js');
const { REPORT_2027_MONTHS } = require('../data/report-2027-months.js');
const Report = require('../js/report-2027.js');
const { CHEONGAN, getSipsin, getJijanggan, getWolunList, getYearPillar, isChungBranchPair, findIpchun } = require('../js/saju-calc.js');
const { sajuElementDistanceGroup } = require('../js/saju-interpret.js');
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
  input.gender = n % 3 ? 'female' : 'male';
  const r = Report.build(input);
  const json = JSON.stringify(r);
  assert.strictEqual(json, JSON.stringify(Report.build(input)), 'same input, same result');
  assert.ok(!/undefined|NaN|\[object/.test(json), 'no holes: ' + json.slice(0, 200));
  seenIlgan[r.ilganKey] = true;
  assert.strictEqual(r.ilganName[0], CHEONGAN[r.pillars.day.stemIdx]);
  const lines = [r.cover].concat(r.me, r.year.headline, r.year.intro, r.year.detail, r.year.arrival, r.year.firstHalf, r.year.secondHalf);
  r.areas.concat(r.three).forEach(function (a) { lines.push(a.headline, a.body); if (a.extra) lines.push(a.extra); if (a.tip) lines.push(a.tip); });
  if (r.decade) lines.push(r.decade.headline, r.decade.intro, r.decade.body, r.decade.year);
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

// 11. 성별: 10년 흐름(대운)과 연인·배우자 이야기만 달라지고, 한 해와 달마다의 흐름은 그대로다
const born = function (y, m, d, h, gender) { return Report.build(Object.assign(solar(y, m, d, h, 30), { gender: gender })); };
// 첫 대운 전인 아기: 조사가 붙지 않는 꼴로 글자를 알려 준다
assert.ok(/ 첫 대운은 세는나이 \d+세가 되는 20\d\d년에 시작하는 [가-힣]{2}\([一-鿿]{2}\) 대운입니다\. /.test(born(2026, 7, 8, 9, 'male').decade.intro), born(2026, 7, 8, 9, 'male').decade.intro);
const man = born(1995, 5, 20, 10, 'male');
const woman = born(1995, 5, 20, 10, 'female');
['cover', 'me', 'year', 'stages', 'months', 'three', 'notices', 'calcNotes'].forEach(function (k) { assert.deepStrictEqual(man[k], woman[k], 'same for both: ' + k); });
assert.deepStrictEqual(man.year, sample.year);
// 을해년 신사월생: 남자는 거꾸로 경진·기묘·무인, 여자는 바로 임오·계미·갑신으로 나아간다
assert.ok(man.decade.intro.includes('세는나이로 25세부터 34세까지, 2019년부터 2028년까지 무인(戊寅) 대운을 지납니다. 2027년은 그 아홉 번째 해입니다.'), man.decade.intro);
assert.ok(woman.decade.intro.includes('세는나이로 26세부터 35세까지, 2020년부터 2029년까지 갑신(甲申) 대운을 지납니다. 2027년은 그 여덟 번째 해입니다.'), woman.decade.intro);
assert.strictEqual(man.decade.headline, '지금은 ' + REPORT_2027_TEXT.decade.theme.inseong[0] + ' 10년입니다.', '신금에게 무토는 인성');
assert.strictEqual(woman.decade.headline, '지금은 ' + REPORT_2027_TEXT.decade.theme.jaeseong[0] + ' 10년입니다.', '신금에게 갑목은 재성');
// 성별을 넘기지 않으면 성별로 갈리는 내용만 빠진다
assert.strictEqual(sample.decade, null);
assert.ok(sample.areas.every(function (a) { return a.extra === ''; }));
// 태어난 시간을 모르면 10년 흐름은 빼고 까닭을 알린다
const noTime = Report.build({ calendar: 'solar', year: 1995, month: 5, day: 20, timeUnknown: true, gender: 'female' });
assert.ok(noTime.decade === null && noTime.notices[0].includes('10년 흐름(대운)') && noTime.areas[2].extra);
assert.ok(!noTime.calcNotes.includes(REPORT_2027_TEXT.decade.calcNote) && man.calcNotes.includes(REPORT_2027_TEXT.decade.calcNote));
// 계산 설명에는 성별을 실제로 쓴 곳만 적는다
const genderNote = function (r) { return r.calcNotes.filter(function (t) { return t.startsWith('성별은'); }); };
assert.deepStrictEqual(genderNote(man), [REPORT_2027_TEXT.calcGender.both]);
assert.deepStrictEqual(genderNote(noTime), [REPORT_2027_TEXT.calcGender.partner]);
assert.deepStrictEqual(genderNote(born(2016, 7, 8, 9, 'male')), [REPORT_2027_TEXT.calcGender.decade]);
assert.deepStrictEqual(genderNote(Report.build({ calendar: 'solar', year: 2016, month: 7, day: 8, timeUnknown: true, gender: 'male' })), []);
assert.deepStrictEqual(genderNote(sample), []);
// 나이: 첫 대운 전, 스무 살 전, 예순다섯 뒤, 아흔이 넘은 사람까지 빈 곳이 없다
const seenDecade = { before: 0, child: 0, adult: 0, elder: 0, first: 0, last: 0 };
for (let y = 1900; y <= 2026; y += 1) {
  ['male', 'female'].forEach(function (g) {
    const r = born(y, 1 + y % 12, 1 + y % 28, y % 23, g);
    const d = r.decade;
    const age = 2027 - r.solarDate.year + 1;
    assert.ok(d && d.headline && d.intro && !/undefined|NaN/.test(JSON.stringify(d)), 'decade for ' + y);
    assert.strictEqual(Boolean(r.areas[2].extra), age >= 20, 'partner only for adults: ' + age);
    if (d.headline === REPORT_2027_TEXT.decade.before) {
      const starts = Number(/세는나이 (\d+)세가 되는/.exec(d.intro)[1]);
      assert.ok(starts > age && Number(/되는 (\d+)년/.exec(d.intro)[1]) === r.solarDate.year + starts - 1 && !d.body && !d.year, d.intro);
      seenDecade.before += 1;
      return;
    }
    const m = /(\d+)세부터 (\d+)세까지, (\d+)년부터 (\d+)년까지/.exec(d.intro).slice(1).map(Number);
    assert.ok(m[0] <= age && age <= m[1] && m[1] === m[0] + 9 && m[3] === m[2] + 9 && m[2] === r.solarDate.year + m[0] - 1 && m[2] <= 2027 && 2027 <= m[3], y + ' ' + d.intro);
    if (d.intro.includes('2027년은 그 첫해입니다')) { assert.strictEqual(m[2], 2027); seenDecade.first += 1; }
    // 2027년에 새로 바뀌는 사람에게만 '시작'이라고 하고, 나머지는 '지금'이라고 한다
    assert.ok(m[2] === 2027 ? /^2027년부터 .+ 10년이 시작됩니다\.$/.test(d.headline) : /^지금은 .+ 10년입니다\.$/.test(d.headline), d.headline);
    if (d.intro.includes('2027년은 그 마지막 해입니다')) { assert.strictEqual(m[3], 2027); seenDecade.last += 1; }
    const kind = age < 20 ? 'child' : m[0] >= 65 ? 'elder' : 'adult';
    seenDecade[kind] += 1;
    assert.strictEqual(Boolean(d.year), kind === 'adult', kind + ' ' + y);
  });
}
Object.keys(seenDecade).forEach(function (k) { assert.ok(seenDecade[k] > 0, 'covered: ' + k); });

// 연인·배우자를 뜻하는 글자가 2027년에 있는지, 어느 구간에 들어오는지가 실제 계산과 같다
const STEM_EL = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
const WORD = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
const seenPartner = {};
for (let d = 1; d <= 10; d += 1) {
  ['male', 'female'].forEach(function (g) {
    const r = born(1990, 3, d, 9, g);
    const me = STEM_EL[r.pillars.day.stemIdx];
    const el = ['목', '화', '토', '금', '수'].filter(function (e) { return sajuElementDistanceGroup(me, e) === (g === 'male' ? 'jaeseong' : 'gwanseong'); })[0];
    const t = r.areas[2].extra;
    seenPartner[me + g] = true;
    assert.ok(t.includes((g === 'male' ? '남자' : '여자') + '의 연인과 배우자를 ' + WORD[el] + ' 글자에서'), t);
    assert.strictEqual(t.includes('앞 글자 정(丁)이 불이라'), el === '화', t);
    assert.strictEqual(t.includes('뒤 글자 미(未)가 흙이라'), el === '토', t);
    assert.strictEqual(/(드러나지|보이지) 않/.test(t), el !== '화' && el !== '토', t);
    r.months.forEach(function (m) {
      const starts = m.from.month + '월 ' + m.from.day + '일부터';
      const first = STEM_EL[m.pillar.stemIdx] === el && m.index % 2 === 0;
      assert.strictEqual(t.includes(starts), first, starts + ' ' + t);
    });
  });
}
assert.strictEqual(Object.keys(seenPartner).length, 10);

// 성별로 갈리는 문장은 함께 나올 수 있는 다른 어떤 문장과도 비슷하지 않다
const isGenderText = function (trail) { return /^\.text\.(decade|partner)\./.test(trail); };
const linesOf = function (mine) {
  return [].concat.apply([], strings.filter(function (s) { return !isKeyCell(s[0]) && isGenderText(s[0]) === mine; }).map(function (s) { return splitSentences(s[1]); }));
};
const oldLines = linesOf(false);
linesOf(true).forEach(function (a) {
  oldLines.forEach(function (b) {
    if (wordJaccard(a, b) < 0.34) return;
    assert.ok(wordJaccard(a, b) < 0.5 && trigramJaccard(a, b) < 0.4, 'gender text echo: ' + a + ' / ' + b);
  });
});

// 12. 브라우저처럼 script로 차례대로 불러와도 같은 결과가 나온다
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const ctx = vm.createContext({});
['data/lunar-table.js', 'js/lunar-convert.js', 'js/saju-calc.js', 'js/saju-interpret.js', 'data/report-2027.js', 'data/report-2027-months.js', 'js/report-2027.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
});
[solar(1995, 5, 20, 10, 30), Object.assign(solar(1995, 5, 20, 10, 30), { gender: 'female' }), lunarLeap].forEach(function (input) {
  assert.strictEqual(vm.runInContext('JSON.stringify(Report2027.build(' + JSON.stringify(input) + '))', ctx), JSON.stringify(Report.build(input)));
});

console.log('report-2027 ok (' + strings.filter(function (s) { return !isKeyCell(s[0]); }).length + ' strings)');
