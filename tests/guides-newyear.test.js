// 2027년 신년운세 글 6편의 날짜·띠 표가 사이트의 실제 계산과 맞는지 확인한다.
const assert = require('assert');
const { NEWYEAR_GUIDES } = require('../data/guides-newyear.js');
const { getDdiByYear } = require('../data/ddi-data.js');
const { getEffectiveDdiYear } = require('../js/ddi-boundary.js');
global.LUNAR_TABLE_DATA = require('../data/lunar-table.js').LUNAR_TABLE_DATA;
const { lunarToSolar } = require('../js/lunar-convert.js');
const { findIpchun, getSajuYear, kstDateToInstant } = require('../js/saju-calc.js');
const { BANNED_PHRASES } = require('./helpers/banned-phrases.js');

const body = function (slug) { return NEWYEAR_GUIDES.find(function (g) { return g.slug === slug; }).bodyHtml.join('\n'); };
const ddiOf = function (y, m, d) { return getDdiByYear(getEffectiveDdiYear(y, m, d, lunarToSolar).year).name_kr; };
const kst = function (date) { return new Date(date.getTime() + 9 * 3600000); };

// 삼재: 출생연도 표의 띠
const samjae = body('samjae-2027');
const rows = [...samjae.matchAll(/<tr><th scope="row">([^<]+띠)<\/th><td>([^<]+)<\/td><td>날삼재<\/td><\/tr>/g)];
assert.deepStrictEqual(rows.map(function (r) { return r[1]; }), ['돼지띠', '토끼띠', '양띠']);
rows.forEach(function (r) {
  r[2].split(' · ').forEach(function (y) { assert.strictEqual(getDdiByYear(Number(y)).name_kr, r[1], y); });
});
// 삼재: 모둠 표의 해 이름과 연도
const groups = [...samjae.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]+)의 해<\/td><td>(\d{4})~(\d{4})년<\/td><\/tr>/g)];
assert.strictEqual(groups.length, 4);
groups.forEach(function (g) {
  const names = g[2].split(' · ');
  names.forEach(function (n, i) { assert.strictEqual(getDdiByYear(Number(g[3]) + i).name_kr, n + '띠'); });
  assert.strictEqual(Number(g[4]), Number(g[3]) + 2);
  assert.strictEqual(g[1].split(' · ')[2], names[2], 'last animal of the group matches the last samjae year');
});
assert.strictEqual(new Set(groups.flatMap(function (g) { return g[1].split(' · '); })).size, 12);
assert.strictEqual(ddiOf(1995, 1, 5), '개띠');

// 아기 띠: 설날 경계, 입춘 경계, 음력 예시
assert.strictEqual(ddiOf(2027, 1, 1), '말띠');
assert.strictEqual(ddiOf(2027, 2, 6), '말띠');
assert.strictEqual(ddiOf(2027, 2, 7), '양띠');
assert.strictEqual(getDdiByYear(getEffectiveDdiYear(2027, null, null, lunarToSolar).year).name_kr, '양띠');
assert.strictEqual(getSajuYear(kstDateToInstant(2027, 2, 4, 9, 0), 2027), 2026);
assert.strictEqual(getSajuYear(kstDateToInstant(2027, 2, 4, 12, 0), 2027), 2027);
const official = Date.UTC(2027, 1, 4, 1, 46);
assert.ok(Math.abs(findIpchun(2027).getTime() - official) < 5 * 60000, 'site ipchun within 5 minutes of the official 10:46 KST');
[[2025, '1월 29일', '2월 3일'], [2026, '2월 17일', '2월 4일'], [2027, '2월 7일', '2월 4일']].forEach(function (r) {
  const s = lunarToSolar(r[0], 1, 1, false);
  const i = kst(findIpchun(r[0]));
  assert.strictEqual(s.month + '월 ' + s.day + '일', r[1]);
  assert.strictEqual((i.getUTCMonth() + 1) + '월 ' + i.getUTCDate() + '일', r[2]);
  assert.ok(body('baby-ddi-2027').includes('<th scope="row">' + r[0] + '년</th><td>' + r[1] + '</td><td>' + r[2] + '</td>'));
});
const lunar = lunarToSolar(2026, 12, 1, false);
assert.deepStrictEqual([lunar.year, lunar.month, lunar.day], [2027, 1, 8]);

