const assert = require('assert');
const { vary } = require('../js/text-ending.js');
const second = function (s) { return vary('새로 시작하는 시기입니다. ' + s).replace('새로 시작하는 시기입니다. ', ''); };

assert.strictEqual(vary('웃음이 커지는 시기입니다.'), '웃음이 커지는 시기입니다.', '첫 번째는 그대로 둔다');
[
  ['웃음이 커지는 시기입니다.', '웃음이 커집니다.'],
  ['길을 찾을 수 있는 시기입니다.', '길을 찾을 수 있습니다.'],
  ['마음을 정리하는 시기입니다.', '마음을 정리하게 됩니다.'],
  ['실력을 쌓는 때입니다.', '실력을 쌓게 됩니다.'],
  ['온기가 도는 흐름입니다.', '온기가 돕니다.'],
  ['여유를 두면 인연이 나타나는 시기입니다.', '여유를 두면 인연이 나타납니다.'],
  ['다시 시작하기 좋은 때입니다.', '다시 시작하기 좋습니다.'],
  ['지치기 쉬운 시기입니다.', '지치기 쉽습니다.']
].forEach(function (c) { assert.strictEqual(second(c[0]), c[1]); });
// '여는'은 '여게'가 될 수 없고, 합격·투자처럼 장담으로 들리는 말은 단정하지 않는다
assert.ok(!/여게/.test(second('마음을 여는 시기입니다.')));
assert.ok(!/합격하게 됩니다|합격합니다/.test(second('시험에 합격하는 시기입니다.')));
assert.strictEqual(vary('<p>하나.</p><p>오는 시기입니다.</p>'), '<p>하나.</p><p>오는 시기입니다.</p>', '태그를 건드리지 않는다');
console.log('text-ending tests passed');
