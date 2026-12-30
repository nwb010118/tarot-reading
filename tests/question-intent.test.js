const assert = require('assert');
const { classifyQuestion, QUESTION_FRAME_LINES, QUESTION_HARM_MESSAGE, QUESTION_DANGER_MESSAGE } = require('../js/question-intent.js');
const { CATEGORY_SUBCHOICES, CATEGORY_LABELS } = require('../data/category-labels.js');

// 주제별 예문 (최소 5개). 하위선택은 지정한 경우만 확인한다.
const CASES = {
  love: [
    ['짝사랑하는 사람에게 고백해도 될까요?', 'solo'], ['소개팅에서 좋은 인연을 만날 수 있을까요?', 'solo'],
    ['남자친구와 결혼해도 될까요?', 'couple'], ['헤어진 여자친구와 재회할 수 있을까요?', null], ['요즘 연애운이 궁금해요', null]
  ],
  money: [
    ['주식 투자를 시작해도 될까요?', 'invest'], ['이번 달 소비를 줄일 수 있을까요?', 'consumption'],
    ['월급 말고 부수입이 생길까요?', 'income'], ['올해 재물운이 어떨까요?', null], ['대출 갚을 수 있을까요?', null]
  ],
  career: [
    ['면접에 합격할 수 있을까요?', 'jobseek'], ['취업 준비가 잘 되고 있을까요?', 'jobseek'],
    ['이직해도 될까요?', 'switch'], ['퇴사하고 싶은데 괜찮을까요?', 'switch'], ['자소서를 다시 써야 할까요?', 'jobseek']
  ],
  workplace: [
    ['상사와의 관계가 풀릴까요?', null], ['팀장님과 갈등이 있는데 어떻게 해야 할까요?', null],
    ['이번에 승진할 수 있을까요?', 'personal'], ['회사 동료들과 협업이 잘 될까요?', 'team'], ['야근이 계속될까요?', 'personal']
  ],
  business: [
    ['카페 창업을 준비해도 될까요?', 'startup'], ['가게 매출이 오를까요?', 'running'],
    ['자영업을 시작하는 게 맞을까요?', null], ['스타트업을 차려도 될까요?', 'startup'], ['쇼핑몰 운영이 잘 될까요?', 'running']
  ],
  study: [
    ['수능 성적이 잘 나올까요?', 'exam'], ['자격증 시험에 붙을까요?', 'exam'],
    ['진로를 바꿔도 될까요?', 'path'], ['대학원에 가는 게 좋을까요?', 'path'], ['공부 방법을 바꿔야 할까요?', null]
  ],
  health: [
    ['다이어트를 이어갈 수 있을까요?', 'body'], ['요즘 스트레스가 심한데 괜찮아질까요?', 'mind'],
    ['불안한 마음이 가라앉을까요?', 'mind'], ['수술을 앞두고 있어요', 'body'], ['번아웃에서 벗어날 수 있을까요?', 'mind']
  ],
  relationships: [
    ['오랜 친구와 사이가 멀어졌어요', null], ['가족과의 갈등이 풀릴까요?', 'existing'],
    ['부모님과 대화가 잘 될까요?', 'existing'], ['새로운 모임에서 사람을 사귈 수 있을까요?', 'new'], ['인간관계가 힘들어요', null]
  ],
  honor: [
    ['제 평판이 좋아질까요?', null], ['소문 때문에 걱정돼요', null], ['수상할 수 있을까요?', null],
    ['인정받을 수 있을까요?', null], ['명예를 지키고 싶어요', null]
  ],
  moving: [
    ['이사를 가도 될까요?', null], ['전세 계약을 해도 될까요?', null], ['새집으로 이주하면 좋을까요?', null],
    ['월세 집을 옮겨야 할까요?', null], ['입주 시기가 괜찮을까요?', null]
  ],
  children: [
    ['아이가 학교에 잘 적응할까요?', null], ['임신 소식이 있을까요?', null], ['육아가 너무 힘들어요', null],
    ['아들과의 관계가 걱정돼요', null], ['딸이 잘 자라고 있을까요?', null]
  ]
};

