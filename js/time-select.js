// 태어난 시각을 24시간제(0~23시)로 고르는 칸. 기기 언어에 따라 오전·오후가 붙는 시간 입력칸 대신 쓴다.
// 고른 값은 원래 입력칸(input)에 '10:13' 꼴로 넣으므로 읽는 쪽은 바뀌지 않는다.
const TimeSelect = {
  attach: function (input) {
    const doc = input.ownerDocument;
    const box = doc.createElement('div');
    box.className = 'time-select';
    function make(id, label, unit, count, placeholder) {
      const el = doc.createElement('select');
      el.id = input.id + id;
      el.setAttribute('aria-label', label);
      if (placeholder) el.add(new Option(placeholder, ''));
      for (let i = 0; i < count; i += 1) el.add(new Option(i + unit, String(i).padStart(2, '0')));
      box.appendChild(el);
      return el;
    }
    const hour = make('-hour', '태어난 시 (0시부터 23시)', '시', 24, '시 선택');
    const minute = make('-minute', '태어난 분', '분', 60, '');
    const describedBy = input.getAttribute('aria-describedby');
    if (describedBy) hour.setAttribute('aria-describedby', describedBy);
    input.parentNode.insertBefore(box, input);

    // 입력칸의 값과 잠김 상태를 고르는 칸에 옮긴다
    function sync() {
      const parts = input.value ? input.value.split(':') : ['', '00'];
      hour.value = parts[0];
      minute.value = parts[1];
      hour.disabled = input.disabled;
      minute.disabled = input.disabled;
    }
    box.addEventListener('change', function () { input.value = hour.value ? hour.value + ':' + minute.value : ''; });
    // 새로고침이나 뒤로 가기로 입력칸 값만 되살아나도 화면과 어긋나지 않게 한다
    doc.defaultView.addEventListener('pageshow', sync);
    sync();
    return { hour: hour, minute: minute, sync: sync };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = { TimeSelect };
