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
    return new File([blob], 'gamanjeombang-' + todayKey() + '.png', { type: 'image/png' });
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