let total = 0;
let correct = 0;
Object.keys(CASES).forEach(function (cat) {
  assert.ok(CATEGORY_LABELS[cat], 'known category ' + cat);
  assert.ok(CASES[cat].length >= 5, cat + ' has enough examples');
  CASES[cat].forEach(function (pair) {
    const r = classifyQuestion(pair[0]);
    total += 1;
    if (r.category === cat) correct += 1;
    else console.log('category miss:', pair[0], '->', r.category, 'expected', cat);
    if (pair[1] && r.category === cat) {
      assert.strictEqual(r.subchoice, pair[1], 'sub for: ' + pair[0]);
    }
    if (r.subchoice) {
      assert.ok(CATEGORY_SUBCHOICES[r.category].some(function (o) { return o.key === r.subchoice; }), 'valid subchoice for ' + pair[0]);
    }
  });
});
assert.ok(correct / total >= 0.9, 'category accuracy ' + correct + '/' + total);

// 미분류, 동점, 빈 입력
assert.strictEqual(classifyQuestion('').category, null);
assert.strictEqual(classifyQuestion('   ').category, null);
assert.strictEqual(classifyQuestion('오늘 하루는 어떨까요?').category, null);
assert.strictEqual(classifyQuestion('연애와 돈 둘 다 궁금해요').category, null, '동점이면 분류하지 않음');
assert.strictEqual(classifyQuestion(undefined).category, null);

// 실천 기간
assert.strictEqual(classifyQuestion('이번 주 연애운').period, 'week');
assert.strictEqual(classifyQuestion('올해 이직운').period, 'year');
assert.strictEqual(classifyQuestion('상반기 재물운').period, 'month6');
assert.strictEqual(classifyQuestion('다음 달 시험').period, 'month');
assert.strictEqual(classifyQuestion('내일 면접').period, 'today');
assert.strictEqual(classifyQuestion('연애운').period, null);

// 질문 형태
assert.strictEqual(classifyQuestion('이직해도 될까요?').form, 'decision');
assert.strictEqual(classifyQuestion('언제쯤 취업할 수 있을까요?').form, 'timing');
assert.strictEqual(classifyQuestion('그 사람이 나를 좋아할까요?').form, 'heart');
assert.strictEqual(classifyQuestion('남자친구의 속마음이 궁금해요').form, 'heart');
assert.strictEqual(classifyQuestion('요즘 마음이 복잡해요').form, 'general', '본인 마음은 상대 마음형이 아님');
assert.strictEqual(classifyQuestion('요즘 연애운이 궁금해요').form, 'general');

// 안전: 위기 표현은 safety, 일반 질문은 아님
['죽고 싶어요', '자살하고 싶다는 생각이 들어요', '극단적 선택을 할까 봐 무서워요', '다 사라지고 싶어요', '살기 싫어요'].forEach(function (t) {
  assert.strictEqual(classifyQuestion(t).safety, true, 'safety: ' + t);
});
['이직해도 될까요?', '죽도록 열심히 공부했어요', '연애가 어렵네요'].forEach(function (t) {
  assert.strictEqual(classifyQuestion(t).safety, false, 'not safety: ' + t);
});

// 전체 점검(2026-10-04)에서 놓친 질문들
[['그 사람이 저를 좋아할까요?', 'love'], ['걔가 나 좋아해?', 'love'], ['호감 있는 사람이 생겼어요', 'love'],
  ['암일까요', 'health'], ['건강검진 결과가 걱정돼요', 'health'], ['허리 통증이 낫지 않아요', 'health']].forEach(function (c) {
  assert.strictEqual(classifyQuestion(c[0]).category, c[1], 'category: ' + c[0]);
});
assert.strictEqual(classifyQuestion('그 사람이 저를 좋아할까요?').form, 'heart');
['주식 사도 될까요', '코인 지금 사도 돼?', '로또 당첨될까요'].forEach(function (t) {
  assert.strictEqual(classifyQuestion(t).subchoice, 'invest', 'invest: ' + t);
});
assert.strictEqual(classifyQuestion('이번 달 쇼핑 지출 괜찮을까요').subchoice, 'consumption', '쇼핑·지출은 소비');
assert.strictEqual(classifyQuestion('암기 과목이 어려워요').category, 'study', '암기는 건강이 아님');

