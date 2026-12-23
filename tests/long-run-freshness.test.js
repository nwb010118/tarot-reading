// 매일 오는 사람이 석 달 가까이 같은 분야 글을 다시 읽지 않는지, 사주 요약과 타로 짝 풀이가 나오는지 확인한다
const assert = require('assert');
const { FlowReading } = require('../js/flow-reading.js');
const { loadApp } = require('./helpers/load-app.js');

const date = function (i) { return new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10); };
[['ddi', 95, function (d) { return FlowReading.ddiReading('horse', d, 'today', ['u']); }],
  ['zodiac', 75, function (d) { return FlowReading.zodiacReading('leo', d, 'today', ['u']); }],
  ['saju', 95, function (d) { return FlowReading.sajuReading({ stemIdx: 0, branchIdx: 4 }, d, 'today', ['u']); }]
].forEach(function (m) {
  const last = {};
  for (let i = 0; i < 210; i += 1) {
    m[2](date(i)).areas.forEach(function (a) {
      const k = a.label + a.text;
      assert.ok(last[k] === undefined || i - last[k] >= m[1], m[0] + ' 분야 글이 ' + (i - last[k]) + '일 만에 되풀이됨: ' + a.text);
      last[k] = i;
    });
  }
});

(async function () {
  const app = await loadApp();
  app.click('.mode-btn[data-mode="saju"]');
  app.type('#saju-date-input', '1993-12-09');
  app.type('#saju-time-input-hour', '10');
  app.type('#saju-time-input-minute', '13');
  app.click('#draw-button');
  const brief = app.q('.saju-brief');
  assert.strictEqual(brief.querySelectorAll('dl > div').length, 6);
  assert.ok(!/undefined|NaN/.test(brief.textContent));
  assert.ok(brief.textContent.replace(/\s/g, '').length < 320, '요약은 짧아야 한다');
  brief.querySelectorAll('[data-jump]').forEach(function (b) { assert.ok(app.q('#summary ' + b.dataset.jump), b.textContent + ' 자리가 있다'); });
  const seun = app.q('#summary .sc-seun');
  assert.ok(!seun.open);
  brief.querySelector('[data-jump=".sc-seun"]').click();
  assert.ok(seun.open, '누르면 접힌 풀이가 펼쳐진다');

  app.click('#new-reading-button');
  app.click('.mode-btn[data-mode="tarot"]');
  app.click('.spread-btn[data-spread="10"]');
  app.click('#draw-button');
  app.click('.flip-all');
  assert.strictEqual(app.q('#summary').querySelectorAll('.tarot-pairs dd').length, 3);
  const direct = await loadApp({ hash: '#ddi' });
  assert.ok(direct.q('.mode-btn[data-mode="ddi"]').classList.contains('selected'), '#ddi로 들어오면 띠운세가 골라진다');
  assert.ok(!direct.q('#flow-details').hidden && direct.q('#flow-choice').hidden, '입력 화면이 바로 열린다');
  assert.deepStrictEqual(direct.errors, []);
  console.log('long-run-freshness tests passed');
  process.exit(0);
}()).catch(function (e) { console.error(e); process.exit(1); });
