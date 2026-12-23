const assert = require('assert');
const { DayFlow: D } = require('../js/day-flow.js');
const noon = function (k) { return new Date(k + 'T12:00:00+09:00'); };
const day = function (k) { return D.pillarName(D.dayPillar(D.parse(k))); };

// 일진: 널리 알려진 만세력 값
assert.strictEqual(day('2000-01-01'), '무오');
assert.strictEqual(day('2026-12-24'), '임신');
assert.strictEqual(day('2024-02-10'), '갑진');
// 띠 관계
const R = D.branchRelation;
assert.deepStrictEqual([R(0, 0), R(0, 6), R(0, 1), R(0, 4), R(0, 7)], ['same', 'chung', 'yukhap', 'samhap', 'wonjin']);
for (let a = 0; a < 12; a += 1) for (let b = 0; b < 12; b += 1) assert.strictEqual(R(a, b), R(b, a), '관계는 서로 같다');
// 오행: 목 기준
assert.ok(['bigeop', 'siksang', 'jaeseong', 'gwanseong', 'inseong'].indexOf(D.elementGroup('목', '화')) !== -1);
// 행성 위치: 목성은 2026년 7월 이후 사자자리, 토성은 2026년 말 양자리(astronomy-engine으로 확인한 값)
assert.strictEqual(D.signOf(D.planetLongitude('jupiter', noon('2026-12-24'))), 4);
assert.strictEqual(D.signOf(D.planetLongitude('saturn', noon('2026-12-24'))), 0);
// 달은 27~28일에 열두 별자리를 모두 지난다
const signs = new Set(D.days('2026-12-01', 29).map(function (x) { return D.signOf(D.moonLongitude(new Date(Date.UTC(x.year, x.month - 1, x.day, 3)))); }));
assert.strictEqual(signs.size, 12);
// 날짜 이어 가기: 달과 해가 바뀌어도 맞다
assert.strictEqual(D.dateLabel(D.days('2026-12-30', 4)[3]).replace(/\s/g, '').slice(0, 4), '1월2일');
console.log('day-flow tests passed');
