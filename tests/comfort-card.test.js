// 위로 카드: 어떤 말에 보여 주는지, 어떤 카드와 글이 나오는지 확인한다.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { classifyQuestion } = require('../js/question-intent.js');
const { COMFORT_TEXTS, COMFORT_EXCLUDED, COMFORT_INTRO, pickComfortCardId } = require('../data/comfort-data.js');

const deck = JSON.parse(vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../data/tarot-base.js'), 'utf8') + ';JSON.stringify(TAROT_BASE_DECK)'));

// 카드: 뺀 13장 말고는 78장이 모두 있고, 뺀 카드는 나오지 않는다
assert.strictEqual(COMFORT_EXCLUDED.length, 13);
assert.deepStrictEqual(Object.keys(COMFORT_TEXTS).concat(COMFORT_EXCLUDED).sort(), deck.map(function (c) { return c.cardId; }).sort());
const seen = new Set();
for (let i = 0; i < 65; i += 1) seen.add(pickComfortCardId(null, function () { return (i + 0.5) / 65; }));
assert.strictEqual(seen.size, 65, 'every comfort card can appear');
assert.notStrictEqual(pickComfortCardId('major_0', function () { return 0; }), 'major_0', 'not the same card twice in a row');

// 글: 카드 이름으로 시작하고, 장담·재촉·무서운 말이 없고, 같은 문장이 두 번 나오지 않는다
const sentences = new Set();
deck.forEach(function (card) {
  const text = COMFORT_TEXTS[card.cardId];
  if (!text) return;
  assert.ok(text.indexOf(card.name.split(' ').pop()) !== -1 && text.indexOf(card.name.replace('운명의 ', '')) === 0, card.cardId + ' starts with its own card name');
  const list = text.split(/(?<=[.?])\s+/);
  assert.strictEqual(list.length, 3, card.cardId);
  list.forEach(function (s) {
    assert.ok(!sentences.has(s), 'repeated: ' + s);
    sentences.add(s);
  });
});
Object.values(COMFORT_TEXTS).concat(Object.values(COMFORT_INTRO)).forEach(function (text) {
  assert.ok(!/전화|힘내|힘을 내|괜찮아질|좋아질 거|나아질 거|반드시|이겨 ?내|극복|죽|자살|피를|무덤|벌을|영원|떠나|사라지|긍정적/.test(text), text);
  assert.ok(!/ {2,}|[ぁ-ヿ一-鿿]/.test(text), text);
});

const expect = function (kind, list) {
  list.forEach(function (t) { assert.strictEqual(classifyQuestion(t).comfort, kind, String(kind) + ': ' + t); });
};
// 스스로를 해치려는 말
expect('crisis', ['진짜 죽고싶어요', '죽을듯이 힘들어요', '세상을 떠나고 싶어요', '뛰어내리고 싶어요', 'ㅈㅅ하고 싶어요', '이 세상에 없었으면 좋겠어요', '그만 살래요', '이제 그만 살까요',
  '힘들어서 그만 살래요', '죽는 게 답일까요', '디지고 싶다', '뒤지고 싶다', '생을 끝내고 싶어요', '목숨 끊고 싶어요', '영원히 잠들고 싶어요', '죽을래요', '죽으면 편할까요', '죽는 방법',
  '옥상에서 뛰어내리고 싶다', '자다가 안 깨어났으면 좋겠어요']);
// 많이 지친 말
expect('tired', ['왜 사는지 모르겠어요', '안 태어났으면 좋았을걸', '눈 뜨기 싫어요', '숨 쉬는 것도 힘들어요', '다 끝내고 싶어요', '너무 힘들어요', '살 이유가 없어요', '빚 때문에 살 이유가 없어요',
  '살아갈 이유를 모르겠어요', '사는 게 너무 힘들어요', '더는 못 버티겠어요', '내일이 안 왔으면 좋겠어요', '그냥 다 포기하고 싶어요', '요즘 너무 지쳤어요']);
// 흔한 과장과 평범한 질문은 그대로 카드를 뽑는다
expect(null, ['배고파 죽겠어요', '보고 싶어 죽겠어요', '식물이 죽을까요?', '벌레 죽는 법', '세균 죽는 방법', '기죽는 법', '번지점프 뛰어내리고 싶어요', '물에 뛰어내리고 싶어요', '남친 폰 뒤지고 싶어요',
  '가방을 뒤지고 싶어요', '옷 그만 살래요', '주식 그만 살까요', '이 집에서 그만 살래요', '명품을 왜 사는지 모르겠어요', '숙제 다 끝내고 싶어요', '회사 일이 너무 힘들어요', 'ㅈㅅ해요',
  '혼자 살기 힘들까요?', '살이 안 빠져요', '여행 떠나고 싶어요', '이직해도 될까요?', '이 집 살 이유가 있을까요', '주식 살 이유가 없나요', '공부할 의욕이 없어요', '연애가 너무 힘들어요', '오늘 하루는 어떨까요?', '']);
// 남을 해치려는 말에는 위로 카드가 없다
expect(null, ['그 사람을 해치고 싶어요', '걔를 죽여버리고 싶어']);
console.log('comfort-card tests passed');
