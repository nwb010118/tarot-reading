// 5장·10장 타로, 이별 질문, 궁합 관계·시각, 기간 선택, 나중에 불러오는 타로 글을 실제 화면으로 확인한다
const assert = require('assert');
const { loadApp, wait, jsdomAvailable } = require('./helpers/load-app.js');
const { TAROT_BREAKUP } = require('../data/tarot-spreads.js');

async function tarot() {
  const app = await loadApp();
  for (const n of [5, 10]) {
    app.click('.mode-btn[data-mode="tarot"]');
    app.click('.spread-btn[data-spread="' + n + '"]');
    app.type('#question-input', n === 5 ? '헤어진 사람에게 연락이 올까요?' : '이직해도 될까요?');
    app.click('#draw-button');
    assert.strictEqual(app.qa('.card .card-pos').length, n);
    app.click('.flip-all');
    await wait(40);
    const text = app.text('#summary');
    assert.strictEqual(app.qa('#summary .reading-detail h4').filter(function (h) { return /^\d+\. /.test(h.textContent); }).length, n);
    if (n === 5) {
      assert.ok(text.includes('카드로 알 수 없습니다'), '이별 질문에는 단정하지 않는 안내');
      assert.ok(!/함께 살거나|미래를 약속/.test(text), '커플 문장을 쓰지 않는다');
    }
    app.window.__copied = null;
    app.click('#share-button');
    await wait(60);
    const link = (app.window.__copied || '').match(/https?:\S+/);
    assert.ok(link && link[0].includes('#share='), '공유 링크');
    assert.ok(!decodeURIComponent(link[0]).includes('헤어진'), '질문은 링크에 넣지 않는다');
    const viewer = await loadApp({ hash: link[0].slice(link[0].indexOf('#')) });
    await wait(40);
    const body = function (a) { return a.qa('#summary .reading-detail').map(function (e) { return e.textContent; }).join('|'); };
    if (n === 10) assert.strictEqual(body(viewer), body(app), '공유 링크가 같은 풀이를 보여 준다');
    else {
      // 카드 글에도 '연락' 같은 낱말이 우연히 나올 수 있어, 이별 질문에만 쓰는 글이 있는지 본다
      const only = [TAROT_BREAKUP.note].concat(TAROT_BREAKUP.upright, TAROT_BREAKUP.reversed);
      const seen = app.window.__copied + body(viewer);
      assert.ok(!/이별|헤어진/.test(app.window.__copied) && !only.some(function (s) { return seen.includes(s); }), '이별을 물었다는 사실이 받는 사람에게 드러나지 않는다');
      assert.strictEqual(viewer.qa('.card').length, 5);
    }
    viewer.close();
    app.click('#new-reading-button');
    await wait(30);
  }
  assert.deepStrictEqual(app.errors, []);
  app.close();
}

async function lazy() {
  const app = await loadApp({ lazyTarot: true });
  assert.ok(app.q('#daily-card').textContent.trim().length > 0, '오늘의 카드는 긴 글 없이도 보인다');
  app.click('#category-select button[data-category="career"]');
  app.click('#draw-button');
  assert.ok(app.q('#draw-button').disabled, '글을 받는 동안 단추를 잠근다');
  for (let i = 0; i < 40 && !app.q('.card'); i += 1) await wait(50);
  app.click('.card');
  await wait(40);
  assert.ok(app.text('#summary').includes('질문에 대한 조언'));
  assert.ok(!app.q('#draw-button').disabled);
  assert.deepStrictEqual(app.errors, []);
  app.close();
}

async function compat() {
  const app = await loadApp();
  const results = {};
  for (const relation of ['lover', 'friend', 'family', 'coworker']) {
    app.click('.mode-btn[data-mode="compatibility"]');
    app.click('.compat-subtype-btn[data-compat-subtype="saju"]');
    app.click('.compat-relation-btn[data-relation="' + relation + '"]');
    app.type('#compat-saju-date1-input', '1990-05-15');
    app.type('#compat-saju-date2-input', '1992-08-20');
    if (relation === 'friend') app.type('#compat-saju-time1-input', '10:30');
    app.click('#draw-button');
    await wait(40);
    results[relation] = app.text('#summary');
    app.click('#new-reading-button');
    await wait(20);
  }
  assert.strictEqual(new Set(Object.values(results)).size, 4, '관계마다 풀이가 다르다');
  assert.ok(results.coworker.includes('동료 사이로 보면') && results.lover.includes('연인·부부 사이로 보면'));
  assert.ok(results.lover.includes('서로 채워 주는 기운'));
  assert.deepStrictEqual(app.errors, []);
  app.close();
}

async function periods() {
  const app = await loadApp();
  for (const mode of ['zodiac', 'ddi', 'saju']) {
    const seen = new Set();
    for (const p of ['today', 'week', 'month', 'month3', 'month6', 'year']) {
      app.click('.mode-btn[data-mode="' + mode + '"]');
      if (mode === 'ddi') app.type('#birth-date-input', '1990');
      if (mode === 'saju') { app.type('#saju-date-input', '1990-05-15'); if (!app.q('#time-unknown-checkbox').checked) app.click('#time-unknown-checkbox'); }
      const btn = app.q('#period-select [data-period="' + p + '"]');
      assert.ok(!btn.disabled, mode + '는 주제를 고르지 않아도 기간을 고를 수 있다');
      btn.click();
      app.click('#draw-button');
      await wait(20);
      seen.add(app.text(mode === 'saju' ? '#summary .saju-sec' : '#summary .' + mode + '-day'));
      app.click('#new-reading-button');
      await wait(10);
      assert.ok(app.q('#period-select [data-period="today"]').classList.contains('selected'), '새 리딩은 오늘부터');
    }
    assert.strictEqual(seen.size, 6, mode + ' 기간마다 다르다');
  }
  app.click('.mode-btn[data-mode="tarot"]');
  assert.ok(app.q('#period-select [data-period="year"]').disabled, '타로는 주제를 고른 뒤에 연다');
  app.close();
}

if (!jsdomAvailable()) console.log('jsdom이 없어 건너뜀');
else Promise.all([tarot(), lazy(), compat(), periods()]).then(function () { console.log('new-readings-ui tests passed'); process.exit(0); })
  .catch(function (e) { console.error(e); process.exit(1); });
