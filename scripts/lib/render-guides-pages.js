const { SITE_BASE } = require('./tarot-page-data.js');
const { GUIDE_CATEGORY_LABELS, GUIDE_CATEGORY_ORDER, GUIDE_CATEGORY_INTROS } = require('../../data/guides-data.js');
const { GUIDE_DATES } = require('../../data/guides-dates.js');

var OG_IMAGE_URL = SITE_BASE + 'images/og-unmyeongpocket-velvet.jpg';
var ADSENSE_SCRIPT_TAG = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3608292673018037" crossorigin="anonymous"></script>\n';

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, function (ch) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
  });
}

// /guides/ 디렉터리 안의 페이지(가이드 상세, 목록 모두)에서 공통으로 쓰는 링크 세트.
var GUIDES_DIR_LINKS = {
  homeHref: '../index.html',
  tarotHubHref: '../tarot/index.html',
  guidesHref: 'index.html',
  aboutHref: '../about.html',
  contactHref: '../contact.html',
  faqHref: '../faq.html',
  legalHref: '../legal.html'
};

function renderNav(links) {
  return '<nav class="site-nav" aria-label="사이트 내비게이션">' +
    '<a href="' + links.homeHref + '">홈</a>' +
    '<a href="' + links.tarotHubHref + '">타로 카드 백과사전</a>' +
    '<a href="' + links.guidesHref + '">운세 가이드</a>' +
    '<a href="' + links.aboutHref + '">소개</a>' +
    '</nav>';
}

function renderHeader(links) {
  return '<header class="site-header">' +
    '<a class="brand" href="' + links.homeHref + '" aria-label="운명포켓 처음으로"><span class="brand-seal" aria-hidden="true">운</span> 운명포켓 <small>마음을 비추는 곳</small></a>' +
    renderNav(links) +
    '</header>';
}

function renderFooter(links) {
  return '<footer id="site-footer">' +
    '<a href="' + links.aboutHref + '">소개</a>' +
    '<a href="' + links.contactHref + '">문의하기</a>' +
    '<a href="' + links.faqHref + '">자주 묻는 질문</a>' +
    '<a href="' + links.legalHref + '#privacy">개인정보처리방침</a>' +
    '<a href="' + links.legalHref + '#terms">이용약관</a>' +
    '<a href="' + links.legalHref + '#disclaimer">면책조항</a>' +
    '</footer>' +
    '<p id="site-disclaimer">운세는 가볍게, 선택은 당신답게.<br>오락 목적의 콘텐츠이며 전문적인 법률·의료·재정·심리 상담을 대체하지 않습니다.</p>';
}

// 연말연시 한정: 신년 리포트와 이어지는 사주·띠운세 글에만 붙는 안내. 첫 화면 배너와 같은 모양.
var NEWYEAR_REPORT_CATEGORIES = ['saju', 'ddi'];
var NEWYEAR_REPORT_LINK = '<a class="newyear-banner" href="../newyear-2027.html">' +
  '<span class="han" aria-hidden="true">丁<br>未</span>' +
  '<span class="txt"><strong>2027 신년 리포트</strong>생년월일로 보는 정미년 한 해, 무료</span>' +
  '<span class="go">내 리포트 보기 <span aria-hidden="true">→</span></span>' +
  '</a>\n';

// 글을 다 읽은 사람이 바로 해당 운세로 갈 수 있게 잇는다(첫 화면의 #saju 같은 주소를 js/salon-flow.js가 읽는다)
var GUIDE_TOOLS = {
  saju: ['#saju', '내 사주 무료로 보기'], tarot: ['#tarot', '타로 카드 무료로 뽑기'], zodiac: ['#zodiac', '오늘의 별자리 운세 보기'],
  ddi: ['#ddi', '오늘의 띠운세 보기'], compatibility: ['#compatibility', '무료 궁합 보기'], standards: ['', '운명포켓에서 운세 보기']
};

function dateLabel(iso) {
  const p = iso.split('-').map(Number);
  return p[0] + '년 ' + p[1] + '월 ' + p[2] + '일';
}

