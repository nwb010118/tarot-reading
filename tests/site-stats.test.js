// 이용 통계 테스트: 정해 둔 것만, 정해 둔 항목만 보내는지, 운세 결과를 볼 때 한 번씩 세는지 확인한다.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { loadApp, wait, jsdomAvailable } = require('./helpers/load-app.js');
const { hitUrl, canCount } = require('../js/site-stats.js');
const read = function (file) { return fs.readFileSync(path.join(__dirname, '..', file), 'utf8'); };

const HOST = 'nwb010118.github.io';
const env = function (over) {
  return Object.assign({ hostname: HOST, webdriver: false, doNotTrack: null, globalPrivacyControl: undefined }, over);
};

// 코드가 비어 있거나 실제 주소가 아니거나 이용자가 거부했으면 세지 않는다
assert.strictEqual(canCount('', env()), false, 'no code');
assert.strictEqual(canCount('bad.example/x', env()), false, 'code must be a plain name');
assert.strictEqual(canCount('mycode', env()), true);
assert.strictEqual(canCount('mycode', env({ hostname: 'localhost' })), false, 'local preview');
assert.strictEqual(canCount('mycode', env({ webdriver: true })), false, 'automated browser');
assert.strictEqual(canCount('mycode', env({ doNotTrack: '1' })), false, 'do not track');
assert.strictEqual(canCount('mycode', env({ globalPrivacyControl: true })), false, 'global privacy control');

// 유입 주소는 물음표·# 뒤를 떼고 보낸다(공유 링크에 기기 식별 값 일부가 들어갈 수 있음)
const visit = new URL(hitUrl('mycode', 'visit', { referrer: 'https://' + HOST + '/tarot-reading/?d=secret#x=secret', width: 390 }));
assert.strictEqual(visit.origin + visit.pathname, 'https://mycode.goatcounter.com/count');
assert.strictEqual(visit.searchParams.get('p'), '/tarot-reading/newyear-2027.html');
assert.strictEqual(visit.searchParams.get('r'), 'https://' + HOST + '/tarot-reading/');
assert.ok(!visit.href.includes('secret'));

['done', 'image', 'pdf', 'share'].forEach(function (name) {
  const hit = new URL(hitUrl('mycode', name, { referrer: 'https://example.com/', width: 390 }));
  assert.deepStrictEqual(Array.from(hit.searchParams.keys()).sort(), ['e', 'p', 'rnd', 's', 't'], name + ' fields');
  assert.strictEqual(hit.searchParams.get('p'), 'newyear-2027-' + name);
  assert.strictEqual(hit.searchParams.get('e'), 'true');
});
['tarot', 'saju', 'zodiac', 'ddi', 'compatibility'].forEach(function (name) {
  const hit = new URL(hitUrl('mycode', name, { referrer: 'https://example.com/', width: 390 }));
  assert.deepStrictEqual(Array.from(hit.searchParams.keys()).sort(), ['e', 'p', 'rnd', 's', 't'], name + ' fields');
  assert.strictEqual(hit.searchParams.get('p'), 'reading-' + name);
});
const home = new URL(hitUrl('mycode', 'home', { referrer: 'https://m.search.naver.com/search?query=secret', width: 390 }));
assert.strictEqual(home.searchParams.get('p'), '/tarot-reading/');
assert.strictEqual(home.searchParams.get('r'), 'https://m.search.naver.com/search');
assert.strictEqual(home.searchParams.get('e'), null);
assert.strictEqual(hitUrl('mycode', '19950520', { referrer: '', width: 390 }), null, 'unknown names are dropped');

// 외부 측정 스크립트는 생년월일 입력칸이 있는 페이지에 불러오지 않는다
assert.ok(!read('index.html').includes('gc.zgo.at'), 'no counter script on the first page');
assert.ok(!/<script[^>]+src="(?:https?:)?\/\//.test(read('newyear-2027.html')), 'no external script on the page');
// 방침에 통계 안내가 있어야 한다
const legal = read('legal.html');
assert.ok(legal.includes('GoatCounter') && legal.includes('8시간') && legal.includes('독일'), 'policy explains the statistics');
assert.ok(!legal.includes('자체 분석 도구(예: Google Analytics)나 추적 픽셀을 운영하지 않습니다'), 'old claim is gone');

// 실제 화면: 결과를 볼 때만 운세 이름 하나로 한 번 세고, 입력 오류와 공유받은 결과는 세지 않는다
async function screens() {
  const counted = [];
  // 페이지가 열리는 순간의 집계까지 보려고 SiteStats가 만들어질 때 바꿔 끼운다
  const watch = function (window) {
    Object.defineProperty(window, 'SiteStats', {
      get: function () { return { count: function () { counted.push(Array.from(arguments)); } }; }, set: function () {}
    });
  };
  const app = await loadApp({ init: watch });
  assert.deepStrictEqual(counted, [['home']], 'opening the first page is one visit');
  const read1 = async function (mode, setup) {
    counted.length = 0;
    app.click('.mode-btn[data-mode="' + mode + '"]');
    if (setup) setup();
    app.click('#draw-button');
    await wait(40);
  };
  const again = async function () { app.click('#new-reading-button'); await wait(30); };

  await read1('ddi', function () { app.type('#birth-date-input', ''); });
  assert.deepStrictEqual(counted, [], 'an input error is not counted');
  await read1('ddi', function () { app.type('#birth-date-input', '19950520'); });
  assert.deepStrictEqual(counted, [['ddi']]);
  await again();
  await read1('zodiac');
  assert.deepStrictEqual(counted, [['zodiac']]);
  await again();
  await read1('compatibility');
  assert.deepStrictEqual(counted, [['compatibility']]);
  await again();
  await read1('saju', function () { app.type('#saju-date-input', '19900515'); app.type('#saju-time-input', '1030'); });
  assert.deepStrictEqual(counted, [['saju']]);
  await again();
  await read1('tarot', function () { app.click('.spread-btn[data-spread="3"]'); });
  assert.deepStrictEqual(counted, [], 'tarot is counted when the last card is turned');
  app.qa('.card').forEach(function (el) { el.click(); });
  await wait(40);
  assert.deepStrictEqual(counted, [['tarot']]);
  app.click('#share-button');
  await wait(60);
  const link = app.window.__copied.match(/https?:\S+/)[0];
  assert.deepStrictEqual(app.errors, []);
  app.close();

  counted.length = 0;
  const viewer = await loadApp({ hash: link.slice(link.indexOf('#')), init: watch });
  await wait(40);
  assert.ok(viewer.text('#summary').length > 50, 'shared result is shown');
  assert.deepStrictEqual(counted, [['home']], 'a shared result is a visit, not a reading');
  viewer.close();
  console.log('site-stats ok');
}
if (jsdomAvailable()) screens().catch(function (err) { console.error(err); process.exit(1); });
else console.log('SKIP site-stats screens: jsdom is not installed');
