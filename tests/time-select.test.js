// 태어난 시각은 오전·오후 없이 0~23시로 고른다. 실제 두 화면에서 고르는 칸이 입력값과 함께 움직이는지 본다.
const assert = require('assert');
const { loadApp, wait, jsdomAvailable } = require('./helpers/load-app.js');
if (!jsdomAvailable()) { console.log('SKIP time-select: jsdom is not installed'); process.exit(0); }

(async function () {
  for (const [page, id, unknown] of [['index.html', 'saju-time-input', '#time-unknown-checkbox'], ['newyear-2027.html', 'ny-time', '#ny-time-unknown']]) {
    const app = await loadApp({ page: page });
    const hour = app.q('#' + id + '-hour');
    const minute = app.q('#' + id + '-minute');
    assert.strictEqual(app.qa('input[type="time"]').length, 0, page + ' 오전·오후가 붙는 입력칸이 없다');
    assert.deepStrictEqual(Array.from(hour.options).map(function (o) { return o.textContent; }),
      ['시 선택'].concat(Array.from({ length: 24 }, function (_, i) { return i + '시'; })));
    assert.strictEqual(minute.options.length, 60);
    assert.ok(!hour.name && !minute.name, '주소창에 시각이 붙지 않게 name을 두지 않는다');
    assert.strictEqual(app.q('#' + id).value, '');
    app.type('#' + id + '-hour', '22');
    assert.strictEqual(app.q('#' + id).value, '22:00');
    app.type('#' + id + '-minute', '13');
    assert.strictEqual(app.q('#' + id).value, '22:13');
    app.click(unknown);
    assert.ok(hour.disabled && minute.disabled);
    app.click(unknown);
    assert.ok(!hour.disabled && hour.value === '22' && minute.value === '13');
    app.type('#' + id + '-hour', '');
    assert.strictEqual(app.q('#' + id).value, '');
    assert.deepStrictEqual(app.errors, []);
    app.close();
  }
  // 고른 시각으로 사주가 나오고, 다시 보기에서는 비워진다
  const app = await loadApp();
  app.click('.mode-btn[data-mode="saju"]');
  app.type('#saju-date-input', '1993-12-09');
  app.type('#saju-time-input-hour', '10');
  app.type('#saju-time-input-minute', '13');
  app.click('#draw-button');
  await wait(60);
  assert.strictEqual(app.qa('.sc-tile').map(function (t) { return t.childNodes[0].textContent; }).join(''), '己巳甲子甲子癸酉');
  assert.deepStrictEqual(app.errors, []);
  app.close();
  console.log('time-select ok');
})().catch(function (e) { console.error(e); process.exit(1); });
