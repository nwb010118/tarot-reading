// 제목 글꼴은 페이지마다 쓰는 글자만 받는다. 제목을 고치고 글꼴 줄을 갱신하지 않으면 그 글자만 다른 모양으로 보인다.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { withSerifFont, serifChars } = require('../scripts/lib/serif-font.js');
const { updatePage, PAGES } = require('../scripts/update-serif-fonts.js');
const ROOT = path.join(__dirname, '..');
const read = function (f) { return fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n'); };

PAGES.forEach(function (f) { assert.strictEqual(updatePage(f, read(f)), read(f), f + ': node scripts/update-serif-fonts.js 를 실행하세요'); });
['guides', 'tarot'].forEach(function (dir) {
  fs.readdirSync(path.join(ROOT, dir)).filter(function (f) { return f.endsWith('.html'); }).forEach(function (f) {
    const html = read(dir + '/' + f);
    assert.strictEqual(withSerifFont(html), html, dir + '/' + f + ' 글꼴 줄이 제목과 다릅니다');
  });
});
assert.strictEqual(serifChars('<body><h2>가 &amp; 나</h2><p>다</p><script>"<h2>라</h2>"</script>'), ' &가나');
const index = read('index.html');
assert.ok(index.indexOf('id="serif-rest"') < index.indexOf('&text='), '전체 목록이 먼저 와야 필요한 글자만 받은 글꼴이 이긴다');
['hero-m.avif', 'hero-m.webp', 'hero.avif', 'hero.webp'].forEach(function (f) {
  assert.ok(index.includes('images/pocket/' + f) && fs.existsSync(path.join(ROOT, 'images/pocket', f)), f);
});
console.log('serif-font tests passed');
