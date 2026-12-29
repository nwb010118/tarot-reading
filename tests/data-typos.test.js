// 단어를 한꺼번에 바꾸다가 다른 단어의 일부까지 바뀌어 생긴 오타를 막는다.
// 결과 문장의 원본과 카드·가이드 페이지 전체를 훑으므로, 어떤 조합으로 나오든 걸린다.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BROKEN = ['우유꾸준', '못믿음직', '냉분위기', '불감증증', '내딛어', '내딛었', '보여지', '한켠'];

function batchim(ch) {
  return (ch.charCodeAt(0) - 0xac00) % 28;
}

function findTypos(text) {
  const found = BROKEN.filter(function (w) { return text.indexOf(w) !== -1; });
  // 받침이 있는 글자 뒤에는 '를'이 올 수 없다 (흐름를 → 흐름을)
  const re = /([가-힣])를(?![가-힣])/g;
  let m;
  while ((m = re.exec(text))) if (batchim(m[1])) found.push(m[0]);
  return found;
}

assert.deepStrictEqual(findTypos('업계 흐름를 바꾼다'), ['름를']);
assert.deepStrictEqual(findTypos('기회를 살리고 우유부단함을 줄인다'), []);

const files = [];
[['data', /\.js$/], ['tarot', /\.html$/], ['guides', /\.html$/], ['.', /\.html$/]].forEach(function (pair) {
  fs.readdirSync(path.join(ROOT, pair[0])).filter(function (f) { return pair[1].test(f); }).forEach(function (f) {
    files.push(path.join(pair[0], f));
  });
});
assert.ok(files.length > 100, 'files found: ' + files.length);

const problems = [];
files.forEach(function (f) {
  findTypos(fs.readFileSync(path.join(ROOT, f), 'utf8')).forEach(function (t) { problems.push(f + ': ' + t); });
});
assert.deepStrictEqual(problems, [], 'typos in readings');
console.log('OK data-typos: ' + files.length + ' files');
