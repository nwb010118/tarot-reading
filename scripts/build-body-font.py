"""본문 글꼴(Pocket Sans)을 만든다: Pretendard에서 사이트에 쓰인 글자만 골라 한 파일로 줄인다.

새 글자가 생겨도 다시 만들 필요는 없다. 빠진 글자는 css/body-font.css의 조각(jsDelivr)이 채운다.
글을 많이 늘려 조각을 자주 받게 되면 다시 만든다.
준비: pip install fonttools brotli
      https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/ 아래의
      packages/pretendard/dist/web/variable/woff2/PretendardVariable.woff2,
      dist/web/variable/pretendardvariable-dynamic-subset.min.css
실행: python scripts/build-body-font.py <PretendardVariable.woff2> <dynamic-subset.min.css>
      그다음 npm run build:cache-version
"""
import glob
import hashlib
import os
import re
import sys
from urllib.parse import urljoin

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CDN = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/'
# 굵기 범위는 모든 조각이 같아야 한다. 다르면 브라우저가 따로 취급해 빠진 글자를 채우지 않는다.
FAMILY = 'Pocket Sans'  # 사용 허락(OFL) 때문에 고친 글꼴에는 원래 이름을 쓰지 않는다


def site_chars():
    chars = {chr(i) for i in range(0x20, 0x7F)}
    for pattern in ('*.html', 'guides/*.html', 'tarot/*.html', 'js/**/*.js', 'data/**/*.js'):
        for name in glob.glob(os.path.join(ROOT, pattern), recursive=True):
            with open(name, encoding='utf-8') as f:
                chars.update(f.read())
    return {ord(c) for c in chars if c >= ' '}


def build_font(source, chars):
    font = TTFont(source)
    known = set(font.getBestCmap())
    font = instancer.instantiateVariableFont(font, {'wght': (400, 700)})
    options = subset.Options()
    options.layout_features = ['kern', 'calt', 'ccmp', 'clig', 'liga', 'locl', 'rlig', 'mark', 'mkmk']
    options.name_IDs = [0, 1, 2, 4, 6, 13, 14, 16]
    options.hinting = False
    s = subset.Subsetter(options)
    s.populate(unicodes=chars)
    s.subset(font)
    for record in font['name'].names:
        if record.nameID in (1, 4, 16):
            record.string = FAMILY
        elif record.nameID == 6:
            record.string = FAMILY.replace(' ', '')
    font.flavor = 'woff2'
    out = os.path.join(ROOT, 'fonts', 'pocket-sans.woff2')
    font.save(out)
    with open(out, 'rb') as f:
        version = hashlib.sha1(f.read()).hexdigest()[:8]
    return known, set(font.getBestCmap()), version


def ranges(codes):
    out = []
    for c in sorted(codes):
        if out and out[-1][1] == c - 1:
            out[-1][1] = c
        else:
            out.append([c, c])
    return ','.join('U+%X' % a if a == b else 'U+%X-%X' % (a, b) for a, b in out)


def build_css(slices_css, known, have, version):
    face = '@font-face{font-family:"%s";font-style:normal;font-display:swap;font-weight:400 700;src:url(%s) format("woff2")%s}'
    lines = [
        '/* scripts/build-body-font.py가 만든다. 직접 고치지 말 것.',
        '   첫 줄: 사이트에 쓰인 글자만 담은 본문 글꼴. 나머지: 거기 없는 글자가 나올 때만 받는 조각(겹치는 글자 없음). */',
        face % (FAMILY, '../fonts/pocket-sans.woff2?v=' + version, ''),
    ]
    for body in re.findall(r'@font-face\{([^}]*)\}', slices_css):
        url = re.search(r'url\(([^)]+)\)', body).group(1)
        codes = set()
        for part in re.search(r'unicode-range:([^;]+)', body).group(1).split(','):
            a, _, b = part.strip()[2:].partition('-')
            codes.update(range(int(a, 16), int(b or a, 16) + 1))
        # 조각 목록에는 원본에 없는 글자(한자 등)도 적혀 있다. 받아도 소용없으니 뺀다.
        codes = (codes & known) - have
        if codes:
            full = urljoin(CDN, url.strip('\'"'))
            lines.append(face % (FAMILY, full, ';unicode-range:' + ranges(codes)))
    with open(os.path.join(ROOT, 'css', 'body-font.css'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    known, have, version = build_font(sys.argv[1], site_chars())
    with open(sys.argv[2], encoding='utf-8') as f:
        build_css(f.read(), known, have, version)
    print('글자 %d개' % len(have))