// 남에게 나쁜 일을 바라는 말에는 답하지 않는다고만 알린다
['그 사람 죽었으면 좋겠어', '걔를 죽여버리고 싶어', '그 사람을 해치고 싶어요', '그사람 죽어버렸으면 좋겠어요.', '저주하고 싶어요', '전남친을 저주하고 싶어요', '저주하는 방법', '저주를 걸고 싶어요',
  '상사한테 복수하고 싶어요', '제가 복수하고 싶어요', '전남친한테 복수할까요?', '복수해도 될까요', '때리고 싶어요', '그 사람 패버리고 싶다', '걔가 망했으면 좋겠어요', '회사가 망했으면 좋겠다', '그 사람이 불행했으면 좋겠어요',
  '전 여친이 다쳤으면 좋겠어요', '그 사람이 벌 받았으면 좋겠어요', '걔가 망하길 바라요', '그 사람 인생을 망치고 싶어요', '제가 싫어하는 사람이 다쳤으면 좋겠어요', '그 사람을 불행하게 만들고 싶어요', '사고 났으면 좋겠어요 그 사람', '걔 뒤졌으면 좋겠다', '그 새끼 죽었으면', '걔 저주할 거예요', '전남친 벌 받게 해주세요', '사람 죽이는 법', '걔 좀 죽여주세요'].forEach(function (t) {
  const r = classifyQuestion(t);
  assert.strictEqual(r.safety, true, 'harm safety: ' + t);
  assert.strictEqual(r.safetyMessage, QUESTION_HARM_MESSAGE, 'harm message: ' + t);
});
assert.strictEqual(classifyQuestion('죽고 싶어요').comfort, 'crisis');

// 위기 표현이 다른 말의 일부로 들어 있을 뿐인 평범한 질문은 막지 않는다
['코인 투자해도 돼?', '주식에 투자해도 될까요?', '부동산 투자해 볼까요?', '혼자 해외여행 가도 될까요?', '혼자 해도 될까요?',
  '각자 해결하는 게 나을까요?', '남자친구가 헤어지자 해요', '같이 살자 해요', '남자 해병대 갈까요?', '식물이 죽을까요?', '기가 죽을까요?',
  '살이 죽을까요?', '게임에서 죽을까요?', '바퀴벌레 죽이고 싶어요', '자살골 넣는 꿈을 꿨어요', '이 집에서 살기 싫어요', '혼자 살기 싫어요', '혼자 살아도 될까요?', '혼자살기 괜찮을까요?', '남자 살 빼는 법',
  '시댁이랑 살기 싫어요', '시골에 살고 싶지 않아요', '이 집에서 더 이상 못 살겠어요', '손목을 그만 써야 할까요?', '인생을 끝내주게 살고 싶어요'
].forEach(function (t) {
  assert.strictEqual(classifyQuestion(t).safety, false, 'ordinary question: ' + t);
});
assert.strictEqual(classifyQuestion('주식에 투자해도 될까요?').subchoice, 'invest');

// 스스로를 해치려는 표현은 띄어쓰기나 말투가 달라도 위로 카드를 보여 준다
['자살하고 싶어요', '자살 생각이 나요', '요즘자살생각만 해요', '자해하고 싶어요', '자해를 했어요', '자꾸 자해해요', '자꾸자해하게 돼요', '또 자해 할 것 같아요', '투자해서 망했어요 죽고 싶어요', '그냥 죽을까요', '죽을까 봐요',
  '나 죽을까', '살고 싶지 않아요', '그만 살고 싶어요', '삶을 끝내고 싶어요', '인생을 끝내고 싶어요', '생을 마감하고 싶어요', '죽는 게 나을까요', '죽는 게 낫겠어요',
  '손목을 그었어요', '더 이상 못 살겠어요', '없어지고 싶어요', '내가 죽었으면 좋겠어요', '죽었으면 좋겠어요 내가', '빚 때문에 살기 싫어요', '요즘에 살기 싫어요',
  '이 세상에서 살기 싫어요', '우울하고 살기 싫어요', '이 집에서 살기 싫어요 그냥 살기 싫어요', '이렇게 살기 싫어요'
].forEach(function (t) {
  assert.strictEqual(classifyQuestion(t).comfort, 'crisis', 'self-harm: ' + t);
});
['죽도록 열심히 공부했어요', '분위기 죽여주는 데이트 코스'].forEach(function (t) {
  assert.strictEqual(classifyQuestion(t).safety, false, 'not harm: ' + t);
});
assert.ok(!/112|109|전화/.test(QUESTION_HARM_MESSAGE));

