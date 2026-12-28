// 이용 통계: 첫 화면·신년 리포트 방문, 운세별로 결과를 본 수, 신년 리포트 버튼을 누른 수만 GoatCounter로 보낸다.
// 생년월일 입력칸이 있는 페이지라 외부 스크립트를 불러오지 않고, 아래에 적은 항목만 직접 보낸다.
// 보내는 항목을 바꾸면 legal.html의 '이용 통계'도 함께 고친다.
(function (root) {
  const GOATCOUNTER_CODE = 'unmyeongpocket'; // https://<코드>.goatcounter.com 의 <코드>. 비우면 아무것도 보내지 않는다.
  const SITE_HOST = 'nwb010118.github.io';
  const HITS = {
    home: { path: '/tarot-reading/', title: '첫 화면', visit: true },
    tarot: { path: 'reading-tarot', title: '타로 결과 봄' },
    saju: { path: 'reading-saju', title: '사주 결과 봄' },
    zodiac: { path: 'reading-zodiac', title: '별자리 결과 봄' },
    ddi: { path: 'reading-ddi', title: '띠운세 결과 봄' },
    compatibility: { path: 'reading-compatibility', title: '궁합 결과 봄' },
    visit: { path: '/tarot-reading/newyear-2027.html', title: '2027 신년 리포트', visit: true },
    done: { path: 'newyear-2027-done', title: '리포트 완성' },
    image: { path: 'newyear-2027-image', title: '이미지 저장 누름' },
    pdf: { path: 'newyear-2027-pdf', title: 'PDF로 저장 누름' },
    share: { path: 'newyear-2027-share', title: '공유하기 누름' }
  };

  function canCount(code, env) {
    return /^[a-z0-9-]+$/i.test(code) && env.hostname === SITE_HOST && !env.webdriver
      && env.doNotTrack !== '1' && env.globalPrivacyControl !== true;
  }

  function hitUrl(code, name, info) {
    const hit = Object.prototype.hasOwnProperty.call(HITS, name) ? HITS[name] : null;
    if (!hit) return null;
    const query = new URLSearchParams({ p: hit.path, t: hit.title, s: String(info.width), rnd: Math.random().toString(36).slice(2, 7) });
    if (hit.visit) {
      const referrer = String(info.referrer || '').split(/[?#]/)[0];
      if (referrer) query.set('r', referrer);
    } else {
      query.set('e', 'true');
    }
    return 'https://' + code + '.goatcounter.com/count?' + query.toString();
  }

  // 통계가 막히거나 실패해도 운세 이용에는 영향이 없어야 한다
  function count(name) {
    try {
      const nav = root.navigator;
      const env = { hostname: root.location.hostname, webdriver: nav.webdriver, doNotTrack: nav.doNotTrack, globalPrivacyControl: nav.globalPrivacyControl };
      if (!canCount(GOATCOUNTER_CODE, env)) return;
      const url = hitUrl(GOATCOUNTER_CODE, name, { referrer: root.document.referrer, width: root.screen.width });
      if (url && !(nav.sendBeacon && nav.sendBeacon(url))) new root.Image().src = url;
    } catch (err) { /* 세지 못해도 그대로 둔다 */ }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { canCount: canCount, hitUrl: hitUrl };
  else root.SiteStats = { count: count };
})(typeof window !== 'undefined' ? window : globalThis);
