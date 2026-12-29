// 한 결과 안에서 '~하는 시기입니다' 꼴이 거듭되면 단조로워서, 첫 번째만 두고 나머지는 풀어 쓴다.
// 예: '웃음이 커지는 시기입니다' → '웃음이 커집니다', '마음을 정리하는 시기입니다' → '마음을 정리하게 됩니다'
const TextEnding = (function () {
  // 'ㄹ'이 빠진 꼴이라 '~게'를 붙이면 틀리는 끝 글자(여는→열게). 이때는 다른 낱말로만 바꾼다.
  const DROPPED_L = '드여무사아푸파미도거부느노조떠터나머';
  const PLAIN = /(^|\s)(있|없|되|지|커지|아지|어지)$/;
  const OTHER = ['때입니다', '흐름입니다'];

  function jong(ch) { return (ch.charCodeAt(0) - 0xac00) % 28; }
  function polite(stem) {
    const last = stem.slice(-1);
    return jong(last) ? stem + '습니다' : stem.slice(0, -1) + String.fromCharCode(last.charCodeAt(0) + 17) + '니다';
  }

  // 앞 구절(before)과 바로 앞 낱말로 새 말끝을 만든다. 자연스럽게 못 바꾸면 null.
  function rewrite(before, word) {
    if (/기$/.test(before.trim()) && word === '좋은') return '좋습니다';
    if (/기$/.test(before.trim()) && word === '쉬운') return '쉽습니다';
    if (word === '필요한') return '필요합니다';
    if (!/[가-힣]는$/.test(word)) return null;
    const stem = word.slice(0, -1);
    if (/(않|려|말)$/.test(stem)) return null;
    // 결과를 장담하는 말로 들릴 수 있는 주제는 단정하는 꼴로 바꾸지 않는다
    if (/합격|당첨|수익|투자|임신|출산|완치|회복|승진|매출/.test(before + word)) return null;
    if (PLAIN.test(stem) || /지$|되$/.test(stem)) return polite(stem);
    // 앞말이 이미 '~해야·~하게·~도록·~지 못·~려'로 끝나면 '~게 됩니다'를 덧붙이지 않는다('기다려야 하게 됩니다' 방지)
    const prev = before.trim().split(/\s+/).pop() || '';
    if (/^(하|해주|못하)$/.test(stem) && /(야|게|도록|지|려|려고|고자)$/.test(prev)) return polite(stem);
    if (/시작하$/.test(stem) && /기$/.test(prev)) return polite(stem);
    const object = before.split(/[을를]\s/).slice(-1)[0];
    const hasObject = /[을를](\s|$)/.test(before) && !/[이가]\s/.test(object + ' ');
    if (hasObject || /하$/.test(stem)) return DROPPED_L.indexOf(stem.slice(-1)) === -1 ? stem + '게 됩니다' : null;
    return polite(stem);
  }

  function vary(text) {
    let seen = 0;
    return String(text).replace(/([^.!?<>]*?)([가-힣]+) (시기|때|흐름)입니다(?=[.!?])/g, function (all, before, word, noun) {
      seen += 1;
      if (seen === 1) return all;
      const next = rewrite(before, word);
      return before + (next || word + ' ' + (noun === '시기' ? OTHER[seen % 2] : noun + '입니다'));
    });
  }

  return { vary: vary };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = TextEnding;
