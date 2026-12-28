// 신년 리포트 화면 테스트: 소개 글이 계산 결과와 같은지, 입력 → 리포트 → 공유 → 뒤로 가기가 되는지,
// 생년월일시와 성별이 주소·저장소·공유 글·이미지에 새지 않는지 확인한다.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Report = require('../js/report-2027.js');
const { REPORT_2027_TEXT } = require('../data/report-2027.js');
const { findBannedPhrases } = require('./helpers/banned-phrases.js');
const { loadApp, wait, jsdomAvailable } = require('./helpers/load-app.js');

const PAGE = 'newyear-2027.html';
const html = fs.readFileSync(path.join(__dirname, '..', PAGE), 'utf8');
const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// 소개 글: 표와 한 줄 문장은 리포트 데이터와 늘 같아야 한다
const sample = Report.build({ calendar: 'solar', year: 1995, month: 5, day: 20, hour: 10, minute: 30 });
sample.months.forEach(function (m) {
  assert.ok(html.includes('<tr><td>' + m.term + '</td><td>' + m.range + '</td><td>' + m.pillar.name + '(' + m.pillar.hanja + ')</td></tr>'), 'month table row ' + m.term);
});
Report.ILGAN_KEYS.forEach(function (key) {
  assert.ok(html.includes('<span>' + REPORT_2027_TEXT.image[key] + '</span></dt><dd>' + REPORT_2027_TEXT.cover[key] + '</dd>'), 'ilgan line ' + key);
});
const visible = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
assert.deepStrictEqual(findBannedPhrases(visible.split('운명포켓').join('')), [], 'intro page wording');
assert.ok(index.includes('href="newyear-2027.html"'), 'home links to the report');
// 자바스크립트가 꺼져 있어도 폼 전송으로 주소창에 생일이 붙지 않도록 날짜·시간 칸에는 name을 두지 않는다
['ny-date', 'ny-time', 'ny-time-unknown', 'ny-leap'].forEach(function (id) {
  assert.ok(!/ name=/.test(new RegExp('<input[^>]*id="' + id + '"[^>]*>').exec(html)[0]), id + ' has no name');
});
// 성별은 둘 중 하나만 골라지도록 name이 필요하므로, 대신 어느 쪽인지 알 수 있는 value를 두지 않는다
['ny-male', 'ny-female'].forEach(function (id) {
  assert.ok(!/ (value|checked)/.test(new RegExp('<input[^>]*id="' + id + '"[^>]*>').exec(html)[0]), id + ' has no value and no default');
});

// 요약은 태어난 날의 글자만으로 만들고, 리포트 본문과 같은 문장이어야 한다
Report.ILGAN_KEYS.forEach(function (key) {
  const s = Report.summary(key);
  assert.ok(s.ilganName && s.ilganImage && s.cover && s.advice, 'summary ' + key);
});
assert.strictEqual(Report.summary('zzz'), null);

