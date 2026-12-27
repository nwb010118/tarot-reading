// 공유하기·이미지 저장 버튼의 공통 동작. 첫 화면(app.js)과 신년 리포트 화면(report-2027-page.js)이 함께 쓴다.
// share-card.js의 renderShareCard와 seeded-random.js의 todayKey가 먼저 있어야 한다.
const SHARE_BUTTON_LABEL = '공유하기';

function flashButton(button, text, label) {
  button.textContent = text;
  setTimeout(function () { button.textContent = label; }, 1500);
}

// 이미지 카드 파일을 미리 만든다. 캔버스를 못 쓰는 환경이면 file은 null로 끝난다.
function prepareShareFile(spec) {
  const holder = { file: undefined };
  holder.promise = Promise.resolve().then(function () { return renderShareCard(spec); }).then(function (blob) {
    return new File([blob], 'unmyeongpocket-' + todayKey() + '.png', { type: 'image/png' });
  }).catch(function () { return null; }).then(function (file) {
    holder.file = file;
    return file;
  });
  return holder;
}

// PC(Windows 등)의 공유 창은 카카오톡에 파일만 넘기고 글·링크를 버리므로 휴대폰에서만 공유 시트를 쓴다
function isMobileDevice() {
  if (navigator.userAgentData && typeof navigator.userAgentData.mobile === 'boolean') return navigator.userAgentData.mobile;
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

// 카카오톡 같은 앱 안의 브라우저는 파일 내려받기와 인쇄를 조용히 무시한다. 성공했다고 알리지 않도록 따로 가린다.
function isKakaoBrowser() { return /KAKAOTALK/i.test(navigator.userAgent || ''); }
function isInAppBrowser() { return /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|\bLine\//i.test(navigator.userAgent || ''); }

// 화면 위에 띄우는 안내 창. spec: { title, imageUrl, text, action: { label, run } }
function openShareSheet(spec, opener) {
  const sheet = document.createElement('div');
  sheet.className = 'share-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', spec.title);
  const panel = document.createElement('div');
  panel.className = 'share-sheet-panel';
  const add = function (tag, text) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    panel.appendChild(el);
    return el;
  };
  const close = function () {
    document.removeEventListener('keydown', onKey);
    sheet.remove();
    if (opener) opener.focus({ preventScroll: true });
  };
  const onKey = function (event) {
    if (event.key === 'Escape') { close(); return; }
    if (event.key !== 'Tab') return;
    const buttons = Array.from(panel.querySelectorAll('button'));
    const next = buttons.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
    event.preventDefault();
    buttons[(next + buttons.length) % buttons.length].focus();
  };
  add('h2', spec.title);
  add('p', spec.text);
  if (spec.imageUrl) {
    const img = add('img');
    img.src = spec.imageUrl;
    img.alt = '저장할 이미지 카드';
  }
  if (spec.action) {
    const act = add('button', spec.action.label);
    act.type = 'button';
    act.className = 'share-sheet-main';
    act.addEventListener('click', spec.action.run);
  }
  const closeButton = add('button', '닫기');
  closeButton.type = 'button';
  closeButton.addEventListener('click', close);
  sheet.addEventListener('click', function (event) { if (event.target === sheet) close(); });
  document.addEventListener('keydown', onKey);
  sheet.appendChild(panel);
  document.body.appendChild(sheet);
  panel.querySelector('button').focus({ preventScroll: true });
}

// 앱 안에서는 이미지를 크게 띄워 길게 눌러 저장하게 한다. 공유 창이 파일을 받으면 그쪽 저장 메뉴도 열어 준다.
function showImageToKeep(file, button) {
  const reader = new FileReader();
  reader.onload = function () {
    const canShare = Boolean(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
    openShareSheet({
      title: '이미지 저장', imageUrl: reader.result,
      text: '이미지를 길게 누른 뒤 저장을 골라 주세요.' + (canShare ? ' 메뉴가 나오지 않으면 아래 버튼을 눌러 주세요.' : ''),
      action: canShare ? { label: '저장 메뉴 열기', run: function () { navigator.share({ files: [file] }).catch(function () {}); } } : null
    }, button);
  };
  reader.readAsDataURL(file);
}

// 인쇄 창을 연다. 앱 안의 브라우저이면 바깥 브라우저로 여는 방법을 알려 준다.
function printOrGuide(pageUrl, button) {
  if (!isInAppBrowser() && typeof window.print === 'function') { window.print(); return; }
  const kakao = isKakaoBrowser();
  openShareSheet({
    title: 'PDF로 저장',
    text: '이 앱 안에서는 PDF를 만들 수 없어요. 사파리나 크롬으로 열어 생일을 한 번 더 입력한 뒤 ‘PDF로 저장’을 눌러 주세요. 생일은 어디에도 저장하지 않아 다시 입력해야 합니다.',
    action: kakao ? {
      label: '사파리·크롬으로 열기',
      run: function () { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(pageUrl); }
    } : null
  }, button);
}

// 클립보드 API가 막힌 환경(권한 거부 등)을 위한 예전 방식 복사. 클릭 직후에 동기로 불러야 한다.
function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
  area.remove();
  return ok;
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(function (err) {
      if (legacyCopy(text)) return;
      throw err;
    });
  }
  return legacyCopy(text) ? Promise.resolve() : Promise.reject(new Error('copy failed'));
}

// 공유 시트를 안 쓰면 글(링크 포함)만 복사한다. 이미지는 '이미지 저장' 버튼으로 따로 받는다.
function shareFallback(text, button) {
  copyText(text).then(function () {
    flashButton(button, '글·링크를 복사했어요!', SHARE_BUTTON_LABEL);
  }).catch(function () {
    flashButton(button, '복사에 실패했어요', SHARE_BUTTON_LABEL);
  });
}

// 미리 만들어 둔 이미지 카드를 PNG 파일로 내려받는다
function saveShareImage(holder, button) {
  const label = button.textContent;
  button.disabled = true;
  holder.promise.then(function (file) {
    button.disabled = false;
    if (!file) {
      flashButton(button, '이미지를 만들지 못했어요', label);
      return;
    }
    if (isInAppBrowser()) {
      showImageToKeep(file, button);
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    flashButton(button, '이미지를 저장했어요!', label);
  });
}

// 공유하기는 글과 링크만 보낸다. 이미지는 '이미지 저장' 버튼으로만 받는다(공유와 저장을 분리).
// 휴대폰은 공유 시트, PC는 글·링크 복사(Windows 공유 창은 카카오톡 PC에 글을 넘기지 않는다).
function shareText(text, button) {
  if (isMobileDevice() && navigator.share) {
    navigator.share({ text: text }).catch(function (err) {
      if (!err || err.name !== 'AbortError') shareFallback(text, button);
    });
    return;
  }
  shareFallback(text, button);
}
