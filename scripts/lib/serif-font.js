// 제목 글꼴(Noto Serif KR)을 페이지에 실제로 나오는 글자만 받게 한다.
// 구글 글꼴의 text= 기능을 쓰므로 글씨 모양은 그대로이고 용량만 줄어든다.
// 첫 화면과 신년 리포트는 풀이가 그때그때 바뀌므로, 빠진 글자를 채울 전체 목록(serif-rest)도 뒤이어 켠다.
const FULL = 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;600&display=swap';
const LINE = /<link (?:id="serif-rest" )?rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Serif\+KR[^\n]*<\/noscript>/;
const ONLOAD = /<link rel="stylesheet" href="https:\/\/cdn\.jsdelivr\.net[^>]*onload="([^"]*)"/;

function decode(text) {
  return text.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

// 제목 글꼴을 쓰는 자리: 사이트 이름, 제목, 질문(dt), 배너의 큰 글씨, 한자
function serifChars(html, extra) {
  const body = html.slice(html.indexOf('<body')).replace(/<script[\s\S]*?<\/script>/g, '');
  const found = [' ', extra || ''];
  [/<a class="brand"[\s\S]*?<\/a>/g, /<(h[1-6])[\s>][\s\S]*?<\/\1>/g, /<dt[\s>][\s\S]*?<\/dt>/g, /<strong[\s>][\s\S]*?<\/strong>/g,
    /<(\w+) class="(?:han|ny-han|step-number|reading-lead)"[\s\S]*?<\/\1>/g].forEach(function (re) {
    (body.match(re) || []).forEach(function (part) { found.push(decode(part.replace(/^<[^>]*>/, ''))); });
  });
  return Array.from(new Set(found.join(''))).filter(function (c) { return c >= ' '; }).sort().join('');
}

function withSerifFont(html, options) {
  const opts = options || {};
  if (!LINE.test(html)) throw new Error('제목 글꼴 줄을 찾지 못했습니다');
  const href = FULL.replace('&display', '&text=' + encodeURIComponent(serifChars(html, opts.extra)).replace(/'/g, '%27') + '&display');
  const noscript = function (url) { return '<noscript><link rel="stylesheet" href="' + url + '"></noscript>'; };
  let line = '<link rel="stylesheet" href="' + href + '" media="print" onload="this.media=\'all\'">' + noscript(href);
  if (opts.dynamic) {
    // 뒤에 적은 글꼴이 이기므로 전체 목록을 먼저 적고, 두 줄을 한꺼번에 켠다
    const after = html.includes('function useFontAfterHero') ? 'useFontAfterHero(this)' : 'useSerif(this)';
    line = '<link id="serif-rest" rel="stylesheet" href="' + FULL + '" media="print">' +
      '<link rel="stylesheet" href="' + href + '" media="print" onload="' + after + '" onerror="' + after + '">' + noscript(FULL);
  }
  return html.replace(LINE, function () { return line; });
}

module.exports = { withSerifFont, serifChars, FULL };