async function main() {
  if (!jsdomAvailable()) { console.log('SKIP newyear-2027-page: jsdom not installed'); return; }
  const app = await loadApp({ page: PAGE });
  const w = app.window;
  let printed = 0;
  let cardSpec = null;
  const counted = [];
  w.ReportStats.count = function () { counted.push(Array.from(arguments)); };
  w.scrollTo = function () {};
  w.print = function () { printed += 1; };
  w.renderShareCard = function (spec) { cardSpec = spec; return Promise.reject(new Error('no canvas')); };
  const submit = function () { app.q('#ny-form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); };
  const act = function (name) { app.click('#ny-report [data-act="' + name + '"]'); };
  const rejects = function (pattern, label) {
    submit();
    assert.ok(app.visible('#ny-error') && pattern.test(app.text('#ny-error')), label + ': ' + app.text('#ny-error'));
    assert.ok(!app.visible('#ny-report'), label + ' keeps the form');
  };

  rejects(/생년월일을 입력/, 'empty date');
  app.type('#ny-date', '1995');
  rejects(/숫자 8자리/, 'short date');
  app.type('#ny-date', '18990101');
  rejects(/1900년부터/, 'too old');
  app.type('#ny-date', '19950520');
  rejects(/시각을 입력/, 'missing time');
  assert.strictEqual(w.document.activeElement.id, 'ny-time');
  app.type('#ny-time', '930');
  rejects(/숫자 4자리/, 'three-digit time');
  assert.strictEqual(app.q('#ny-time').getAttribute('aria-invalid'), 'true');
  app.type('#ny-time', '1030');
  rejects(/성별을 골라/, 'missing gender');
  assert.strictEqual(w.document.activeElement.id, 'ny-male');
  app.click('#ny-female');
  assert.ok(!app.visible('#ny-error'), 'the message goes away once a gender is chosen');
  app.type('#ny-date', '19950230');
  rejects(/없는 날짜/, 'impossible date');
  const next = new Date(Date.now() + 2 * 86400000);
  if (next.getFullYear() === new Date().getFullYear()) {
    app.type('#ny-date', String(next.getFullYear() * 10000 + (next.getMonth() + 1) * 100 + next.getDate()));
    rejects(/오늘 이후/, 'future date');
  }

  // 양력 + 시간
  app.type('#ny-date', '19950520');
  submit();
  assert.ok(app.visible('#ny-report') && !app.visible('#ny-start'), 'report replaces the form');
  assert.strictEqual(app.qa('.ny-month').length, 12);
  assert.strictEqual(app.qa('.ny-area').length, 4);
  assert.strictEqual(app.qa('.ny-three li').length, 3);
  assert.ok(app.text('.ny-birth').includes('양력 1995년 5월 20일 10시 30분, 여자'), app.text('.ny-birth'));
  assert.deepStrictEqual(app.qa('#ny-report section > h3').map(function (h) { return h.textContent; }),
    ['내 사주 한눈에 보기', '10년 흐름 (대운)', '2027년 전체 흐름', '분야별 흐름', '달마다의 흐름', '올해 기억할 세 가지', '어떻게 계산했나요']);
  assert.ok(app.text('#ny-report').includes('갑신(甲申) 대운을 지납니다'), 'decade of a woman born in 1995');
  assert.ok(app.qa('.ny-area')[2].textContent.includes('신금인 여자의 연인과 배우자를 불 글자에서'), 'partner letter sits in the relationship part');
  assert.ok(app.text('.ny-one').includes(sample.cover));
  assert.ok(!/undefined|null|NaN|\[object/.test(app.text('#ny-report')), 'no broken values');

  // 생년월일시가 새는 곳이 없어야 한다
  act('share');
  await wait(20);
  const leak = /1995|0520|5월 20일|10시|10:30|1030|남자|여자|female/;
  assert.ok(w.__copied.includes('https://nwb010118.github.io/tarot-reading/newyear-2027.html'), 'share has the page link');
  assert.ok(w.__copied.includes(PAGE + '#r=' + sample.ilganKey + '\n'), 'share link carries only the day letter');
  assert.ok(w.__copied.includes(sample.cover) && w.__copied.includes(sample.three[0].headline), 'share has the summary');
  assert.ok(!leak.test(w.__copied), 'share text has no birth data: ' + w.__copied);
  assert.ok(cardSpec && !leak.test(JSON.stringify(cardSpec)), 'image has no birth data');
  assert.strictEqual(w.location.href, 'http://localhost/' + PAGE, 'address unchanged');
  assert.strictEqual(w.localStorage.length, 0, 'nothing stored');
  assert.ok(!leak.test(JSON.stringify(w.history.state)), 'history state has no birth data');
  assert.ok(!leak.test(w.document.title), 'title has no birth data');
  act('print');
  assert.strictEqual(printed, 1);
  act('image');
  await wait(20);
  assert.deepStrictEqual(counted, [['done'], ['share'], ['pdf'], ['image']], 'statistics get fixed names only, and failed input is not counted');

  // 단계 버튼은 주소와 화면 기록을 바꾸지 않는다
  const depth = w.history.length;
  app.click('.ny-stages button[data-month="4"]');
  assert.strictEqual(w.document.activeElement.id, 'ny-month-4');
  assert.strictEqual(w.history.length, depth);

  // 다시 보기(뒤로 가기) → 음력 윤달·시간 모름
  act('again');
  await wait(50);
  assert.ok(app.visible('#ny-start') && !app.visible('#ny-report'), 'back to the form');
  assert.ok(app.q('#ny-date').value === '19950520' && app.q('#ny-time').value === '1030' && app.q('#ny-female').checked, 'input is kept for editing');
  w.history.forward();
  await wait(50);
  assert.ok(app.visible('#ny-report'), 'forward shows the report again');
  w.history.back();
  await wait(50);

  app.click('#ny-lunar');
  assert.ok(app.visible('#ny-leap-row'), 'leap month option appears for lunar');
  app.click('#ny-leap');
  app.type('#ny-date', '19950515');
  rejects(/윤달이 아니에요/, 'wrong leap month');
  app.type('#ny-date', '19950815'); // 1995년은 윤8월
  app.click('#ny-time-unknown');
  assert.ok(app.q('#ny-time').disabled);
  submit();
  assert.ok(app.text('.ny-birth').includes('음력 윤달 1995년 8월 15일 시간 모름 (양력 1995년 '), app.text('.ny-birth'));
  assert.ok(!app.text('#ny-report').includes('대운을 지납니다') && app.text('#ny-report').includes('10년 흐름(대운)은 태어난 시각을 알아야'), 'no decade without the birth time');
  assert.ok(app.text('.ny-pillars').includes('모름'));
  assert.ok(!app.visible('#ny-shared'), 'no shared summary without a shared link');
  assert.deepStrictEqual(app.errors, []);
  app.close();

  // 공유 링크로 들어오면 보낸 사람의 요약이 보이고, 그대로 내 리포트를 만들 수 있다
  const guest = await loadApp({ page: PAGE, hash: '#r=' + sample.ilganKey });
  const g = guest.window;
  g.scrollTo = function () {};
  g.HTMLElement.prototype.scrollIntoView = function () {};
  g.renderShareCard = function () { return Promise.reject(new Error('no canvas')); };
  assert.ok(guest.visible('#ny-shared') && guest.visible('#ny-form'), 'summary and form are both shown');
  [sample.ilganName, sample.ilganImage, sample.cover, sample.three[0].headline].forEach(function (t) {
    assert.ok(guest.text('#ny-shared').includes(t), 'shared summary has ' + t);
  });
  guest.click('#ny-shared button');
  assert.strictEqual(g.document.activeElement.id, 'ny-date');
  guest.type('#ny-date', '19900101');
  guest.click('#ny-time-unknown');
  guest.click('#ny-male');
  guest.q('#ny-form').dispatchEvent(new g.Event('submit', { bubbles: true, cancelable: true }));
  assert.ok(guest.visible('#ny-report') && !guest.visible('#ny-start'), 'own report replaces the summary');
  assert.deepStrictEqual(guest.errors, []);
  guest.close();

  // 카카오톡 안에서는 내려받기와 인쇄가 막히므로, 저장했다고 하지 않고 되는 방법을 보여 준다
  const kakao = await loadApp({ page: PAGE });
  const k = kakao.window;
  let kakaoPrinted = 0;
  let downloads = 0;
  k.scrollTo = function () {};
  k.print = function () { kakaoPrinted += 1; };
  k.HTMLAnchorElement.prototype.click = function () { downloads += 1; };
  k.renderShareCard = function () { return Promise.resolve(new k.Blob(['x'], { type: 'image/png' })); };
  Object.defineProperty(k.navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 KAKAOTALK 25.9.0', configurable: true });
  kakao.type('#ny-date', '19950520');
  kakao.click('#ny-time-unknown');
  kakao.click('#ny-male');
  kakao.q('#ny-form').dispatchEvent(new k.Event('submit', { bubbles: true, cancelable: true }));
  await wait(20);
  kakao.click('#ny-report [data-act="image"]');
  await wait(100);
  assert.ok(/^data:image\/png/.test(kakao.q('.share-sheet img').src), 'image is shown for long press');
  assert.ok(!kakao.text('#ny-report').includes('저장했어요') && downloads === 0, 'no false success');
  k.document.dispatchEvent(new k.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.ok(!kakao.q('.share-sheet'), 'escape closes the sheet');
  kakao.click('#ny-report [data-act="print"]');
  assert.ok(kakao.text('.share-sheet').includes('PDF를 만들 수 없어요') && kakaoPrinted === 0);
  assert.strictEqual(kakao.qa('.share-sheet button').length, 2);
  assert.deepStrictEqual(kakao.errors, []);
  kakao.close();

  // 모르는 값이나 태그가 섞인 주소는 무시한다
  for (const hash of ['#r=zzz', '#r=constructor', '#r=<img src=x>', '#r=']) {
    const odd = await loadApp({ page: PAGE, hash: hash });
    assert.ok(!odd.visible('#ny-shared') && odd.visible('#ny-form'), 'ignored: ' + hash);
    odd.close();
  }
  console.log('newyear-2027-page ok');
}

main().catch(function (e) { console.error(e); process.exit(1); });
