// 띠운세·별자리의 날짜 풀이를 기간(오늘/일주일/한 달/3개월/6개월/1년)에 맞춰 조립한다.
// 화면을 만지지 않고 { chips, lead, sections, tip, tomorrow, evidence } 객체만 돌려주므로 Node 시험에서도 그대로 쓴다.
const FlowReading = (function () {
  const isNode = typeof module !== 'undefined' && module.exports;
  const F = isNode ? require('./day-flow.js').DayFlow : DayFlow;
  const ddiText = isNode ? require('../data/ddi-flow.js').DDI_FLOW : DDI_FLOW;
  const zText = isNode ? require('../data/zodiac-flow.js').ZODIAC_FLOW : ZODIAC_FLOW;
  const calcHour = isNode ? require('./saju-calc.js').getHourStemIndex : getHourStemIndex;
  const calcStem = isNode ? require('./saju-calc.js').getStemElement : getStemElement;
  const branchElement = isNode ? require('./saju-calc.js').JIJI_ELEMENT : JIJI_ELEMENT;
  const HOUR_SLOTS = [['morning', '아침', 4], ['noon', '낮', 6], ['evening', '저녁', 9]];
  const ZODIAC_AREAS = [['love', '사랑'], ['people', '관계'], ['work', '일과 배움'], ['rest', '쉼']];
  const ddiName = { rat: '쥐', ox: '소', tiger: '호랑이', rabbit: '토끼', dragon: '용', snake: '뱀', horse: '말', goat: '양', monkey: '원숭이', rooster: '닭', dog: '개', pig: '돼지' };
  const GOOD = ['yukhap', 'samhap', 'same'];
  const CAREFUL = ['chung', 'wonjin', 'hae'];
  const DDI_AREAS = [['love', '애정운'], ['money', '재물운'], ['work', '직장·학업운'], ['people', '대인운'], ['health', '생활 리듬']];

  function keyOf(d) { return d.year + '-' + String(d.month).padStart(2, '0') + '-' + String(d.day).padStart(2, '0'); }
  function shortDate(d) { return d.month + '월 ' + d.day + '일'; }
  function span(run) { return keyOf(run.from) === keyOf(run.to) ? F.dateLabel(run.from) : F.dateLabel(run.from) + '~' + F.dateLabel(run.to); }
  function doDontNotes(pair, turn, seed) {
    return [{ label: '하면 좋은 일', text: F.rotate(pair[0], turn, seed.concat('do')) }, { label: '미루면 좋은 일', text: F.rotate(pair[1], turn, seed.concat('dont')) }];
  }
  // 그날과 손발이 맞는 띠: 오늘 글자의 육합·삼합 짝
  function friends(branchIdx, mine) {
    return F.DDI_KEYS.filter(function (k, i) { return k !== mine && ['yukhap', 'samhap'].indexOf(F.branchRelation(i, branchIdx)) !== -1; }).map(function (k) { return ddiName[k] + '띠'; });
  }
  function hourLines(key, day, seed, turn) {
    const mine = branchElement[F.DDI_KEYS.indexOf(key)];
    return HOUR_SLOTS.map(function (h) {
      const group = F.elementGroup(mine, calcStem(calcHour(day.pillar.stemIdx, h[2])));
      return { label: h[1], text: F.rotate(ddiText.hours[h[0]][group], turn, seed.concat('hour', h[0], group)) };
    });
  }
  // 내 글자(띠나 일지)와 이 글자처럼 관계가 같은 글자들
  function sameRelation(mine, branchIdx) {
    const kind = F.branchRelation(mine, branchIdx);
    return F.DDI_KEYS.map(function (_, i) { return i; }).filter(function (i) { return F.branchRelation(mine, i) === kind; });
  }
  // 달 풀이 문장. 관계가 같은 달이라도 글자마다 다른 문장을 써서 한 화면에 같은 말이 두 번 나오지 않게 한다.
  function relationMonth(mine, branchIdx) {
    const r = ddiText.relation[F.branchRelation(mine, branchIdx)], lines = [r.month].concat(r.monthMore || []);
    return lines[sameRelation(mine, branchIdx).indexOf(branchIdx) % lines.length];
  }
  // 내 글자(띠나 일지)와 같은 관계인 날이 몇 번째로 돌아왔는지 센다. 같은 관계의 글을 다 돌려 쓴 뒤에야 다시 나온다.
  function relationTurn(mine, branchIdx, dateKey) {
    const same = sameRelation(mine, branchIdx);
    return F.branchTurn(dateKey) * same.length + same.indexOf(branchIdx);
  }
  function pickDates(list, kinds, limit) {
    return kinds.reduce(function (out, k) { return out.concat(list.filter(function (x) { return x.relation === k; })); }, []).slice(0, limit)
      .sort(function (a, b) { return keyOf(a.date) < keyOf(b.date) ? -1 : 1; });
  }

  // 11월부터 입춘 전까지는 다가오는 해도 궁금하므로 다음 해의 글자를 함께 본다
  function nextYearOf(d) {
    const thisYear = F.yearPillar(d);
    if (d.month > 2 && d.month < 11) return null;
    const later = { year: d.month > 2 ? d.year + 1 : d.year, month: 3, day: 1 }, pillar = F.yearPillar(later);
    return pillar.branchIdx === thisYear.branchIdx ? null : { year: later.year, pillar: pillar };
  }
  function ddiAreas(group, turn, seed) {
    return DDI_AREAS.map(function (a) { return { key: a[0], label: a[1], text: F.rotate(ddiText.area[a[0]][group], turn, seed.concat(a[0], group)) }; });
  }

  // 긴 기간에는 하루짜리 표현이 든 문장을 쓰지 않는다
  function spanTip(pool, turn, seed) { return F.rotate(pool.filter(function (t) { return !/오늘|내일|이번 주/.test(t); }), turn, seed.concat('span-tip')); }
  function spanAreas(source, group, turn, seed, labels) {
    return labels.filter(function (a) { return source[a[0]]; }).map(function (a) { return { key: a[0], label: a[1], text: F.rotate(source[a[0]][group], turn, seed.concat('span', a[0], group)) }; });
  }
  function mostCommon(list) { return list.slice().sort(function (a, b) { return list.filter(function (x) { return x === b; }).length - list.filter(function (x) { return x === a; }).length; })[0]; }

  function ddiNextYear(key, d) {
    const n = nextYearOf(d);
    if (!n) return [];
    const branch = F.DDI_KEYS.indexOf(key), group = F.elementGroup(branchElement[branch], calcStem(n.pillar.stemIdx));
    return [{ label: n.year + '년(' + F.pillarName(n.pillar) + '년) 미리 보기', text: ddiText.relation[F.branchRelation(branch, n.pillar.branchIdx)].year + ' ' + ddiText.year[group][0] }];
  }

  function ddiReading(key, dateKey, period, seed) {
    const today = F.ddiDay(key, dateKey), rel = ddiText.relation[today.relation], grp = ddiText.group[today.group];
    const turn = F.groupTurn(dateKey), tip = F.rotate(ddiText.area.action[today.group], turn, seed.concat('action', today.group));
    const base = { period: period || 'today', tip: tip, areas: ddiAreas(today.group, turn, seed) };
    const next = F.ddiWeek(key, dateKey)[1];

    if (!period || period === 'today') {
      const mates = friends(today.pillar.branchIdx, key), relTurn = relationTurn(F.DDI_KEYS.indexOf(key), today.pillar.branchIdx, dateKey);
      return Object.assign(base, {
        title: '오늘의 총운', chips: ['오늘의 일진 ' + today.name + '일', rel.name, grp.name],
        lead: '오늘은 ' + rel.short.replace(/ 날$/, '') + ' 날입니다. ' + rel.plain + ' ' + F.rotate(rel.day, relTurn, seed.concat('rel', today.relation)),
        after: grp.plain, hours: hourLines(key, today, seed, Math.floor(F.dayTurn(dateKey) / 5)),
        notes: doDontNotes(ddiText.doDont[today.relation], relTurn, seed.concat(today.relation)).concat([{ label: '오늘 손발이 맞는 띠', text: mates.join(', ') }, { label: '내일 미리 보기', text: next.label + ' ' + next.name + '일, ' + ddiText.relation[next.relation].short }]),
        evidence: '오늘의 일진(그날의 간지)은 ' + today.name + '일이에요. 이 글자와 내 띠의 전통적인 관계(' + rel.name + '), 내 띠의 오행에 하는 일(' + grp.name + ')로 풀이를 골라요.'
      });
    }
    if (period === 'week') {
      const week = F.ddiWeek(key, dateKey);
      const main = mostCommon(week.map(function (x) { return x.group; })), weekTurn = Math.floor(F.dayTurn(dateKey) / 7);
      base.areas = spanAreas(ddiText.span, main, weekTurn, seed, DDI_AREAS);
      base.tip = spanTip(ddiText.area.action[main], weekTurn, seed);
      const good = pickDates(week, GOOD, 2), careful = pickDates(week, CAREFUL, 2);
      return Object.assign(base, {
        title: '앞으로 7일의 흐름', chips: [shortDate(week[0].date) + '~' + shortDate(week[6].date)],
        lead: (good.length ? '일을 벌이거나 사람을 만나기에는 ' + good.map(function (x) { return x.label; }).join(', ') + '이 편합니다. ' : '눈에 띄게 치우친 날 없이 고르게 흘러가는 일주일입니다. ') +
          (careful.length ? careful.map(function (x) { return x.label; }).join(', ') + '에는 약속을 줄이고 여유 시간을 두세요.' : '크게 조심할 날은 없으니 하던 순서대로 이어 가세요.'),
        after: '아래 날짜별 안내를 보고 중요한 일과 쉬는 날을 나눠 놓아 보세요.',
        list: week.map(function (x) {
          const r = ddiText.relation[x.relation];
          return { label: x.label, tag: r.name, text: r.short + ', ' + ddiText.group[x.group].short, tone: GOOD.indexOf(x.relation) !== -1 ? 'good' : CAREFUL.indexOf(x.relation) !== -1 ? 'careful' : '' };
        }),
        listTitle: '날짜별 안내', notes: [],
        evidence: '오늘부터 7일 동안의 일진과 내 띠의 관계를 날마다 계산했어요.'
      });
    }
    if (period === 'year') {
      const y = F.ddiYear(key, dateKey), yr = ddiText.relation[y.relation], texts = ddiText.year[y.group];
      const months = F.ddiMonths(key, dateKey, 12);
      base.tip = spanTip(ddiText.area.action[y.group], y.year, seed);
      return Object.assign(base, {
        title: y.year + '년(' + y.name + '년)의 흐름', chips: [y.name + '년', yr.name.replace(/날$/, '해'), ddiText.group[y.group].name],
        lead: yr.year, after: texts[0],
        areas: texts.slice(1).map(function (t, i) { return { key: ['work', 'money', 'people'][i], label: ddiText.yearLabels[i + 1], text: t }; }),
        list: months.map(function (x) { const r = ddiText.relation[x.relation]; return { label: x.label, tag: r.name.replace(/날$/, '달'), text: r.short.replace(/날$/, '달') + ', ' + ddiText.group[x.group].short, tone: GOOD.indexOf(x.relation) !== -1 ? 'good' : CAREFUL.indexOf(x.relation) !== -1 ? 'careful' : '' }; }),
        listTitle: '앞으로 열두 달',
        notes: ddiNextYear(key, F.parse(dateKey)),
        evidence: '한 해는 입춘부터 다음 입춘까지로 봐요. 지금은 ' + y.year + '년 ' + y.name + '년이고, 달마다의 글자(월건)와 내 띠의 관계도 함께 계산했어요.'
      });
    }
    const count = { month: 1, month3: 3, month6: 6 }[period];
    const months = F.ddiMonths(key, dateKey, count), first = months[0], fr = ddiText.relation[first.relation];
    const days = F.days(dateKey, 30).map(function (d) { return Object.assign({ date: d }, F.ddiDay(key, keyOf(d))); });
    const monthTurn = first.date.year * 12 + first.date.month, used = [first.group], mine = F.DDI_KEYS.indexOf(key);
    base.areas = spanAreas(ddiText.span, first.group, monthTurn, seed, DDI_AREAS);
    base.tip = spanTip(ddiText.area.action[first.group], monthTurn, seed);
    const say = function (list) { return list.map(function (x) { return shortDate(x.date); }).join(', '); };
    const result = Object.assign(base, {
      title: count === 1 ? '이번 달의 흐름' : '앞으로 ' + count + '개월의 흐름', chips: [first.label, first.name + '월', fr.name.replace(/날$/, '달')],
      lead: relationMonth(mine, first.pillar.branchIdx), after: ddiText.month[first.group],
      notes: [{ label: '30일 안에 약속 잡기 좋은 날', text: say(pickDates(days, ['yukhap', 'samhap'], 5)) }, { label: '30일 안에 여유를 둘 날', text: say(pickDates(days, ['chung', 'wonjin'], 4)) }],
      evidence: '달의 글자(월건)는 절기로 바뀌어요. ' + first.label + '의 글자(' + first.name + ')와 내 띠의 관계로 풀이를 골라요. 둘째 달부터는 그 달 15일의 글자를 써요.'
    });
    if (count > 1) {
      result.list = months.slice(1).map(function (x) {
        const r = ddiText.relation[x.relation], more = used.indexOf(x.group) === -1 ? ' ' + ddiText.month[x.group] : '';
        used.push(x.group);
        return { label: x.label, tag: r.name.replace(/날$/, '달'), text: relationMonth(mine, x.pillar.branchIdx) + more, tone: GOOD.indexOf(x.relation) !== -1 ? 'good' : CAREFUL.indexOf(x.relation) !== -1 ? 'careful' : '' }; });
      result.listTitle = '그다음 달들';
    }
    return result;
  }

  // ---- 별자리 ----
  function elementOf(sign) { return zText.elements[sign % 4]; }
  // 2026년 1월 1일부터 오늘까지 달이 같은 원소·같은 별자리·같은 모양이던 날이 며칠인지 센다. 글감을 겹치지 않게 돌리는 차례로 쓴다.
  const turnCache = {}, skyCache = {};
  function skyOf(dateKey) { return skyCache[dateKey] || (skyCache[dateKey] = F.zodiacDay('aries', dateKey)); }
  function skyTurns(dateKey) {
    if (turnCache[dateKey]) return turnCache[dateKey];
    const start = F.dayTurn('2026-01-01'), end = F.dayTurn(dateKey), first = F.parse('2026-01-01'), now = skyOf(dateKey);
    const n = { element: 0, sign: 0, phase: 0 };
    for (let i = 0; i < Math.abs(end - start); i += 1) {
      const past = skyOf(keyOf(F.addDays(first, end > start ? i : -i)));
      if (past.sign % 4 === now.sign % 4) n.element += 1;
      if (past.sign === now.sign) n.sign += 1;
      if (past.phase === now.phase) n.phase += 1;
    }
    turnCache[dateKey] = n;
    return n;
  }
  function houseTag(run) { return zText.house[run.house - 1].name; }

  function zodiacReading(key, dateKey, period, seed) {
    const now = F.zodiacDay(key, dateKey), house = zText.house[now.house - 1], el = elementOf(now.sign), day = F.dayTurn(dateKey);
    const turns = skyTurns(dateKey), turn = turns.element, sign = zText.signs[now.sign], phase = zText.phase[now.phase];
    const tip = F.rotate(zText.action[el], turn, seed.concat('action', el));
    const base = { period: period || 'today', tip: tip, notes: [], areas: [] };
    if (!period || period === 'today') {
      const next = F.zodiacWeek(key, dateKey), nextRun = next[1];
      return Object.assign(base, {
        title: '오늘의 마음', chips: ['달이 ' + sign + '를 지나요', house.name, phase.name],
        lead: '오늘은 ' + house.short + '입니다. ' + house.plain + ' ' + F.rotate(house.day, turns.sign, seed.concat('house', now.house)),
        after: F.rotate(zText.moonIn[now.sign], turns.sign, seed.concat('moon', now.sign)),
        areas: ZODIAC_AREAS.map(function (a) { return { key: a[0], label: a[1], text: F.rotate(zText.area[a[0]][el], turn, seed.concat(a[0], el)) }; }),
        notes: doDontNotes(zText.doDont[now.house - 1], turns.sign, seed.concat('house', now.house)).concat([{ label: '오늘 밤의 달', text: phase.name + '. ' + F.rotate(phase.lines, turns.phase, seed.concat('phase', now.phase)) },
          { label: '오늘의 질문', text: F.rotate(zText.question[el], turn, seed.concat('question', el)) },
          { label: '다음 흐름', text: F.dateLabel(nextRun.from) + '부터 달이 ' + zText.signs[nextRun.sign] + '로 옮겨 가 ' + zText.house[nextRun.house - 1].short + '이 됩니다.' }]),
        evidence: '오늘 낮 12시에 달이 실제로 지나는 자리(' + sign + ')를 계산했어요. 내 별자리에서 세면 ' + now.house + '번째인 ' + house.name + '라서 그에 맞는 풀이를 골라요.'
      });
    }
    base.tip = spanTip(zText.action[el], Math.floor(day / 7), seed);
    if (period === 'week') {
      const runs = F.zodiacWeek(key, dateKey);
      return Object.assign(base, {
        title: '앞으로 7일의 마음', chips: [shortDate(runs[0].from) + '~' + shortDate(runs[runs.length - 1].to)],
        lead: '일주일은 ' + house.short + '에서 출발해 ' + zText.house[runs[runs.length - 1].house - 1].short + '로 이어집니다. 마음이 옮겨 가는 순서를 알고 있으면 갑자기 기분이 달라져도 덜 놀랍니다.',
        after: '달은 이틀이나 사흘마다 다음 별자리로 넘어갑니다. 아래 날짜를 보고 사람을 만날 날과 혼자 쉴 날을 나눠 보세요.',
        listTitle: '달이 지나는 길', list: runs.map(function (r) { const h = zText.house[r.house - 1]; return { label: span(r), tag: h.name, text: h.short + '. ' + F.rotate(h.day, Math.floor(day / 7), seed.concat('week', r.house)), tone: '' }; }),
        evidence: '오늘부터 7일 동안 달이 지나는 별자리를 날마다 낮 12시 기준으로 계산했어요.'
      });
    }
    if (period === 'year') {
      const y = F.zodiacYear(key, dateKey), j = zText.house[y.jupiter.house - 1], sa = zText.house[y.saturn.house - 1];
      return Object.assign(base, {
        title: '올해의 큰 흐름', chips: ['목성 ' + zText.signs[y.jupiter.sign], '토성 ' + zText.signs[y.saturn.sign]],
        lead: j.jupiter, after: '전통 점성술에서 목성은 넓어지는 쪽, 토성은 단단히 다지는 쪽을 가리킵니다.',
        areas: [{ key: 'saturn', label: '다질 것', text: sa.saturn }],
        listTitle: '달마다의 주제', list: F.zodiacSun(key, dateKey, 12).slice(0, 12).map(function (r) { const h = zText.house[r.house - 1]; return { label: span(r).replace(/\([^)]\)/g, ''), tag: h.name, text: h.short.replace(/날$/, '달'), tone: '' }; }),
        evidence: '지금 목성은 ' + zText.signs[y.jupiter.sign] + '(내 별자리에서 ' + y.jupiter.house + '번째), 토성은 ' + zText.signs[y.saturn.sign] + '(' + y.saturn.house + '번째)에 있어요. 달마다의 주제는 태양이 지나는 자리로 정해요.'
      });
    }
    const count = { month: 1, month3: 3, month6: 6 }[period];
    const runs = F.zodiacSun(key, dateKey, count), first = zText.house[runs[0].house - 1];
    const moon = F.days(dateKey, 30).map(function (d) { return { date: d, house: F.zodiacDay(key, keyOf(d)).house }; });
    const say = function (h) { return moon.filter(function (x) { return x.house === h; }).map(function (x) { return shortDate(x.date); }).join(', '); };
    return Object.assign(base, {
      title: count === 1 ? '이번 달의 마음' : '앞으로 ' + count + '개월의 마음', chips: ['태양이 ' + zText.signs[runs[0].sign] + '를 지나요', first.name],
      lead: first.sun, after: shortDate(runs[0].to) + '까지 이 주제가 이어지고, 그 뒤에는 다음 자리로 넘어갑니다.',
      notes: [{ label: '나를 드러내기 좋은 날', text: say(1) }, { label: '둘이 이야기하기 좋은 날', text: say(7) }, { label: '일찍 쉬면 좋은 날', text: say(12) }],
      listTitle: '그다음 흐름', list: runs.slice(1).filter(function (r) { return F.dayTurn(keyOf(r.to)) - F.dayTurn(keyOf(r.from)) > 3; }).map(function (r) { const h = zText.house[r.house - 1]; return { label: span(r).replace(/\([^)]\)/g, ''), tag: h.name, text: h.sun, tone: '' }; }),
      evidence: '태양이 한 달에 한 자리씩 지나는 별자리를 계산해 내 별자리에서 몇 번째인지로 주제를 정해요. 날짜는 달이 지나는 자리로 골랐어요.'
    });
  }

  // ---- 사주: 고른 기간에 드는 글자가 일간·일지에 하는 일 ----
  function sajuReading(day, dateKey, period, seed) {
    const depth = isNode ? require('../data/saju-depth.js').SAJU_DEPTH_TEXT : SAJU_DEPTH_TEXT;
    const sipsinOf = isNode ? require('./saju-calc.js').getSipsin : getSipsin;
    const mine = calcStem(day.stemIdx);
    const view = function (pillar) { return { pillar: pillar, name: F.pillarName(pillar), sipsin: sipsinOf(day.stemIdx, pillar.stemIdx), group: F.elementGroup(mine, calcStem(pillar.stemIdx)), relation: F.branchRelation(day.branchIdx, pillar.branchIdx) }; };
    const tone = function (r) { return GOOD.indexOf(r) !== -1 ? 'good' : CAREFUL.indexOf(r) !== -1 ? 'careful' : ''; };
    const d = F.parse(dateKey), turn = F.groupTurn(dateKey), s = seed.concat('saju');
    if (!period || period === 'today') {
      const now = view(F.dayPillar(d)), rel = ddiText.relation[now.relation], relTurn = relationTurn(day.branchIdx, now.pillar.branchIdx, dateKey);
      return {
        title: '오늘의 흐름', chips: ['오늘은 ' + now.name + '일', now.sipsin, rel.name.replace('내 띠의 날', '나와 같은 자리의 날')],
        texts: [F.rotate(depth.today[now.sipsin], Math.floor(F.dayTurn(dateKey) / 10), s.concat(now.sipsin)), '태어난 날의 아래 글자와 견주면 ' + rel.short + '입니다. ' + F.rotate(rel.day, relTurn, s.concat(now.relation))],
        areas: ddiAreas(now.group, turn, s).map(function (a) { return { label: a.label.replace('애정운', '사랑').replace('재물운', '돈').replace('직장·학업운', '일과 공부').replace('대인운', '사람'), text: a.text }; }),
        list: [], notes: doDontNotes(ddiText.doDont[now.relation], relTurn, s.concat(now.relation))
      };
    }
    if (period === 'week') {
      const week = F.days(dateKey, 7).map(function (x) { return Object.assign({ date: x, label: F.dateLabel(x) }, view(F.dayPillar(x))); });
      const main = mostCommon(week.map(function (x) { return x.group; }));
      return {
        title: '앞으로 7일의 흐름', chips: [shortDate(d) + '~' + shortDate(week[6].date)],
        texts: ['날마다 드는 글자가 나를 뜻하는 글자(일간)와 태어난 날의 아래 글자(일지)에 어떤 일을 하는지 차례로 봅니다. 초록 줄은 어울리기 편한 날, 주황 줄은 여유를 둘 날입니다.'],
        list: week.map(function (x) { return { label: x.label, tag: x.name + '일 · ' + x.sipsin, text: depth.sipsinShort[x.sipsin] + ', ' + ddiText.relation[x.relation].short, tone: tone(x.relation) }; }),
        areas: spanAreas(ddiText.span, main, Math.floor(F.dayTurn(dateKey) / 7), s, [['love', '사랑'], ['money', '돈'], ['work', '일과 공부'], ['people', '사람']]), notes: []
      };
    }
    const count = { month: 1, month3: 3, month6: 6, year: 12 }[period];
    const months = Array.from({ length: count }, function (_, i) { const n = i ? F.addDays({ year: d.year, month: d.month + i, day: 15 }, 0) : d; return Object.assign({ date: n, label: n.year + '년 ' + n.month + '월' }, view(F.monthPillar(n))); });
    const lead = period === 'year' ? view(F.yearPillar(d)) : months[0];
    const days = F.days(dateKey, 30).map(function (x) { return Object.assign({ date: x }, view(F.dayPillar(x))); });
    const say = function (kinds) { return days.filter(function (x) { return kinds.indexOf(x.relation) !== -1; }).map(function (x) { return shortDate(x.date); }).join(', '); };
    const yearRelation = function (r) { return ddiText.relation[r].year.replace('열두 해 만에 돌아온 내 띠의 해입니다', '태어난 날의 아래 글자와 같은 글자가 든 해입니다'); };
    const upcoming = period === 'year' ? nextYearOf(d) : null;
    const next = upcoming && { year: upcoming.year, view: view(upcoming.pillar) };
    const texts = period === 'year' ? ddiText.year[lead.group].slice(0, 1).concat(yearRelation(lead.relation))
      : [ddiText.month[lead.group], relationMonth(day.branchIdx, lead.pillar.branchIdx)];
    return {
      title: period === 'year' ? '올해의 흐름' : count === 1 ? '이번 달의 흐름' : '앞으로 ' + count + '개월의 흐름',
      chips: [lead.name + (period === 'year' ? '년' : '월'), lead.sipsin], texts: texts,
      areas: period === 'year' ? ddiText.year[lead.group].slice(1).map(function (t, i) { return { label: ['일', '돈', '사람'][i], text: t }; })
        : spanAreas(ddiText.span, lead.group, months[0].date.year * 12 + months[0].date.month, s, [['love', '사랑'], ['money', '돈'], ['work', '일과 공부'], ['people', '사람']]),
      list: months.slice(period === 'year' ? 0 : 1).map(function (x) { return { label: x.label, tag: x.name + '월 · ' + x.sipsin, text: depth.sipsinShort[x.sipsin] + ', ' + ddiText.relation[x.relation].short.replace(/날$/, '달'), tone: tone(x.relation) }; }),
      notes: (next ? [{ label: next.year + '년(' + next.view.name + '년) 미리 보기', text: ddiText.year[next.view.group][0] + ' ' + yearRelation(next.view.relation) }] : []).concat([{ label: '30일 안에 어울리기 편한 날', text: say(['yukhap', 'samhap']) }, { label: '30일 안에 여유를 둘 날', text: say(['chung', 'wonjin']) }])
    };
  }

  return { sajuReading: sajuReading, ddiReading: ddiReading, zodiacReading: zodiacReading, keyOf: keyOf, span: span, shortDate: shortDate };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = { FlowReading };
