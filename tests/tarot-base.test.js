const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { build } = require('../scripts/build-tarot-base.js');
const saved = fs.readFileSync(path.join(__dirname, '..', 'data', 'tarot-base.js'), 'utf8').replace(/\r\n/g, '\n');
assert.strictEqual(saved, build(), 'data/tarot-base.js가 원본과 다릅니다. node scripts/build-tarot-base.js 를 실행하세요');
assert.ok(!saved.includes('"categories"'), '주제별 긴 글은 첫 화면 파일에 넣지 않는다');
console.log('tarot-base tests passed');