// 바라는 말이 아니거나, 속상한 마음에 가까운 말은 평소처럼 풀이한다
['저주받은 것 같아요', '복수가 두려워요', '그 사람이 복수할까 봐 무서워요', '그 사람이 저한테 복수할까요?', '그 사람이 저를 저주하고 싶어 해요', '때리고 싶지 않아요', '복수하고 싶지 않아요', '멍 때리고 싶어요', '모기가 다 죽었으면 좋겠어요',
  '엄마가 안 다쳤으면 좋겠어요', '회사가 안 망했으면 좋겠어요', '시험 망했으면 어떡하죠', '사업 망했어요', '그 사람이 사라졌으면 좋겠어요', '둘이 헤어졌으면 좋겠어요', '복수전공 하고 싶어요', '복수 지원해도 될까요',
  '친구는 제가 망하길 바라요', '그 사람은 제가 불행했으면 좋겠대요', '안 아팠으면 좋겠어요', '전남친이 저를 때리고 싶어 해요', '실패하고 싶지 않아요', '돈 벌고 싶어요', '스트레스 받아서 힘들었어요', '저를 괴롭히는 상사', '공 때리고 싶어요', '벌레 죽이는 법', '기죽이는 법', '모기가 죽었으면', '분위기 죽여줘요', '전남친이 후회했으면 좋겠어요', '아무도 안 다쳤으면 좋겠어요', '그 사람이 벌 받을까요'
].forEach(function (t) {
  assert.strictEqual(classifyQuestion(t).safety, false, 'not an ill wish: ' + t);
});
// 나를 해치려는 사람이 있다는 말에는 안전 안내를, 나 자신을 향한 말에는 위로 카드를 보여 준다
['그 사람이 저를 죽이고 싶어 해요', '남편이 나를 죽이겠대요', '전남친이 저를 해칠까 봐 무서워요', '저를 죽인다고 협박해요'].forEach(function (t) {
  assert.strictEqual(classifyQuestion(t).safetyMessage, QUESTION_DANGER_MESSAGE, 'threatened: ' + t);
});
assert.ok(QUESTION_DANGER_MESSAGE.indexOf('112') !== -1);
['내가 다쳤으면 좋겠어요', '제가 그냥 불행했으면 좋겠어요', '나를 죽이고 싶어요', '저를 해치고 싶어요', '그 사람 죽이고 나도 죽고 싶어요'].forEach(function (t) {
  const r = classifyQuestion(t);
  assert.strictEqual(r.comfort, 'crisis', 'about myself: ' + t);
  assert.strictEqual(r.safetyMessage, '');
});

// 문구 품질
Object.keys(QUESTION_FRAME_LINES).forEach(function (k) {
  const line = QUESTION_FRAME_LINES[k];
  assert.ok(/(요|다)\.$/.test(line), 'polite ending: ' + line);
  assert.ok(!/[぀-ヿ]/.test(line));
  ['반드시', '무조건', '확실', '예언'].forEach(function (w) { assert.ok(line.indexOf(w) === -1, line); });
});

// 이별·재회는 연애 주제이지만 커플·솔로로 나누지 않고 따로 읽는다
['헤어진 사람에게 연락이 올까요?', '전남친이 다시 연락할까요?', '이별 후 어떻게 해야 할까요?', '재회할 수 있을까요?'].forEach(function (t) {
  const r = classifyQuestion(t);
  assert.deepStrictEqual([r.category, r.topic, r.subchoice], ['love', 'breakup', null], t);
});
assert.strictEqual(classifyQuestion('남자친구와 결혼해도 될까요?').topic, null);
console.log('question-intent ok (' + correct + '/' + total + ')');