// 손없는날: 음력 9·0으로 끝나는 날을 1년 전부 계산해 표와 비교
const solarOf = function (y, m, d) { const s = lunarToSolar(y, m, d, false); return s && new Date(Date.UTC(s.year, s.month - 1, s.day)); };
const sonDays = {};
[2026, 2027].forEach(function (y) {
  for (let m = 1; m <= 12; m++) {
    const start = solarOf(y, m, 1);
    const next = m === 12 ? solarOf(y + 1, 1, 1) : solarOf(y, m + 1, 1);
    const length = Math.round((next - start) / 86400000);
    assert.ok(length === 29 || length === 30, y + '-' + m + ' has no leap month');
    [9, 10, 19, 20, 29, 30].filter(function (d) { return d <= length; }).forEach(function (d) {
      const day = new Date(start.getTime() + (d - 1) * 86400000);
      if (day.getUTCFullYear() !== 2027) return;
      const w = day.getUTCDay();
      const label = day.getUTCDate() + (w === 6 ? '(토)' : w === 0 ? '(일)' : '');
      (sonDays[day.getUTCMonth() + 1] = sonDays[day.getUTCMonth() + 1] || []).push(label);
    });
  }
});
const son = body('son-eomneun-nal-2027');
const sonRows = [...son.matchAll(/<tr><th scope="row">(\d+)월<\/th><td>(.+?)<\/td><\/tr>/g)];
assert.strictEqual(sonRows.length, 12);
sonRows.forEach(function (r) { assert.deepStrictEqual(r[2].replace(/<\/?strong>/g, '').split(' · '), sonDays[r[1]], r[1] + '월'); });
const allSon = Object.values(sonDays).flat();
assert.strictEqual(allSon.length, 68);
assert.strictEqual(allSon.filter(function (d) { return /[토일]/.test(d); }).length, 17);

// 아홉수: 세는나이·만 나이 표와 삼재가 겹치는 출생연도
const nine = body('ahopsu-2027');
const nineRows = [...nine.matchAll(/<tr><th scope="row">(\d+)세<\/th><td>(\d+)년생<\/td><td>(\d+)년생<\/td><\/tr>/g)];
assert.strictEqual(nineRows.length, 7);
nineRows.forEach(function (r) {
  assert.strictEqual(2027 - Number(r[2]) + 1, Number(r[1]));
  assert.strictEqual(2027 - Number(r[3]), Number(r[1]));
});
const overlap = nineRows.map(function (r) { return r[2]; }).filter(function (y) { return rows.some(function (s) { return s[2].split(' · ').includes(y); }); });
assert.deepStrictEqual(overlap, ['2019', '1999', '1979', '1959']);
assert.ok(nine.includes('1959년생과 2019년생 돼지띠, 1979년생 양띠, 1999년생 토끼띠'));

// 정미년: 해 이름과 색
const STEMS = '갑을병정무기경신임계', BRANCHES = '자축인묘진사오미신유술해', COLORS = ['푸른', '붉은', '노란', '흰', '검은'];
const yearName = function (y) { return STEMS[(y - 4) % 10] + BRANCHES[(y - 4) % 12] + '년'; };
const jeongmi = [...body('jeongmi-year-2027').matchAll(/<tr><th scope="row">(\d{4})년<\/th><td>([^<]+)<\/td><td>([^<]+) 양<\/td><\/tr>/g)];
assert.strictEqual(jeongmi.length, 6);
jeongmi.forEach(function (r) {
  assert.strictEqual(r[2], yearName(Number(r[1])));
  assert.strictEqual(r[3], COLORS[Math.floor(((r[1] - 4) % 10) / 2)]);
});
assert.deepStrictEqual([1907, 2028, 2029, 2039, 2051, 2087].map(yearName), ['정미년', '무신년', '기유년', '기미년', '신미년', '정미년']);

// 새 글에는 단정·상투 표현을 쓰지 않는다
NEWYEAR_GUIDES.forEach(function (g) {
  const text = [g.title, g.description].concat(g.bodyHtml).join(' ').split('운명포켓').join(''); // 사이트 이름은 금지어 '운명'에서 뺀다
  BANNED_PHRASES.forEach(function (p) { assert.ok(!text.includes(p), g.slug + ' banned phrase: ' + p); });
  assert.ok(!/[぀-ヿ]/.test(text), g.slug + ' has Japanese characters');
});

console.log('guides-newyear ok');
