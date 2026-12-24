// 생년월일과 시각은 고르지 않고 숫자로 적는다. 읽는 규칙과, 실제 화면에서 적은 값이 그대로 계산에 쓰이는지 본다.
const assert = require('assert');
const { isSolarDate, BirthTime } = require('../js/birth-input.js');
const { loadApp, wait, jsdomAvailable } = require('./helpers/load-app.js');

// 시각 읽기: 네 자리 숫자와 구분 기호가 있는 꼴만 받는다
[['1430', 14, 30], ['0930', 9, 30], ['0000', 0, 0], ['2359', 23, 59], [' 1430 ', 14, 30], ['14:30', 14, 30], ['9:05', 9, 5], ['14시 30분', 14, 30]].forEach(function (c) {
  assert.deepStrictEqual(BirthTime.parse(c[0]), { hour: c[1], minute: c[2] }, c[0]);
});
['', null, '9', '14', '143', '930', '2400', '1260', '14300', '오후 2:30', '2:30 PM', '14:3'].forEach(function (t) {
  assert.strictEqual(BirthTime.parse(t), null, 'rejected: ' + t);
});
[['0000', '밤 12시'], ['0030', '밤 12시 30분'], ['0100', '오전 1시'], ['1159', '오전 11시 59분'], ['1200', '낮 12시'], ['1205', '낮 12시 5분'], ['1430', '오후 2시 30분'], ['2300', '오후 11시']].forEach(function (c) {
  assert.strictEqual(BirthTime.label(BirthTime.parse(c[0])), c[1]);
});
assert.ok(isSolarDate(2024, 2, 29) && isSolarDate(1995, 12, 31));
assert.ok(!isSolarDate(2023, 2, 29) && !isSolarDate(1995, 2, 30) && !isSolarDate(1995, 13, 1) && !isSolarDate(1995, 0, 1) && !isSolarDate(1995, 5, 0));

if (!jsdomAvailable()) { console.log('SKIP birth-input: jsdom is not installed'); process.exit(0); }

const TYPED = {
  'index.html': ['birth-date-input', 'saju-date-input', 'saju-time-input', 'compat-ddi-date1-input', 'compat-ddi-date2-input',
    'compat-saju-date1-input', 'compat-saju-date2-input', 'compat-saju-time1-input', 'compat-saju-time2-input'],
  'newyear-2027.html': ['ny-date', 'ny-time']
};

