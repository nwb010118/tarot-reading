// 신년 리포트 화면(newyear-2027.html): 입력을 확인해 Report2027.build에 넘기고 결과를 그린다.
// 입력한 생년월일시와 성별은 저장하지 않으며 주소창, 공유 글, 이미지에 넣지 않는다. 인쇄물에서는 '입력한 생일' 줄을 숨긴다
// (본문의 대운 나이와 '…인 여자의' 같은 풀이는 본인이 저장하는 리포트 내용이라 그대로 인쇄된다).
(function () {
  const PAGE_URL = 'https://nwb010118.github.io/tarot-reading/newyear-2027.html';
  const THEME_COLOR = { siksang: '--ny-water', jaeseong: '--ny-wood', gwanseong: '--ny-fire', inseong: '--ny-earth', bigeop: '--ny-metal' };
  const ELEMENTS = { 목: ['나무', '--ny-wood'], 화: ['불', '--ny-fire'], 토: ['흙', '--ny-earth'], 금: ['쇠', '--ny-metal'], 수: ['물', '--ny-water'] };
  const GLYPH_CLASS = { 목: 'el-wood', 화: 'el-fire', 토: 'el-earth', 금: 'el-metal', 수: 'el-water' };
  const $ = function (id) { return document.getElementById(id); };
  const startEl = $('ny-start');
  const reportEl = $('ny-report');
  const formEl = $('ny-form');
  const dateInput = $('ny-date');
  const timeInput = $('ny-time');
  const timeUnknown = $('ny-time-unknown');
  const leapInput = $('ny-leap');
  const lunarInput = $('ny-lunar');
  const maleInput = $('ny-male');
  const femaleInput = $('ny-female');
  const errorEl = $('ny-error');
  const sharedEl = $('ny-shared');
  const START_TITLE = document.title;
  let current = null; // { report, file }
  BirthTime.attach(timeInput);

  function fail(message, input) {
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
    [dateInput, timeInput].forEach(function (el) { el.setAttribute('aria-invalid', String(el === input)); });
    input.focus();
    return null;
  }

  // 화면 입력을 Report2027.build에 넘길 모양으로 바꾼다. 잘못된 입력이면 안내를 띄우고 null.
  function readInput() {
    const lunar = lunarInput.checked;
    if (!dateInput.value.trim()) return fail('생년월일을 입력해주세요.', dateInput);
    const date = parseLunarDateText(dateInput.value);
    if (!date) return fail('생년월일을 19950520처럼 숫자 8자리로 입력해주세요.', dateInput);
    if (date.year < 1900 || date.year > new Date().getFullYear()) {
      return fail('1900년부터 올해 사이의 생년월일만 볼 수 있어요.', dateInput);
    }
    const leap = lunar && leapInput.checked;
    if (leap && getLunarLeapMonth(date.year) !== date.month) {
      return fail(date.year + '년 ' + date.month + '월은 윤달이 아니에요. ‘윤달이에요’ 체크를 풀어주세요.', dateInput);
    }
    const time = timeUnknown.checked ? { hour: 0, minute: 0 } : BirthTime.parse(timeInput.value);
    if (!time) {
      return fail(timeInput.value.trim() ? '태어난 시각을 0930이나 1430처럼 숫자 4자리로 입력해주세요.'
        : '태어난 시각을 입력하거나 ‘태어난 시간을 몰라요’를 골라주세요.', timeInput);
    }
    if (!maleInput.checked && !femaleInput.checked) return fail('성별을 골라주세요.', maleInput);
    return {
      calendar: lunar ? 'lunar' : 'solar', leap: leap, year: date.year, month: date.month, day: date.day,
      hour: time.hour, minute: time.minute, timeUnknown: timeUnknown.checked, gender: maleInput.checked ? 'male' : 'female'
    };
  }

  function dateText(d) { return d.year + '년 ' + d.month + '월 ' + d.day + '일'; }
  function birthText(input, report) {
    const time = input.timeUnknown ? '시간 모름'
      : input.hour + '시' + (input.minute ? ' ' + input.minute + '분' : '');
    const gender = input.gender === 'male' ? ', 남자' : ', 여자';
    if (input.calendar === 'solar') return '양력 ' + dateText(input) + ' ' + time + gender;
    return '음력 ' + (input.leap ? '윤달 ' : '') + dateText(input) + ' ' + time + ' (양력 ' + dateText(report.solarDate) + ')' + gender;
  }

  function p(text) { return text ? '<p>' + text + '</p>' : ''; }
  function section(title, body) { return '<section><h3>' + title + '</h3>' + body + '</section>'; }
  function glyph(char, element) { return '<i class="' + GLYPH_CLASS[element] + '">' + char + '</i>'; }
  function pillar(report, seat, label) {
    const x = report.pillars[seat];
    return '<div' + (seat === 'day' ? ' class="me"' : '') + '><span>' + label + '</span><b>'
      + (x ? glyph(x.hanja[0], x.elements[0]) + glyph(x.hanja[1], x.elements[1]) : '<i>·</i><i>·</i>') + '</b><span>' + (x ? x.name : '모름') + '</span></div>';
  }
  function actions(again) {
    return '<div class="ny-actions"><div class="ny-buttons">'
      + '<button type="button" data-act="image">이미지 저장</button>'
      + '<button type="button" data-act="share">' + SHARE_BUTTON_LABEL + '</button>'
      + '<button type="button" data-act="print">PDF로 저장</button>'
      + '<button type="button" data-act="again">다른 생일로 보기</button></div>'
      + (again ? '<p class="ny-hint">공유 글과 이미지에는 생년월일시가 들어가지 않습니다. PDF는 인쇄 창에서 ‘PDF로 저장’을 고르면 됩니다. 카카오톡 같은 앱 안에서는 PDF를 만들 수 없으니 사파리나 크롬으로 열어 주세요.</p>' : '')
      + '</div>';
  }

  function reportHtml(r, birth) {
    const cover = '<header class="ny-cover"><p class="ny-brand"><b>운명포켓</b><span>' + r.ilganName + ', ' + r.ilganImage + '</span></p>'
      + '<div><p class="ny-han" aria-hidden="true">丁未</p><h2 id="ny-title" tabindex="-1">2027 정미년 신년 리포트</h2>'
      + '<p class="ny-one">' + r.cover + '</p></div></header>';

    const me = '<p class="ny-birth">입력한 생일: ' + birth + '</p>'
      + '<div class="ny-pillars">' + pillar(r, 'hour', '시간') + pillar(r, 'day', '날 (나)') + pillar(r, 'month', '달') + pillar(r, 'year', '해') + '</div>'
      + p(r.me[0])
      + '<ul class="ny-elements">' + Object.keys(r.counts).map(function (el) {
        return '<li><span>' + ELEMENTS[el][0] + '</span><i style="--w:' + (r.counts[el] / r.total * 100) + '%;--c:var(' + ELEMENTS[el][1] + ')"></i><span>' + r.counts[el] + '개</span></li>';
      }).join('') + '</ul>'
      + r.me.slice(1).map(p).join('')
      + r.notices.map(function (t) { return '<p class="ny-note">' + t + '</p>'; }).join('');

    const decade = r.decade && '<p class="ny-lead">' + r.decade.headline + '</p>' + p(r.decade.intro) + p(r.decade.body)
      + (r.decade.year ? '<h4>이 흐름 속의 2027년</h4>' + p(r.decade.year) : '');

    const half = function (i) { return r.months[i].range.split(' ~')[0] + '부터 여섯 구간'; };
    const year = '<p class="ny-lead">' + r.year.headline + '</p>' + p(r.year.intro) + p(r.year.detail) + p(r.year.arrival) + p(r.year.facing)
      + '<h4>' + half(0) + '</h4>' + p(r.year.firstHalf) + '<h4>' + half(6) + '</h4>' + p(r.year.secondHalf)
      + '<ul class="ny-stages">' + r.stages.map(function (s) {
        return '<li style="--c:var(' + THEME_COLOR[s.group] + ')"><button type="button" data-month="' + s.firstMonth + '"><span class="d">' + s.range
          + '</span><span class="s">' + s.title + '</span><span class="g">' + s.theme + '</span></button></li>';
      }).join('') + '</ul>';

    const areas = r.areas.map(function (a) {
      return '<div class="ny-area"><p class="k">' + a.name + '</p><h4>' + a.headline + '</h4>' + p(a.body) + p(a.extra) + '<p class="ny-try"><b>기억할 점</b>' + a.tip + '</p></div>';
    }).join('');

    const months = p(r.period.beforeText) + p(r.facingGuide) + r.months.map(function (m) {
      return '<article class="ny-month" id="ny-month-' + m.index + '" tabindex="-1" style="--c:var(' + THEME_COLOR[m.group] + ')"><p class="date">' + m.range + '</p>'
        + '<p class="meta">' + m.term + '부터 · ' + m.pillar.name + '(' + m.pillar.hanja + ')월 · 주제는 ' + m.theme + '</p>'
        + '<h4>' + m.headline + '</h4>' + p(m.body) + (m.note ? '<p class="ny-note">' + m.note + '</p>' : '')
        + '<p class="ny-try"><b>해볼 일</b>' + m.todo + '</p></article>';
    }).join('');

    const three = '<ol class="ny-three">' + r.three.map(function (t) { return '<li><h4>' + t.headline + '</h4>' + p(t.body) + '</li>'; }).join('') + '</ol>';
    const calc = '<div class="ny-calc"><ul>' + r.calcNotes.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' + p(r.disclaimer) + '</div>';

    return cover + actions(false) + section('내 사주 한눈에 보기', me)
      + (decade ? section('10년 흐름 (대운)', decade) : '') + section('2027년 전체 흐름', year) + section('분야별 흐름', areas)
      + section('달마다의 흐름', months) + section('올해 기억할 세 가지', three) + section('어떻게 계산했나요', calc) + actions(true);
  }

  function shareSummary(r) {
    return '2027 정미년 신년 리포트\n' + PAGE_URL + '#r=' + r.ilganKey + '\n\n나를 나타내는 글자: ' + r.ilganName + ', ' + r.ilganImage
      + '\n\n' + r.cover + '\n\n조언: ' + r.three[0].headline + '.';
  }

  // 공유 링크(#r=태어난 날의 글자)로 들어오면 보낸 사람의 요약을 입력 화면 위에 보여 준다.
  // 링크에는 열 가지 글자 중 하나만 있고, # 뒤의 값은 서버로 전송되지 않는다.
  function showShared() {
    const match = /^#r=([a-z]+)$/.exec(location.hash);
    const s = match && Report2027.summary(match[1]);
    sharedEl.classList.toggle('hidden', !s);
    sharedEl.innerHTML = s ? '<p class="ny-shared-label">공유받은 2027 신년운세</p>'
      + '<h2>' + s.ilganName + ', ' + s.ilganImage + '</h2><p class="ny-one">' + s.cover + '</p>'
      + '<p class="ny-try"><b>올해의 조언</b>' + s.advice + '.</p>'
      + '<button type="button" class="ny-primary">내 신년 리포트 만들기</button>'
      + '<p class="ny-hint">보낸 분의 생일은 링크에 들어 있지 않아 요약만 보여 드립니다.</p>' : '';
  }

  // 입력 화면과 리포트 화면을 바꾼다. 뒤로 가기로 입력 화면에 돌아올 수 있게 기록은 부르는 쪽에서 쌓는다.
  function show(report) {
    startEl.classList.toggle('hidden', report);
    reportEl.classList.toggle('hidden', !report);
    document.title = report ? '2027 정미년 신년 리포트 - 운명포켓' : START_TITLE;
    window.scrollTo(0, 0);
    (report ? $('ny-title') : dateInput).focus({ preventScroll: true });
  }

  function syncForm() {
    $('ny-leap-row').classList.toggle('hidden', !lunarInput.checked);
    timeInput.disabled = timeUnknown.checked;
  }

  sharedEl.addEventListener('click', function (event) {
    if (!event.target.closest('button')) return;
    formEl.scrollIntoView({ block: 'start' });
    dateInput.focus({ preventScroll: true });
  });
  window.addEventListener('hashchange', showShared);

  formEl.addEventListener('change', function (event) {
    syncForm();
    // 성별을 고르면 '골라주세요' 안내를 바로 지운다. 글자 칸에서 지우면 버튼이 움직여 누르던 자리가 어긋나므로 여기서만 한다.
    if (event.target === maleInput || event.target === femaleInput) errorEl.classList.add('hidden');
  });
  formEl.addEventListener('submit', function (event) {
    event.preventDefault();
    errorEl.classList.add('hidden');
    const input = readInput();
    if (!input) return;
    const report = Report2027.build(input);
    if (!report) {
      fail('없는 날짜예요. 생년월일과 양력·음력 선택을 다시 확인해주세요.', dateInput);
      return;
    }
    const born = report.solarDate;
    const now = new Date();
    if (new Date(born.year, born.month - 1, born.day) > now) {
      fail('오늘 이후의 날짜예요. 생년월일을 다시 확인해주세요.', dateInput);
      return;
    }
    [dateInput, timeInput].forEach(function (el) { el.removeAttribute('aria-invalid'); });
    current = {
      report: report,
      file: prepareShareFile({
        title: '2027 신년 리포트 · ' + report.ilganName + ', ' + report.ilganImage, lead: report.cover, images: [], keepWords: true,
        dateText: '2027 정미년', siteText: PAGE_URL.replace('https://', '')
      })
    };
    reportEl.innerHTML = reportHtml(report, birthText(input, report));
    history.pushState({ nyReport: true }, '');
    show(true);
    ReportStats.count('done');
  });

  reportEl.addEventListener('click', function (event) {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.month) {
      const month = $('ny-month-' + button.dataset.month);
      month.scrollIntoView({ block: 'start' });
      month.focus({ preventScroll: true });
      return;
    }
    if (button.dataset.act === 'image') {
      saveShareImage(current.file, button);
      ReportStats.count('image');
    }
    if (button.dataset.act === 'share') {
      shareText(shareSummary(current.report), button);
      ReportStats.count('share');
    }
    if (button.dataset.act === 'print') {
      ReportStats.count('pdf');
      printOrGuide(PAGE_URL, button);
    }
    if (button.dataset.act === 'again') history.back();
  });

  window.addEventListener('popstate', function (event) {
    show(Boolean(event.state && event.state.nyReport && current));
  });

  // 새로고침하면 리포트가 사라지므로 남아 있던 화면 기록도 입력 화면으로 되돌린다
  if (history.state && history.state.nyReport) history.replaceState(null, '');
  syncForm();
  showShared();
  ReportStats.count('visit');
})();
