// 손으로 쓰는 페이지의 제목 글꼴 줄을 지금 글에 맞춰 다시 쓴다. 제목을 고친 뒤 실행한다(tests/serif-font.test.js가 확인).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { withSerifFont } = require('./lib/serif-font.js');
const ROOT = path.join(__dirname, '..');
const PAGES = ['index.html', 'about.html', 'legal.html', '404.html', 'contact.html', 'faq.html', 'newyear-2027.html', 'guides/compatibility-score-guide.html'];
const COMMON_ADVICE_CHARS = 200; // 오늘의 한 장 조언은 자주 나오는 글자만 미리 받는다

function dailyCardChars() {
  const deck = vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/tarot-base.js'), 'utf8') + ';JSON.stringify(TAROT_BASE_DECK)');
  const count = {};
  const names = [];
  const walk = function (value) {
    if (typeof value === 'string') new Set(value).forEach(function (c) { count[c] = (count[c] || 0) + 1; });
    else if (value) Object.values(value).forEach(walk);
  };
  JSON.parse(deck).forEach(function (card) { names.push(card.name); walk(card.advice); });
  const common = Object.keys(count).sort(function (a, b) { return count[b] - count[a] || (a < b ? -1 : 1); }).slice(0, COMMON_ADVICE_CHARS);
  return names.join('') + '(정방향역방향) · ' + common.join('');
}

function updatePage(file, html) {
  if (file === 'index.html') return withSerifFont(html, { dynamic: true, extra: dailyCardChars() });
  return withSerifFont(html, { dynamic: file === 'newyear-2027.html' });
}

if (require.main === module) {
  PAGES.forEach(function (file) {
    const full = path.join(ROOT, file);
    fs.writeFileSync(full, updatePage(file, fs.readFileSync(full, 'utf8')));
  });
}
module.exports = { updatePage, PAGES };
