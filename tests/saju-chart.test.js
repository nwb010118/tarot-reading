const assert = require('assert');
const calc = require('../js/saju-calc.js');
const Chart = require('../js/saju-chart.js');
const { SAJU_CHART_TEXT } = require('../data/saju-chart-text.js');
const { SAJU_GUIDE_TEXT } = require('../data/saju-guide-text.js');
const { wordJaccard, trigramJaccard } = require('./helpers/dedup.js');

const chart = function (y, m, d, h, mi) { return calc.calculateSaju({ year: y, month: m, day: d, hour: h || 0, minute: mi || 0, timeUnknown: h === undefined }); };
const name = function (p) { return calc.CHEONGAN[p.stemIdx] + calc.JIJI[p.branchIdx]; };
const SEATS = ['hour', 'day', 'month', 'year'];

// 다른 만세력 앱의 1994-01-01 01:00 결과(시·일·월·해)를 정답지로 쓴다
const g = chart(1994, 1, 1, 1);
assert.deepStrictEqual(SEATS.map(function (s) { return name(g[s]); }), ['경자', '정해', '갑자', '계유']);
assert.deepStrictEqual(SEATS.map(function (s) { return Chart.twelveSinsal(g.year.branchIdx, g[s].branchIdx); }), ['육해살', '역마살', '육해살', '장성살']);
assert.deepStrictEqual(SEATS.map(function (s) { return Chart.twelveSinsal(g.day.branchIdx, g[s].branchIdx); }), ['년살', '지살', '년살', '재살']);
// 앱이 표시하는 이름만 골라 비교한다 (우리 표에는 앱에 없는 이름도 있다)
const APP_NAMES = ['천을귀인', '문창귀인', '학당귀인', '태극귀인', '복성귀인', '천복귀인', '천덕귀인', '월덕귀인', '천주귀인', '관귀학관', '낙정관살', '비인살', '양인살', '홍염살', '현침살', '백호대살', '괴강살', '공망'];
const appOnly = function (saju, s) { return Chart.specialSinsal(saju, saju[s], s).filter(function (n) { return APP_NAMES.indexOf(n) !== -1; }); };
assert.deepStrictEqual(SEATS.map(function (s) { return appOnly(g, s); }),
  [[], ['천을귀인', '천복귀인', '공망'], ['현침살'], ['천을귀인', '문창귀인', '학당귀인', '태극귀인', '복성귀인']]);
assert.deepStrictEqual([Chart.gongmang(g.year), Chart.gongmang(g.day)], [[10, 11], [6, 7]]); // 술해, 오미
assert.strictEqual(calc.CHEONGAN[Chart.monthRuler(g)], '계');
assert.deepStrictEqual(Chart.findRelations(g).map(function (r) { return [r.letters, r.types.slice().sort().join(), r.seats.length]; }),
  [['丁癸', '천간충', 1], ['甲庚', '천간충', 1], ['子酉', '귀문,파', 2], ['子亥', '방합', 2]]);
// 같은 앱의 다른 사람(1993-12-09 10:13): 앱에 나온 이름과 자리마다 똑같다
const g2 = calc.calculateSaju({ year: 1993, month: 12, day: 9, hour: 10, minute: 13, timeUnknown: false });
[['문창귀인', '천주귀인', '관귀학관', '낙정관살', '천덕귀인'], ['태극귀인', '현침살'], ['태극귀인', '현침살'], ['비인살', '천복귀인']].forEach(function (want, i) {
  assert.deepStrictEqual(appOnly(g2, SEATS[i]).sort(), want.sort(), SEATS[i]);
});

// 같은 앱의 세운 2021~2030년(신축~경술) 12신살: 해 기준, 날 기준
assert.deepStrictEqual(calc.getSeunList(2021, 10).map(function (y) { return Chart.twelveSinsal(9, y.branchIdx); }),
  ['화개살', '겁살', '재살', '천살', '지살', '년살', '월살', '망신살', '장성살', '반안살']);
assert.deepStrictEqual(calc.getSeunList(2021, 10).map(function (y) { return Chart.twelveSinsal(11, y.branchIdx); }),
  ['월살', '망신살', '장성살', '반안살', '역마살', '육해살', '화개살', '겁살', '재살', '천살']);

// 관계 짝: 지지 쌍마다 이름표가 규칙대로 붙는다
const typesOf = function (a, b) {
  const saju = { year: { stemIdx: 0, branchIdx: a }, month: { stemIdx: 0, branchIdx: b }, day: { stemIdx: 0, branchIdx: b } };
  const row = Chart.findRelations(saju).find(function (r) { return r.seats.some(function (p) { return p.join() === 'year,month'; }); });
  return row ? row.types : [];
};
for (let a = 0; a < 12; a += 1) {
  for (let b = 0; b < 12; b += 1) {
    const t = typesOf(a, b);
    assert.strictEqual(t.indexOf('충') !== -1, calc.isChungBranchPair(a, b), '충 ' + a + ',' + b);
    assert.strictEqual(t.indexOf('육합') !== -1, (a + b) % 12 === 1, '육합 ' + a + ',' + b);
    assert.strictEqual(t.indexOf('해') !== -1, (a + b) % 12 === 7, '해 ' + a + ',' + b);
    assert.deepStrictEqual(t.slice().sort(), typesOf(b, a).slice().sort(), '순서와 무관 ' + a + ',' + b);
  }
}
// 해묘미가 다 모이면 삼합 한 줄로 묶고 반합을 따로 세지 않는다
const samhap = Chart.findRelations({ year: { stemIdx: 0, branchIdx: 11 }, month: { stemIdx: 0, branchIdx: 3 }, day: { stemIdx: 0, branchIdx: 7 } });
assert.deepStrictEqual(samhap.map(function (r) { return r.types.join(); }), ['삼합']);

