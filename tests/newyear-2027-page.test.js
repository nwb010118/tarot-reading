// 신년 리포트 화면 테스트: 소개 글이 계산 결과와 같은지, 입력 → 리포트 → 공유 → 뒤로 가기가 되는지,
// 생년월일시가 주소·저장소·공유 글·이미지에 새지 않는지 확인한다.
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
assert.deepStrictEqual(findBannedPhrases(visible), [], 'intro page wording');
assert.ok(index.includes('href="newyear-2027.html"'), 'home links to the report');
// 자바스크립트가 꺼져 있어도 폼 전송으로 주소창에 생일이 붙지 않도록 날짜·시간 칸에는 name을 두지 않는다
['ny-date', 'ny-time', 'ny-time-unknown', 'ny-leap'].forEach(function (id) {
  assert.ok(!/ name=/.test(new RegExp('<input[^>]*id="' + id + '"[^>]*>').exec(html)[0]), id + ' has no name');
});

async function main() {
  if (!jsdomAvailable()) { console.log('SKIP newyear-2027-page: jsdom not installed'); return; }
  const app = await loadApp({ page: PAGE });
  const w = app.window;
  let printed = 0;
  let cardSpec = null;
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
  app.type('#ny-time', '10:30');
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
  assert.ok(app.text('.ny-birth').includes('양력 1995년 5월 20일 오전 10시 30분'));
  assert.ok(app.text('.ny-one').includes(sample.cover));
  assert.ok(!/undefined|null|NaN|\[object/.test(app.text('#ny-report')), 'no broken values');

  // 생년월일시가 새는 곳이 없어야 한다
  act('share');
  await wait(20);
  const leak = /1995|0520|5월 20일|10시|10:30/;
  assert.ok(w.__copied.includes('https://nwb010118.github.io/tarot-reading/newyear-2027.html'), 'share has the page link');
  assert.ok(w.__copied.includes(sample.cover) && w.__copied.includes(sample.three[0].headline), 'share has the summary');
  assert.ok(!leak.test(w.__copied), 'share text has no birth data: ' + w.__copied);
  assert.ok(cardSpec && !leak.test(JSON.stringify(cardSpec)), 'image has no birth data');
  assert.strictEqual(w.location.href, 'http://localhost/' + PAGE, 'address unchanged');
  assert.strictEqual(w.localStorage.length, 0, 'nothing stored');
  assert.ok(!leak.test(JSON.stringify(w.history.state)), 'history state has no birth data');
  assert.ok(!leak.test(w.document.title), 'title has no birth data');
  act('print');
  assert.strictEqual(printed, 1);

  // 단계 버튼은 주소와 화면 기록을 바꾸지 않는다
  const depth = w.history.length;
  app.click('.ny-stages button[data-month="4"]');
  assert.strictEqual(w.document.activeElement.id, 'ny-month-4');
  assert.strictEqual(w.history.length, depth);

  // 다시 보기(뒤로 가기) → 음력 윤달·시간 모름
  act('again');
  await wait(50);
  assert.ok(app.visible('#ny-start') && !app.visible('#ny-report'), 'back to the form');
  assert.strictEqual(app.q('#ny-date').value, '19950520', 'input is kept for editing');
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
  assert.ok(app.text('.ny-pillars').includes('모름'));
  assert.deepStrictEqual(app.errors, []);
  app.close();
  console.log('newyear-2027-page ok');
}

main().catch(function (e) { console.error(e); process.exit(1); });
