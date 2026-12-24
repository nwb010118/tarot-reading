// 태어난 날짜와 시각을 숫자로 적는 칸에서 쓰는 도구.
// 날짜는 19950520처럼 적고 lunar-convert.js의 parseLunarDateText가 읽는다. 시각은 24시간제로 1430처럼 적는다.

// 달력에 있는 날짜인지 본다. 글자로 적는 칸은 2월 30일을 브라우저가 막아 주지 않는다.
function isSolarDate(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

const BirthTime = {
  // '1430', '14:30', '14시 30분'을 읽는다. 세 자리(143)는 1시 43분인지 14시 3□분을 적다 만 것인지 알 수 없어 받지 않는다.
  parse: function (text) {
    const t = String(text || '').trim();
    const m = /^(\d{2})(\d{2})$/.exec(t) || /^(\d{1,2})\s*[:.시]\s*(\d{2})\s*분?$/.exec(t);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
    return { hour: Number(m[1]), minute: Number(m[2]) };
  },

  label: function (time) {
    const hour = time.hour === 0 ? '밤 12시' : time.hour === 12 ? '낮 12시'
      : (time.hour < 12 ? '오전 ' : '오후 ') + (time.hour % 12) + '시';
    return hour + (time.minute ? ' ' + time.minute + '분' : '');
  },

  // 칸 아래에 적은 시각을 말로 읽어 주는 줄을 붙인다. 오후 2시를 0200으로 적으면 바로 알아볼 수 있다.
  // 코드가 칸의 값을 바꿨을 때는 돌려받은 함수를 불러 줄을 맞춘다.
  attach: function (input) {
    const doc = input.ownerDocument;
    const hint = doc.createElement('p');
    hint.className = 'time-hint';
    hint.id = input.id + '-hint';
    hint.setAttribute('aria-live', 'polite');
    input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), hint.id].filter(Boolean).join(' '));
    input.insertAdjacentElement('afterend', hint);
    function sync() {
      const time = BirthTime.parse(input.value);
      hint.textContent = time ? BirthTime.label(time) + (time.minute ? '으로' : '로') + ' 볼게요.' : '오후 2시 30분은 1430으로 적어 주세요.';
      hint.classList.toggle('read', Boolean(time));
    }
    input.addEventListener('input', sync);
    // 뒤로 가기로 칸의 값만 되살아나도 어긋나지 않게 한다
    doc.defaultView.addEventListener('pageshow', sync);
    sync();
    return sync;
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = { isSolarDate, BirthTime };