// 대운은 1~10세 사이에 시작한다
for (let d = 1; d <= 28; d += 1) {
  const saju = chart(1994, 2, d, 12);
  [1, -1].forEach(function (dir) {
    const age = calc.getDaeunStartAge(saju.instant, saju.monthOffset, dir);
    assert.ok(age >= 1 && age <= 11, '대운수 ' + d + '/' + dir + ' ' + age);
  });
}

// 많은 생일을 그려도 빈 문장이나 정의되지 않은 값이 없다
const seen = { sinsal: new Set(), relation: new Set() };
for (let y = 1930; y <= 2026; y += 1) {
  for (let i = 0; i < 24; i += 1) {
    const saju = chart(y, i % 12 + 1, (y * 7 + i * 5) % 28 + 1, i % 5 === 4 ? undefined : (y + i) % 24, 40);
    const html = [Chart.renderChart(saju), Chart.renderRelations(saju), Chart.renderSinsal(saju), Chart.renderDetails(saju),
      Chart.renderFlow('seun', '세운', '', calc.getSeunList(2024, 10).map(function (s) { return Object.assign({ label: '', title: s.year + '년' }, s); }), saju)].join('');
    assert.ok(!/undefined|null|NaN|\{pair\}|\[object/.test(html), 'clean html ' + y + '/' + i);
    Chart.collectSinsal(saju).forEach(function (r) { seen.sinsal.add(r.name); });
    Chart.findRelations(saju).forEach(function (r) { r.types.forEach(function (t) { seen.relation.add(t); }); });
  }
}
assert.deepStrictEqual(Object.keys(SAJU_CHART_TEXT.sinsal).filter(function (n) { return !seen.sinsal.has(n); }), [], '모든 신살이 실제로 나온다');
assert.deepStrictEqual(Object.keys(SAJU_CHART_TEXT.relation).filter(function (n) { return !seen.relation.has(n); }), [], '모든 관계가 실제로 나온다');

// 문장 규칙: 존댓말로 끝나고, 겁주거나 단정하지 않고, 서로 베낀 듯 닮지 않는다
const BANNED = ['반드시', '무조건', '확실', '틀림없', '예언', '절대', '100%', '액운', '흉', '재앙', '죽', '이혼', '합격', '부자가', '단명', '대박', '용한'];
const lines = [];
(function walk(node, key) {
  if (typeof node === 'string') { if (/\s/.test(node) && node.length > 24) lines.push(node); return; }
  Object.keys(node).forEach(function (k) { if (k !== 'pair') walk(node[k], k); });
})(SAJU_CHART_TEXT);
(function walk(node) {
  if (typeof node === 'string') { if (node.length > 24) lines.push(node); return; }
  Object.keys(node).forEach(function (k) { walk(node[k]); });
})(SAJU_GUIDE_TEXT);
// 화면에 나올 수 있는 이름은 모두 풀이가 있어야 한다
const G = SAJU_GUIDE_TEXT;
assert.deepStrictEqual(Object.keys(G.sinsal).sort(), Object.keys(SAJU_CHART_TEXT.sinsal).sort());
assert.deepStrictEqual(Object.keys(G.relationWhat).sort(), Object.keys(SAJU_CHART_TEXT.relation).sort());
assert.deepStrictEqual(Object.keys(G.stage).sort(), Object.keys(SAJU_CHART_TEXT.stage).sort());
['tenGod', 'below'].forEach(function (k) { assert.deepStrictEqual(Object.keys(G[k]).sort(), Object.keys(SAJU_CHART_TEXT.plain).sort(), k); });
['daeun', 'seun'].forEach(function (k) {
  assert.deepStrictEqual(Object.keys(G.area[k]).sort(), Object.keys(SAJU_CHART_TEXT.plain).sort(), k);
  Object.keys(G.area[k]).forEach(function (n) { assert.strictEqual(G.area[k][n].length, G.areaLabel.length); });
});
assert.strictEqual(G.napeum.length, 30);
assert.strictEqual(G.branch.length, 12);

assert.ok(lines.length > 120, 'lines ' + lines.length);
lines.forEach(function (l) {
  assert.ok(/(다|요)\.$/.test(l), l);
  assert.ok(!/[぀-ヿ]/.test(l), l);
  BANNED.forEach(function (w) { assert.ok(l.indexOf(w) === -1, w + ': ' + l); });
});
for (let i = 0; i < lines.length; i += 1) {
  for (let j = i + 1; j < lines.length; j += 1) {
    const w = wordJaccard(lines[i], lines[j]);
    assert.ok(!(w >= 0.5 || (w >= 0.34 && trigramJaccard(lines[i], lines[j]) >= 0.25)), 'too similar: ' + lines[i] + ' / ' + lines[j]);
  }
}
console.log('saju-chart ok (' + lines.length + ' lines)');
