const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const calc = require('../js/saju-calc.js');
const seeded = require('../js/seeded-random.js');

// Execute the actual summary renderer, with only unrelated prose/DOM plumbing
// stubbed. All date, pillar, age and fortune calculations use production code.
const source = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const renderer = source.slice(source.indexOf('  function showSajuSummary('),
  source.indexOf('  function saveSajuReading('));
const input = { year: 2020, month: 10, day: 16, hour: 16, minute: 0, timeUnknown: false };
function render(now, birth) {
  const element = function () { return { innerHTML: '', classList: { remove: function () {} }, querySelector: function () { return null; }, querySelectorAll: function () { return []; } }; };
  function FixedDate(value) { return new Date(arguments.length ? value : now); }
  const context = Object.assign({}, calc, {
    TextEnding: require('../js/text-ending.js'),
    createRng: seeded.createRng, todayKey: seeded.todayKey, activeRng: Math.random,
    readingDay: seeded.todayKey, setShareState: function () {}, sharedView: false,
    renderEvidence: function () { return ''; }, renderOwnerIntro: function () { return ''; }, renderOwnerOutro: function () { return ''; }, getElementCounts: calc.getElementCounts,
    Date: FixedDate, selectedCategory: null, selectedPeriod: 'today', selectedGender: 'male',
    selectedSubChoice: null, PERIOD_LABELS: { today: '오늘' }, CATEGORY_LABELS: {},
    getIlganByIndex: function () { return { name_kr: '일간', keywords: [], advice: '' }; },
    // 사주표 그리기는 진짜 모듈을 쓰고, 화면에 붙이는 bind만 뺀다
    SajuChart: Object.assign({}, require('../js/saju-chart.js'), { bind: function () {} }),
    getElementBalanceText: function () { return ''; },
    resolveCategoryMeaning: function () { return ''; },
    renderKeywordsAdviceHtml: function () { return ''; },
    // 5섹션 해석은 saju-interpret/ui-flows 테스트가 확인하고, 여기서는 표 계산만 본다
    interpretSaju: require('../js/saju-interpret.js').interpretSaju, renderSajuSections: function () { return ''; }, sajuBriefHtml: function () { return ''; }, renderResultLinks: function () { return ''; },
    SAJU_GROUP_LABEL: {}, SAJU_GROUP_ORDER: require('../js/saju-interpret.js').SAJU_GROUP_ORDER,
    renderReadingMeaning: function () { return ''; },
    renderPracticePlan: function () { return ''; },
    summaryEl: element(), newReadingButton: element(), shareButton: element(),
    birth: birth, saju: calc.calculateSaju(birth)
  });
  vm.runInNewContext(renderer + '\nshowSajuSummary(birth, saju);', context);
  return context.summaryEl.innerHTML;
}
const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
function monthly(html) {
  const start = html.indexOf('data-flow="wolun"');
  const flow = start === -1 ? '' : html.slice(start, html.indexOf('sc-read', start));
  return Array.from(flow.matchAll(/class="sc-step( current)?"[^>]*><span>([^<]+)<\/span><span class="sc-duo"><span[^>]*>(.)<\/span><span[^>]*>(.)<\/span>/g),
    function (m) { return { current: !!m[1], pillar: calc.CHEONGAN[STEMS.indexOf(m[3])] + calc.JIJI[BRANCHES.indexOf(m[4])], month: m[2] }; });
}
const autumn = render('2026-09-28T03:00:00Z', input);
assert.deepStrictEqual(monthly(autumn).map(function (m) { return m.month; }),
  ['2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월', '1월']);
assert.deepStrictEqual(monthly(autumn).map(function (m) { return m.pillar; }),
  ['경인', '신묘', '임진', '계사', '갑오', '을미', '병신', '정유', '무술', '기해', '경자', '신축']);
assert.deepStrictEqual(monthly(autumn).filter(function (m) { return m.current; }),
  [{ current: true, pillar: '정유', month: '9월' }]);
assert(autumn.indexOf('data-flow="seun"') > 0 && autumn.indexOf('data-flow="seun"') < autumn.indexOf('data-flow="wolun"'));
const unknown = render('2026-09-28T03:00:00Z', Object.assign({}, input, { timeUnknown: true }));
assert(!/data-flow=|월운|세운|대운/.test(unknown));
assert(!render('2021-09-28T03:00:00Z', input).includes('data-flow="wolun"'), 'no active daeun');

// One minute either side of the astronomical boundary avoids rounding noise.
const ipchun = calc.findIpchun(2026).getTime();
[
  { now: ipchun - 60000, year: 2025, pillar: '기축', month: '1월' },
  { now: ipchun + 60000, year: 2026, pillar: '경인', month: '2월' },
  // KST is already 2026 while UTC (and many host timezones) is still 2025.
  { now: '2025-12-31T15:30:00Z', year: 2025, pillar: '무자', month: '12월' }
].forEach(function (fixture) {
  // An adult fixture keeps the existing host-calendar age gate active in all
  // timezones, isolating the monthly KST year calculation from that old gate.
  const html = render(fixture.now, Object.assign({}, input, { year: 1990 }));
  assert.deepStrictEqual(monthly(html).filter(function (m) { return m.current; }),
    [{ current: true, pillar: fixture.pillar, month: fixture.month }], 'solar year at ' + fixture.now);
  assert(html.includes(fixture.year + '년 달마다의 흐름 (월운)'), 'explicit monthly solar year');
});
console.log('Monthly UI: 12 labels/pillars, ordering, highlighting, unknown time, inactive daeun, Ipchun and KST rollover passed');