// 검색 결과에 글의 위치가 '운세 가이드 > 글 제목'으로 나오도록 알려 준다
function guideJsonLd(guide, canonicalUrl) {
  const data = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '운명포켓', item: SITE_BASE },
      { '@type': 'ListItem', position: 2, name: '운세 가이드', item: SITE_BASE + 'guides/index.html' },
      { '@type': 'ListItem', position: 3, name: guide.title, item: canonicalUrl }] },
    { '@context': 'https://schema.org', '@type': 'Article', headline: guide.title, description: guide.description, dateModified: GUIDE_DATES[guide.slug], inLanguage: 'ko-KR', image: OG_IMAGE_URL, mainEntityOfPage: canonicalUrl,
      author: { '@type': 'Organization', name: '운명포켓', url: SITE_BASE + 'about.html' }, publisher: { '@type': 'Organization', name: '운명포켓', url: SITE_BASE } }
  ];
  return '<script type="application/ld+json">' + JSON.stringify(data).replace(/</g, '\\u003c') + '</script>\n';
}

function renderGuidePage(guide, categoryGuides) {
  const pageTitle = guide.title + ' | 운명포켓';
  const canonicalUrl = SITE_BASE + 'guides/' + guide.slug + '.html';
  const categoryLabel = GUIDE_CATEGORY_LABELS[guide.category];
  const tool = GUIDE_TOOLS[guide.category] || GUIDE_TOOLS.standards;

  const siblingLinksHtml = categoryGuides
    .filter(function (g) { return g.slug !== guide.slug; })
    .map(function (g) { return '<a href="' + g.slug + '.html">' + escapeHtml(g.title) + '</a>'; })
    .join(' · ');

  return '<!DOCTYPE html>\n' +
    '<!-- 이 파일은 scripts/generate-guides-pages.js가 자동 생성합니다. 직접 수정하지 마세요 — 원고를 고친 뒤 `npm run build:guides-pages`로 재생성하세요. -->\n' +
    '<html lang="ko">\n' +
    '<head>\n' +
    ADSENSE_SCRIPT_TAG +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    '<title>' + escapeHtml(pageTitle) + '</title>\n' +
    '<meta name="theme-color" content="#020817">\n' +
    '<link rel="icon" type="image/svg+xml" href="../images/moon-mark.svg">\n' +
    '<meta name="description" content="' + escapeHtml(guide.description) + '">\n' +
    '<link rel="canonical" href="' + canonicalUrl + '">\n' +
    guideJsonLd(guide, canonicalUrl) +
    '<meta property="og:type" content="article">\n' +
    '<meta property="og:title" content="' + escapeHtml(pageTitle) + '">\n' +
    '<meta property="og:description" content="' + escapeHtml(guide.description) + '">\n' +
    '<meta property="og:url" content="' + canonicalUrl + '">\n' +
    '<meta property="og:image" content="' + OG_IMAGE_URL + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:image" content="' + OG_IMAGE_URL + '">\n' +
    '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" media="print" onload="this.media=\'all\'"><noscript><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"></noscript>\n' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;600&display=swap" media="print" onload="this.media=\'all\'"><noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;600&display=swap"></noscript>\n' +
    '<link rel="stylesheet" href="../css/style.css">\n' +
    '<link rel="stylesheet" href="../css/salon.css">\n' +
    '<link rel="stylesheet" href="../css/refresh.css">\n' +
    '<link rel="stylesheet" href="../css/pocket.css">\n' +
    '</head>\n' +
    '<body>\n' +
    '<div id="app" class="legal-page">\n' +
    renderHeader(GUIDES_DIR_LINKS) +
    '<p class="hero-copy"><a href="' + GUIDES_DIR_LINKS.homeHref + '">홈</a> &gt; <a href="' + GUIDES_DIR_LINKS.guidesHref + '">운세 가이드</a> &gt; ' + escapeHtml(guide.title) + '</p>\n' +
    '<section class="legal-section">\n' +
    '<h1>' + escapeHtml(guide.title) + '</h1>\n' +
    '<p class="eyebrow">' + escapeHtml(categoryLabel) + ' · 수정: <time datetime="' + GUIDE_DATES[guide.slug] + '">' + dateLabel(GUIDE_DATES[guide.slug]) + '</time></p>\n' +
    guide.bodyHtml.join('\n') + '\n' +
    '</section>\n' +
    (NEWYEAR_REPORT_CATEGORIES.includes(guide.category) ? NEWYEAR_REPORT_LINK : '') +
    (siblingLinksHtml ? '<p>같은 카테고리의 다른 가이드: ' + siblingLinksHtml + '</p>\n' : '') +
    '<p class="guide-start"><a class="cta-home" href="' + GUIDES_DIR_LINKS.homeHref + tool[0] + '">' + escapeHtml(tool[1]) + ' ↗</a></p>\n' +
    renderFooter(GUIDES_DIR_LINKS) +
    '</div>\n' +
    '</body>\n' +
    '</html>\n';
}

