const assert = require('assert');
const { DayFlow: D } = require('../js/day-flow.js');
const { FlowReading: R } = require('../js/flow-reading.js');
const { DDI_FLOW } = require('../data/ddi-flow.js');
const { ZODIAC_FLOW } = require('../data/zodiac-flow.js');
const { SAJU_DEPTH_TEXT } = require('../data/saju-depth.js');
const { COMPAT_RELATION_TEXT } = require('../data/compat-relation.js');
const spreads = require('../data/tarot-spreads.js');

const PERIODS = ['today', 'week', 'month', 'month3', 'month6', 'year'];
const DATES = ['2026-12-24', '2027-02-04', '2028-02-29'];
const flat = function (v) { return typeof v === 'string' ? [v] : v && typeof v === 'object' ? [].concat.apply([], Object.keys(v).map(function (k) { return flat(v[k]); })) : []; };
const check = function (name, make) {
  const seen = new Set();
  PERIODS.forEach(function (p) {
    DATES.forEach(function (d) {
      const a = JSON.stringify(make(d, p));
      assert.strictEqual(a, JSON.stringify(make(d, p)), name + ' 같은 입력은 같은 결과');
      assert.ok(!/undefined|NaN|\bnull\b,"text|Invalid/.test(a), name + ' ' + p + ' 빈 값: ' + a.slice(0, 200));
      if (d === DATES[0]) seen.add(a);
    });
  });
  assert.strictEqual(seen.size, PERIODS.length, name + ' 기간마다 풀이가 다르다');
};
D.DDI_KEYS.forEach(function (k) { check('띠 ' + k, function (d, p) { return R.ddiReading(k, d, p, ['x']); }); });
D.ZODIAC_KEYS.forEach(function (k) { check('별자리 ' + k, function (d, p) { return R.zodiacReading(k, d, p, ['x']); }); });
for (let i = 0; i < 60; i += 7) check('사주 ' + i, function (d, p) { return R.sajuReading({ stemIdx: i % 10, branchIdx: i % 12 }, d, p, ['x']); });
// 연말에는 다가오는 해도 보여 주고, 입춘이 지나면 보여 주지 않는다
assert.ok(JSON.stringify(R.ddiReading('goat', '2026-12-24', 'year', [])).includes('2027년(정미년) 미리 보기'));
assert.ok(!JSON.stringify(R.ddiReading('goat', '2027-06-01', 'year', [])).includes('미리 보기'));

// 새 글 전체: 단정·겁주기 금지, 여러 날 풀이에 '오늘'이 섞이지 않는다
const all = { DDI_FLOW, ZODIAC_FLOW, SAJU_DEPTH_TEXT, COMPAT_RELATION_TEXT, spreads };
Object.keys(all).forEach(function (n) {
  flat(all[n]).forEach(function (t) {
    assert.ok(!/반드시|무조건|틀림없|불길|저주|큰일 난|죽음|파산|이혼|합격합니다|[ぁ-んァ-ン]/.test(t), n + ' 금지 표현: ' + t);
  });
});
flat(DDI_FLOW.span).forEach(function (t) { assert.ok(!/오늘|내일/.test(t), '기간 글에 하루 표현: ' + t); });
// 여러 달을 한 화면에 보여 줄 때 같은 문장이 두 번 나오지 않고, 같은 달은 언제 보아도 같은 문장이다
D.DDI_KEYS.forEach(function (k) {
  const byMonth = {};
  for (let m = 0; m < 24; m += 1) {
    const date = (2026 + Math.floor(m / 12)) + '-' + String(m % 12 + 1).padStart(2, '0') + '-15';
    const r = R.ddiReading(k, date, 'month6', ['x']);
    const said = (r.lead + ' ' + r.after + ' ' + r.list.map(function (x) { return x.text; }).join(' ')).split(/(?<=[.!?]) /);
    assert.strictEqual(new Set(said).size, said.length, k + ' ' + date + ' 달 문장 반복: ' + said.filter(function (t, i) { return said.indexOf(t) !== i; }).join(' / '));
    r.list.forEach(function (x) {
      const text = x.text.split(/(?<=[.!?]) /).slice(0, 2).join(' ');
      assert.strictEqual(byMonth[x.label] || text, text, k + ' ' + x.label + ' 문장이 보는 날에 따라 다르다');
      byMonth[x.label] = text;
    });
  }
});
// 타로 자리: 이름과 글이 카드 수만큼 있다
[5, 10].forEach(function (n) {
  const s = spreads.TAROT_SPREADS[n];
  assert.strictEqual(s.positions.length, n);
  assert.strictEqual(new Set(s.positions.map(function (p) { return p.label; })).size, n);
});
assert.strictEqual(Object.keys(spreads.TAROT_RANK_NOTE).length, 14);
console.log('flow-reading tests passed');
