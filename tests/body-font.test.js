// 본문 글꼴: 한 파일(pocket-sans)과 조각이 같은 이름·굵기로 묶여 있고, 모든 페이지가 이를 쓰는지 확인한다.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const read = function (f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); };

const faces = read('css/body-font.css').match(/@font-face\{[^}]*\}/g);
const font = fs.readFileSync(path.join(ROOT, 'fonts/pocket-sans.woff2'));
const version = crypto.createHash('sha1').update(font).digest('hex').slice(0, 8);
assert.ok(faces[0].includes('../fonts/pocket-sans.woff2?v=' + version), '글꼴 파일과 주소의 ?v= 값이 다릅니다');
assert.ok(font.length < 260 * 1024, '본문 글꼴이 너무 큽니다: ' + font.length);
assert.ok(!faces[0].includes('unicode-range') && faces.length > 30);
faces.forEach(function (face, i) {
  assert.ok(face.includes('font-family:"Pocket Sans"') && face.includes('font-weight:400 700;'), face);
  if (i) assert.ok(/unicode-range:U\+/.test(face), '조각에는 글자 범위가 있어야 한 파일과 겹치지 않는다');
});
assert.ok(!/U\+(4E01|672A|5E74)\b/.test(faces.join('')), '원본에 없는 한자를 받으려 하면 조각만 헛되이 받는다');
assert.ok(fs.existsSync(path.join(ROOT, 'fonts/LICENSE-pretendard.txt')));
assert.ok(read('css/refresh.css').includes('--font-sans: "Pocket Sans"') && read('js/share-card.js').includes('"Pocket Sans"'));

let pages = 0;
['.', 'guides', 'tarot'].forEach(function (dir) {
  fs.readdirSync(path.join(ROOT, dir)).filter(function (f) { return f.endsWith('.html'); }).forEach(function (f) {
    const html = read(dir + '/' + f);
    if (!html.includes('css/refresh.css')) return;
    pages += 1;
    assert.ok(/css\/body-font\.css(\?v=\w+)?" media="print" onload=/.test(html), dir + '/' + f + ' 본문 글꼴 줄이 없습니다');
    assert.ok(!html.includes('pretendardvariable-dynamic-subset'), dir + '/' + f);
  });
});
assert.ok(pages > 100, String(pages));
console.log('body-font tests passed');
