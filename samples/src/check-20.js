// 20명 점검: 서로 다른 생년월일로 리포트를 만들어 조합된 문장을 읽어 볼 수 있게 출력한다.
const R = require('../../js/report-2027.js'), C = require('../../js/saju-calc.js');
const s = (y, m, d, h, i) => ({ calendar: 'solar', year: y, month: m, day: d, hour: h, minute: i || 0, timeUnknown: h === undefined });
const l = (y, m, d, leap, h) => ({ calendar: 'lunar', leap, year: y, month: m, day: d, hour: h, minute: 0, timeUnknown: h === undefined });
module.exports = [s(1995,5,20,10,30), s(1958,11,2,4), s(1963,2,4,12), s(1967,7,7,23,30), s(1971,1,15), s(1974,8,29,6), l(1976,8,20,true,14), l(1979,6,10,true),
  s(1982,2,3,9), s(1984,2,29,18,20), s(1986,12,25,0,10), l(1988,1,1,false,8), s(1990,2,4), s(1992,10,9,13), l(1998,5,5,true,21), s(2000,1,1,1), s(2001,9,8,16),
  s(2004,4,4), l(2006,7,15,true,11), s(2008,6,21,19)];
if (require.main === module) {
  const GZ = p => p ? p.name : '--';
  const dangi = new Intl.DateTimeFormat('en-u-ca-dangi', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
  module.exports.forEach((q, n) => {
    const r = R.build(q), d = r.solarDate, u = Date.UTC(d.year, d.month - 1, d.day);
    const day = ((u - Date.UTC(2000, 0, 1)) / 864e5 + 54) % 60, want = C.CHEONGAN[((day % 10) + 10) % 10] + C.JIJI[((day % 12) + 12) % 12];
    console.log(`\n#${n + 1} ${q.calendar === 'lunar' ? '음력' + (q.leap ? '윤' : '') : '양력'} ${q.year}-${q.month}-${q.day} ${q.timeUnknown ? '시간모름' : q.hour + ':' + (q.minute || 0)} → ${d.year}-${d.month}-${d.day} | 음력대조 ${dangi.format(new Date(u))}`);
    console.log(` ${['year', 'month', 'day', 'hour'].map(k => GZ(r.pillars[k])).join(' ')} 일주대조:${want === r.pillars.day.name ? '맞음' : '틀림 ' + want} ${JSON.stringify(r.counts)} 강함:${r.strongGroup}`);
    console.log(' 오행: ' + r.me[1] + '\n 없음: ' + r.me[2] + '\n 계절: ' + r.me[3] + '\n 유입: ' + r.year.arrival + (r.year.facing ? '\n 마주: ' + r.year.facing : ''));
    r.months.forEach(m => m.note && console.log(` ${m.range}(${m.pillar.name}) ${m.note}`));
    r.three.slice(1).forEach(t => console.log(' * ' + t.headline + ' | ' + t.body)); r.notices.forEach(t => console.log(' ! ' + t));
  });
}
