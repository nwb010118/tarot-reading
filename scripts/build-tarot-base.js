// 첫 화면에 필요한 카드 정보만 모은 data/tarot-base.js를 만든다. 주제별 긴 글(categories)은 타로를 고른 뒤에 불러온다.
// data/tarot-data-*.js를 고치면 node scripts/build-tarot-base.js 를 다시 실행한다(tests/tarot-base.test.js가 확인).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

function build() {
  const files = ['major', 'wands', 'cups', 'swords', 'pentacles'].map(function (n) { return 'data/tarot-data-' + n + '.js'; }).concat('data/tarot-data.js');
  const source = files.map(function (f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }).join('\n');
  const deck = vm.runInNewContext('(function () { const module = undefined;\n' + source + '\nreturn JSON.stringify(getFullDeck()); })()');
  const base = JSON.parse(deck).map(function (card) { delete card.categories; return card; });
  return '// 자동으로 만든 파일입니다. 직접 고치지 말고 scripts/build-tarot-base.js를 실행하세요.\nconst TAROT_BASE_DECK = ' +
    '[\n' + base.map(function (c) { return JSON.stringify(c); }).join(',\n') + '\n];\n';
}

if (require.main === module) fs.writeFileSync(path.join(ROOT, 'data/tarot-base.js'), build());
module.exports = { build };