(async function () {
  for (const [page, id, unknown] of [['index.html', 'saju-time-input', '#time-unknown-checkbox'], ['newyear-2027.html', 'ny-time', '#ny-time-unknown']]) {
    const app = await loadApp({ page: page });
    assert.strictEqual(app.qa('input[type="date"], input[type="time"], select').length, 0, page + ' 고르는 칸이 남아 있지 않다');
    TYPED[page].forEach(function (name) {
      const el = app.q('#' + name);
      assert.ok(el.type === 'text' && el.inputMode === 'numeric' && el.placeholder, name + ' 숫자 자판으로 적는다');
      assert.ok(!el.name, name + ' 주소창에 붙지 않게 name을 두지 않는다');
      assert.ok(app.q('label[for="' + name + '"]').textContent.trim(), name + ' 이름표가 있다');
    });
    // 적은 시각을 말로 읽어 준다
    assert.ok(app.text('#' + id + '-hint').includes('1430'));
    app.type('#' + id, '0230');
    assert.strictEqual(app.text('#' + id + '-hint'), '오전 2시 30분으로 볼게요.');
    app.type('#' + id, '1400');
    assert.strictEqual(app.text('#' + id + '-hint'), '오후 2시로 볼게요.');
    app.type('#' + id, '140');
    assert.ok(app.text('#' + id + '-hint').includes('1430'), '덜 적은 시각은 읽어 주지 않는다');
    app.type('#' + id, '2213');
    app.click(unknown);
    assert.ok(app.q('#' + id).disabled);
    app.click(unknown);
    assert.ok(!app.q('#' + id).disabled && app.q('#' + id).value === '2213');
    assert.deepStrictEqual(app.errors, []);
    app.close();
  }

  // 사주: 적은 날짜와 시각이 그대로 쓰이고, 잘못 적으면 까닭을 알려 준다
  const app = await loadApp();
  const draw = async function () { app.click('#draw-button'); await wait(60); };
  const rejects = async function (selector, pattern, label) {
    await draw();
    assert.ok(app.visible(selector) && pattern.test(app.text(selector)), label + ': ' + app.text(selector));
    assert.ok(app.visible('#screen-start'), label + ' 결과로 넘어가지 않는다');
  };
  app.click('.mode-btn[data-mode="saju"]');
  await rejects('#saju-error', /생년월일을 입력/, '빈 날짜');
  app.type('#saju-date-input', '931209');
  await rejects('#saju-error', /숫자 8자리/, '여섯 자리 날짜');
  app.type('#saju-date-input', '19930230');
  await rejects('#saju-error', /없는 날짜/, '2월 30일');
  app.type('#saju-date-input', '19931209');
  await rejects('#saju-error', /시각을 입력/, '빈 시각');
  app.type('#saju-time-input', '1013a');
  await rejects('#saju-error', /숫자 4자리/, '잘못 적은 시각');
  app.type('#saju-time-input', '1013');
  await draw();
  assert.strictEqual(app.qa('.sc-tile').map(function (t) { return t.childNodes[0].textContent; }).join(''), '己巳甲子甲子癸酉');
  app.close();

  // 양력과 음력을 바꿔도 적어 둔 날짜는 그대로 남는다
  const lunar = await loadApp();
  lunar.click('.mode-btn[data-mode="saju"]');
  lunar.type('#saju-date-input', '19900230');
  lunar.click('[data-calendar-type="lunar"]');
  assert.ok(lunar.visible('#intercalation-select') && lunar.q('#saju-date-input').value === '19900230');
  lunar.type('#saju-time-input', '0900');
  lunar.click('#draw-button');
  await wait(60);
  assert.ok(lunar.visible('#screen-reading'), '음력 2월 30일은 있는 날짜다: ' + lunar.text('#saju-error'));
  lunar.close();

  // 띠: 연도를 따로 묻지 않고 생년월일 한 칸으로 본다. 생일을 모르면 연도만 적어도 된다
  const ddi = await loadApp();
  assert.strictEqual(ddi.qa('#ddi-select input').length, 1, '띠는 한 칸');
  assert.strictEqual(ddi.qa('#compat-ddi-group input').length, 2, '띠 궁합은 한 사람에 한 칸');
  ddi.click('.mode-btn[data-mode="ddi"]');
  const hint = ddi.text('#ddi-result');
  assert.ok(ddi.visible('#ddi-result') && /1995처럼 연도만/.test(hint), hint);
  [['1995', /^1995년생 → 돼지띠.+1~2월생은 생일까지/], ['19950520', /^1995년생 → 돼지띠$/],
    ['19950120', /^1995년 1월 20일생은 설날\(1월 31일\) 이전이라 1994년 개띠/], ['1995-01-20', /1994년 개띠/]].forEach(function (c) {
    ddi.type('#birth-date-input', c[0]);
    assert.ok(c[1].test(ddi.text('#ddi-result')), c[0] + ': ' + ddi.text('#ddi-result'));
  });
  const nextYear = new Date().getFullYear() + 1;
  for (const [text, pattern] of [['', /생년월일을 입력/], ['95', /숫자 8자리/], ['199501', /숫자 8자리/], ['1990.5', /숫자 8자리/], ['19950230', /없는 날짜/],
    ['19950020', /없는 날짜/], ['1899', /1900년부터/], ['18991231', /1900년부터/], [String(nextYear), /1900년부터/], [nextYear + '0101', /오늘 이후/]]) {
    ddi.type('#birth-date-input', text);
    assert.strictEqual(ddi.text('#ddi-result'), hint, text + ' 띠를 말하지 않고 적는 법을 알려 준다');
    ddi.click('#draw-button');
    await wait(30);
    assert.ok(ddi.visible('#screen-start') && ddi.visible('#ddi-error') && pattern.test(ddi.text('#ddi-error')), text + ': ' + ddi.text('#ddi-error'));
  }
  ddi.type('#birth-date-input', '19950120');
  assert.ok(!ddi.visible('#ddi-error'), '고쳐 적으면 오류가 사라진다');
  ddi.click('#draw-button');
  await wait(60);
  assert.ok(ddi.text('#summary').includes('띠를 정한 연도: 1994년 → 개띠') && ddi.text('#summary').includes('1995년 1월 20일생은 설날'), '적은 연도와 띠의 연도가 다른 까닭을 함께 알려 준다');
  ddi.click('#new-reading-button');
  assert.ok(ddi.q('#birth-date-input').value === '' && ddi.text('#ddi-result') === hint, '새로 시작하면 처음 안내로 돌아간다');
  ddi.click('.mode-btn[data-mode="ddi"]');
  ddi.type('#birth-date-input', '1995');
  ddi.click('#draw-button');
  await wait(60);
  assert.ok(ddi.text('#summary').includes('띠를 정한 연도: 1995년 → 돼지띠') && ddi.text('#summary').includes('연도만 적으면 그 해의 띠'));
  // 뒤로 가기로 칸의 값만 되살아나면 입력 신호가 오지 않는다. 그래도 누를 때 적혀 있는 값으로 본다
  ddi.click('#new-reading-button');
  ddi.click('.mode-btn[data-mode="ddi"]');
  ddi.q('#birth-date-input').value = '19950120';
  ddi.click('#draw-button');
  await wait(60);
  assert.ok(ddi.visible('#screen-reading') && ddi.text('#summary').includes('띠를 정한 연도: 1994년 → 개띠'), '되살아난 값: ' + ddi.text('#ddi-error'));
  ddi.close();

  // 띠 궁합: 두 사람 가운데 누구의 칸이 잘못됐는지 알려 주고, 생년월일과 연도만 적은 값을 섞어도 된다
  const compat = await loadApp();
  compat.click('.mode-btn[data-mode="compatibility"]');
  compat.click('[data-compat-subtype="ddi"]');
  for (const [text1, text2, pattern] of [['', '1997', /사람 1: 생년월일을 입력/], ['199', '1997', /사람 1: .*숫자 8자리/], ['1995', '', /사람 2: 생년월일을 입력/], ['1995', '19970230', /사람 2: 없는 날짜/]]) {
    compat.type('#compat-ddi-date1-input', text1);
    compat.type('#compat-ddi-date2-input', text2);
    compat.click('#draw-button');
    await wait(30);
    assert.ok(compat.visible('#compat-error') && pattern.test(compat.text('#compat-error')), text1 + ' × ' + text2 + ': ' + compat.text('#compat-error'));
  }
  compat.type('#compat-ddi-date1-input', '19950120');
  compat.type('#compat-ddi-date2-input', '1997');
  compat.click('#draw-button');
  await wait(60);
  assert.ok(compat.text('#summary').includes('1994년생 개띠 × 1997년생 소띠'), compat.text('#compat-error'));
  compat.click('#new-reading-button');
  assert.ok(compat.q('#compat-ddi-date1-input').value === '' && compat.q('#compat-ddi-date2-input').value === '');

  // 사주 궁합: 시각은 비워 둘 수 있지만, 적었다면 읽을 수 있어야 한다
  compat.click('.mode-btn[data-mode="compatibility"]');
  compat.click('[data-compat-subtype="saju"]');
  compat.type('#compat-saju-date1-input', '19950520');
  compat.type('#compat-saju-date2-input', '19970115');
  compat.type('#compat-saju-time2-input', '930');
  compat.click('#draw-button');
  await wait(60);
  assert.ok(compat.visible('#compat-error') && /사람 2의 태어난 시각/.test(compat.text('#compat-error')), compat.text('#compat-error'));
  compat.type('#compat-saju-time2-input', '0930');
  compat.click('#draw-button');
  await wait(60);
  assert.ok(compat.visible('#screen-reading'), compat.text('#compat-error'));
  [app, lunar, ddi, compat].forEach(function (a) { assert.deepStrictEqual(a.errors, []); });
  compat.close();
  console.log('birth-input ok');
})().catch(function (e) { console.error(e); process.exit(1); });