function renderGuidesIndexPage(allGuides) {
  const pageTitle = '운세 가이드: 사주·타로·띠·별자리 뜻풀이와 2027년 달력 | 운명포켓';
  const pageDescription = '사주와 타로를 처음 보는 분을 위한 뜻풀이, 2027년 삼재·손없는날·아홉수 표, 띠와 별자리 읽는 법을 모았습니다.';
  const canonicalUrl = SITE_BASE + 'guides/index.html';

  const sectionsHtml = GUIDE_CATEGORY_ORDER
    .filter(function (category) { return allGuides.some(function (g) { return g.category === category; }); })
    .map(function (category) {
      const guidesInCategory = allGuides
        .filter(function (g) { return g.category === category; })
        .sort(function (a, b) { return a.order - b.order; });
      const itemsHtml = guidesInCategory.map(function (g) {
        return '<li><a href="' + g.slug + '.html">' + escapeHtml(g.title) + '</a></li>';
      }).join('');
      return '<section class="legal-section">' +
        '<h2>' + escapeHtml(GUIDE_CATEGORY_LABELS[category]) + '</h2>' +
        '<p>' + escapeHtml(GUIDE_CATEGORY_INTROS[category]) + '</p>' +
        '<ul>' + itemsHtml + '</ul>' +
        '</section>';
    }).join('\n');

  return '<!DOCTYPE html>\n' +
    '<!-- 이 파일은 scripts/generate-guides-pages.js가 자동 생성합니다. 직접 수정하지 마세요 — 원고를 고친 뒤 `npm run build:guides-pages`로 재생성하세요. -->\n' +
    '<html lang="ko">\n' +
    '<head>\n' +
    ADSENSE_SCRIPT_TAG +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    '<title>' + escapeHtml(pageTitle) + '</title>\n' +
    '<meta name="theme-color" content="#020817">\n' +
    '<link rel="icon" type="image/svg+xml" href="../images/moon-mark.svg">\n' +
    '<meta name="description" content="' + escapeHtml(pageDescription) + '">\n' +
    '<link rel="canonical" href="' + canonicalUrl + '">\n' +
    '<meta property="og:type" content="website">\n' +
    '<meta property="og:title" content="' + escapeHtml(pageTitle) + '">\n' +
    '<meta property="og:description" content="' + escapeHtml(pageDescription) + '">\n' +
    '<meta property="og:url" content="' + canonicalUrl + '">\n' +
    '<meta property="og:image" content="' + OG_IMAGE_URL + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:image" content="' + OG_IMAGE_URL + '">\n' +
    '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" media="print" onload="this.media=\'all\'"><noscript><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"></noscript>\n' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;600&display=swap" media="print" onload="this.media=\'all\'"><noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;600&display=swap"></noscript>\n' +
    '<link rel="stylesheet" href="../css/style.css">\n' +
    '<link rel="stylesheet" href="../css/salon.css">\n' +
    '<link rel="stylesheet" href="../css/refresh.css">\n' +
    '<link rel="stylesheet" href="../css/pocket.css">\n' +
    '</head>\n' +
    '<body>\n' +
    '<div id="app" class="legal-page">\n' +
    renderHeader(GUIDES_DIR_LINKS) +
    '<p><a href="' + GUIDES_DIR_LINKS.homeHref + '">← 운명포켓으로 돌아가기</a></p>\n' +
    '<section class="legal-section"><h1>운세 가이드</h1><p>' + escapeHtml(pageDescription) + '</p></section>\n' +
    sectionsHtml + '\n' +
    renderFooter(GUIDES_DIR_LINKS) +
    '</div>\n' +
    '</body>\n' +
    '</html>\n';
}

module.exports = { renderGuidePage, renderGuidesIndexPage, escapeHtml, GUIDES_DIR_LINKS };
