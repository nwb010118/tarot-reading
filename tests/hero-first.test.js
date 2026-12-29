// 첫 화면은 큰 그림을 먼저 받고 운세 파일을 나중에 받는다. 그 사이에 누른 버튼도 잊지 않는다.
const assert = require('assert');
const { loadApp, wait, jsdomAvailable } = require('./helpers/load-app.js');

const slowHero = function (window) {
  Object.defineProperty(window.HTMLImageElement.prototype, 'complete', { get: function () { return false; }, configurable: true });
};
const untilReady = async function (app) { for (let i = 0; i < 200 && !app.window.homeReady; i += 1) await wait(25); return !!app.window.homeReady; };

(async function () {
  if (!jsdomAvailable()) { console.log('hero-first tests skipped (jsdom 없음)'); return; }

  const waiting = await loadApp({ beforeHero: true, init: slowHero });
  assert.ok(!waiting.window.loadTarotFull, '그림이 오기 전에는 운세 파일을 받지 않는다');
  waiting.click('.mode-btn[data-mode="zodiac"]');
  assert.ok(await untilReady(waiting), '먼저 누르면 바로 받기 시작한다');
  await wait(50);
  assert.ok(waiting.q('.mode-btn[data-mode="zodiac"]').classList.contains('selected'), '먼저 누른 버튼이 준비된 뒤 눌린다');
  assert.deepStrictEqual(waiting.errors, []);
  waiting.close();

  const linked = await loadApp({ beforeHero: true, init: slowHero, hash: '#saju' });
  assert.ok(await untilReady(linked), '링크로 들어오면 기다리지 않는다');
  assert.ok(linked.q('.mode-btn[data-mode="saju"]').classList.contains('selected'));
  linked.close();

  const stuck = await loadApp({ beforeHero: true, init: slowHero });
  await wait(3200);
  assert.ok(stuck.window.homeReady, '그림이 끝내 안 와도 운세는 열린다');
  stuck.close();
  console.log('hero-first tests passed');
})().catch(function (err) { console.error(err); process.exit(1); });
