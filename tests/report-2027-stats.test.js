// 신년 리포트 이용 통계 테스트: 정해 둔 다섯 가지만, 정해 둔 항목만 보내는지 확인한다.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { hitUrl, canCount } = require('../js/report-2027-stats.js');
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
assert.strictEqual(hitUrl('mycode', '19950520', { referrer: '', width: 390 }), null, 'unknown names are dropped');

// 외부 측정 스크립트는 생년월일 입력칸이 있는 페이지에 불러오지 않는다
assert.ok(!/<script[^>]+src="(?:https?:)?\/\//.test(read('newyear-2027.html')), 'no external script on the page');
// 방침에 통계 안내가 있어야 한다
const legal = read('legal.html');
assert.ok(legal.includes('GoatCounter') && legal.includes('8시간') && legal.includes('독일'), 'policy explains the statistics');
assert.ok(!legal.includes('자체 분석 도구(예: Google Analytics)나 추적 픽셀을 운영하지 않습니다'), 'old claim is gone');
console.log('report-2027-stats ok');
