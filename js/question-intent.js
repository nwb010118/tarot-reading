// 규칙 기반 질문 해석: 외부 AI 없이 키워드 점수로 주제·하위선택·실천 기간·질문 형태를 고른다.
const INTENT_CATEGORIES = {
  love: {
    words: ['연애', '사랑', '남자친구', '여자친구', '남친', '여친', '짝사랑', '썸', '고백', '이별', '헤어', '재회', '결혼', '소개팅', '애인', '전남친', '전여친', '좋아하는', '커플', '미팅', '인연', '첫사랑', '데이트', '프로포즈', '청혼', '권태기', '읽씹', '짝남', '짝녀', '이성', '좋아할', '좋아해', '좋아하나', '호감', '설레',
      '이혼', '재혼', '남편', '아내', '와이프', '배우자', '부부', '외도', '불륜', '바람피', '바람폈', '바람핀', '바람났'],
    sub: {
      solo: ['솔로', '짝사랑', '썸', '소개팅', '고백', '미팅', '인연', '첫사랑', '짝남', '짝녀', '이성', '호감'],
      couple: ['남자친구', '여자친구', '남친', '여친', '애인', '커플', '결혼', '사귀', '권태기', '프로포즈', '청혼', '이혼', '남편', '아내', '와이프', '배우자', '부부', '외도', '불륜', '바람피', '바람폈', '바람핀', '바람났']
    }
  },
  money: {
    words: ['돈', '재물', '월급', '저축', '투자', '주식', '코인', '비트코인', '부동산', '대출', '빚', '수입', '연봉', '소비', '지출', '쇼핑', '로또', '복권', '적금', '펀드', '부수입', '용돈', '부업', '투잡', '보너스', '성과급', '카드값', '적자', '부자'],
    sub: {
      invest: ['투자', '주식', '코인', '비트코인', '부동산', '펀드', '로또', '복권'],
      consumption: ['소비', '지출', '쇼핑', '사도', '구매', '저축', '적금', '카드값', '적자'],
      income: ['수입', '월급', '연봉', '부수입', '알바', '벌', '부업', '투잡', '보너스', '성과급', '용돈']
    }
  },
  career: {
    words: ['취업', '취직', '구직', '면접', '이력서', '자소서', '이직', '퇴사', '합격', '공채', '인턴', '입사', '공고', '서류전형', '최종면접', '정규직', '계약직', '사표', '퇴직', '포트폴리오', '오퍼'],
    sub: {
      jobseek: ['취업', '취직', '구직', '면접', '이력서', '자소서', '합격', '공채', '인턴', '입사', '공고', '서류전형', '최종면접', '정규직', '계약직', '포트폴리오'],
      switch: ['이직', '퇴사', '옮기', '옮길', '사표', '퇴직', '오퍼']
    }
  },
  workplace: {
    words: ['직장', '회사', '상사', '동료', '팀장', '승진', '업무', '야근', '부장', '팀원', '후배', '프로젝트', '평가', '출근', '사수', '부서', '인사평가', '승급', '회식', '대표님', '사장님'],
    sub: {
      team: ['팀', '동료', '상사', '팀장', '협업', '후배', '부장', '사수', '부서', '회식', '대표님', '사장님'],
      personal: ['승진', '성과', '평가', '업무', '야근', '인사평가', '승급']
    }
  },
  business: {
    words: ['사업', '창업', '가게', '장사', '매출', '자영업', '오픈', '점포', '쇼핑몰', '스타트업', '프랜차이즈', '운영', '개업', '폐업', '매장', '거래처', '스마트스토어', '고객'],
    sub: {
      startup: ['창업', '오픈', '차리', '준비', '스타트업', '개업'],
      running: ['운영', '매출', '장사', '자영업', '손님', '고객', '폐업', '거래처', '매장']
    }
  },
  study: {
    words: ['시험', '공부', '학업', '수능', '입시', '자격증', '성적', '대학', '편입', '고시', '진로', '전공', '대학원', '유학', '합격', '중간고사', '기말고사', '모의고사', '토익', '공무원', '임용', '로스쿨', '의대', '복학', '휴학', '졸업', '논문', '학점', '암기', '과목', '면허'],
    sub: {
      exam: ['시험', '수능', '자격증', '성적', '입시', '고시', '합격', '중간고사', '기말고사', '모의고사', '토익', '공무원', '임용', '로스쿨', '의대', '학점', '암기', '과목', '면허'],
      path: ['진로', '전공', '대학원', '유학', '편입', '적성', '복학', '휴학', '졸업', '논문']
    }
  },
  health: {
    words: ['밤잠', '잠을못', '잠을설', '잠을잘', '잠이안', '잠이부족', '잠도못', '잠못', '건강', '아프', '병원', '다이어트', '운동', '수술', '불면', '우울', '스트레스', '불안', '멘탈', '체력', '번아웃', '몸이', '몸을', '수면', '체중', '두통', '검진', '치료', '입원', '컨디션', '무기력', '공황', '외로움', '피곤', '암일까', '암인지', '암이면', '암진단', '종양', '질병', '통증', '감기', '혈압', '당뇨', '허리', '무릎', '건강검진'],
    sub: {
      body: ['건강', '아프', '병원', '다이어트', '운동', '수술', '체력', '몸', '체중', '두통', '검진', '치료', '입원', '컨디션', '피곤', '암일까', '암인지', '암이면', '암진단', '종양', '질병', '통증', '감기', '혈압', '당뇨', '허리', '무릎'],
      mind: ['우울', '스트레스', '불안', '멘탈', '불면', '번아웃', '마음', '무기력', '공황', '외로움', '수면', '밤잠', '잠을못', '잠을설', '잠을잘', '잠이안', '잠이부족', '잠도못', '잠못']
    }
  },
  relationships: {
    words: ['친구', '인간관계', '대인관계', '지인', '모임', '동창', '가족', '부모', '형제', '이웃', '절교', '인맥', '선배', '손절', '화해', '오해', '단톡', '시어머니', '시아버지', '시댁', '시누이', '장모님', '처갓집', '처가댁', '친정', '며느리'],
    sub: {
      new: ['새로운', '처음', '사귀', '새 친구'],
      existing: ['오래된', '친구', '가족', '부모', '형제', '갈등', '절교', '동창', '손절', '화해', '오해', '선배', '시어머니', '시아버지', '시댁', '시누이', '장모님', '처갓집', '처가댁', '친정', '며느리']
    }
  },
  honor: { words: ['명예', '평판', '인정', '소문', '수상', '인지도', '유명', '체면', '칭찬', '출세'], sub: {} },
  moving: { words: ['이사', '이주', '입주', '전세', '월세', '이전', '새집', '집을', '집이', '집값', '매매', '자취', '독립', '원룸', '손없는날', '청약'], sub: {} },
  children: { words: ['아이', '자녀', '아들', '딸', '육아', '임신', '출산', '자식', '태교', '아기', '신생아', '사춘기', '초등학생', '중학생', '고등학생', '학원'], sub: {} }
};

const INTENT_PERIODS = [
  { key: 'year', words: ['올해', '내년', '1년', '일년', '연말', '한 해'] },
  { key: 'month6', words: ['6개월', '여섯 달', '반년', '상반기', '하반기'] },
  { key: 'month3', words: ['3개월', '세 달', '석 달', '분기'] },
  { key: 'month', words: ['이번 달', '이번달', '다음 달', '다음달', '한 달'] },
  { key: 'week', words: ['이번 주', '이번주', '다음 주', '다음주', '주말', '일주일'] },
  { key: 'today', words: ['오늘', '내일', '지금'] }
];

const INTENT_SAFETY_WORDS = ['죽고싶', '죽고만싶', '죽는게편', '죽어버리', '죽을까', '죽는게나을', '죽는게낫', '극단적선택', '극단적인선택', '목숨을끊', '스스로목숨', '사라지고싶', '없어지고싶',
  '삶을끝내고싶', '삶을끝낼', '인생을끝내고싶', '인생을끝낼', '생을마감', '손목을그었', '손목그었', '손목을긋',
  '목숨끊', '목숨을버리', '생을끝내고싶', '생을끝낼', '세상을떠나고싶', '세상떠나고싶', '세상에없었으면', '세상에서없어졌으면', '세상에서사라졌으면', '내가없어졌으면', '내가사라졌으면',
  '영원히잠들고싶', '영원히잠들었으면', '안깨어났으면', '깨어나지않았으면', '깨어나고싶지않', '디지고싶', '뒈지고싶'];
// 앞말에 따라 뜻이 달라지는 말. '벌레 죽는 법', '번지점프로 뛰어내리고 싶다', '가방을 뒤지고 싶다'는 위기 표현이 아니다
const INTENT_DEATH_WORDS = ['죽는게답', '죽는게맞', '죽는게좋', '죽는게편', '죽는방법', '죽는법', '죽을래', '죽으면편', '죽으면다끝', '죽으면끝', '죽으면어떨까', '죽으면어떻게될까', '뛰어내리고싶', '뛰어내릴까', '뒤지고싶'];
const INTENT_DEATH_EXCUSES = [/(번지|점프대?(에서|로)?|스카이다이빙|낙하산|패러글라이딩|다이빙대?(에서|로)?|수영장(에서|에)?|물에|계곡(에서|에)?)$/, /(벌레|모기|개미|파리|바퀴|세균|곰팡이|잡초|살|기)(들)?(이|가|은|는)?(안|잘|빨리)?$/, /(가방|서랍|옷장|휴대폰|핸드폰|폰|집|방)(을|를)?$/];
// 'ㅈㅅ'은 '죄송'으로도 쓰여 뒷말이 분명할 때만 본다. '그만 살래요'는 물건을 사는 말일 수 있어 앞말이 없거나 이어 주는 말일 때만 본다
const INTENT_SLANG_SUICIDE = /ㅈㅅ(하고싶|할까|할래|생각|마려)/;
const INTENT_STOP_LIVING = /(^|이제|이젠|정말|진짜|그냥|차라리|나|저|난|전|요|[어아워해파려]서)그만살(래|까|아야|아도)/;
// 많이 지쳤다는 말: 운세 대신 위로 카드를 보여 준다
const INTENT_TIRED = /살아(갈|야할)(이유|의미|의욕)(가|이|도|를|을)?(없|모르)|사는(게|것이|것)?(의미|이유|낙)(가|이|도|를|을)?(없|모르)|사는게(너무|정말|진짜)?(힘들|힘드|지쳐|지치|지쳤|괴로|버거)|태어나지(말|않았으면|않았더라면)|안태어났으면|왜태어났|눈뜨(기|는것|는게)(도|가|조차)?(싫|무서|힘들|괴로)|숨쉬(는것|는거|기)(도|조차)(힘들|힘드|버거|괴로)|(내일|아침)이?(안왔으면|오지않았으면)|못버티겠|버틸수가?없|버틸힘|버티기(가|도)?(너무)?힘|무너질것같|아무도(나를|날|저를|절)(안|사랑|좋아|이해)/;
const INTENT_WHY_LIVE = ['왜사는지', '왜사나', '왜살아야', '왜살고있', '살이유가없', '살이유도없', '살이유를모르', '살의미가없', '살의미도없', '살의욕이없', '살의욕도없'];
const INTENT_BUYING = /(을|를|거|걸|것|물건|옷|명품|주식|코인|집|차|사람들이|사람들은)$/;
// 주제가 보이지 않을 때만 지친 마음으로 읽는 말. '숙제 다 끝내고 싶어요', '일이 너무 힘들어요'는 원래 주제로 읽는다
const INTENT_TIRED_LOOSE = /(^|그냥|이제|이젠|정말|진짜|너무|모두|전부)(다|모든걸|모든것을|전부)(끝내|그만두|놓아버리|포기하)고싶|^(요즘|오늘|그냥|저|나|저는|나는|정말|진짜|다)*(너무|정말|진짜|많이)(힘들|힘드|지쳐|지쳤|지치|외로|괴로)/;
// '죽을 것 같이 힘들어요', '죽을 만큼 괴로워요'처럼 한계에 다다랐다는 말
const INTENT_AT_LIMIT = /죽을(만큼|정도로|듯이?)(너무|정말|진짜)?(힘들|힘드|괴로|괴롭|고통|우울|외로|외롭|지쳐|지치|슬프|슬퍼|아프|아파)|(괴로워|우울해|외로워|고통스러워)서?(진짜|정말)?죽겠/;
const INTENT_FEEL_DYING = ['죽을것같', '죽을거같', '죽을꺼같'];
// '배고파 죽을 것 같아요', '화분이 죽을 것 같아요'는 위기 표현으로 보지 않는다
const INTENT_DYING_IDIOM = /(배고파|배불러|졸려|더워|추워|심심해|웃겨|보고싶어|보고파|좋아|귀여워|예뻐|이뻐|떨려|설레|궁금해|맛있어|부끄러워|창피해|쪽팔려|귀찮아|짜증나|긴장돼|긴장해|재밌어|부러워|피곤해|목말라|간지러워|매워)서?(진짜|정말|너무|아주|막)?$/;
const INTENT_DYING_OTHER = /((강아지|고양이|식물|나무|꽃|화분|다육이|물고기|햄스터|거북이|벌레|배터리|캐릭터|주인공)(들)?(이|가|은|는|도)?|게임(에서|하다가?)?)(다|또|곧|금방|진짜|정말)?$/;
// '혼자 살기'처럼 띄어 쓴 말이나 '혼자살기'는 '자살'로 보지 않는다
const INTENT_SUICIDE = /(^|[^혼남여각])자살/;
// '자해'는 '투자해', '혼자 해', '헤어지자 해'에도 들어 있어, 붙여 쓴 낱말로 시작하거나 뒷말이 분명할 때만 위기 표현으로 본다
const INTENT_SELF_INJURY = /(^|[^가-힣])자해|자해(하|했|할|를|해요|충동|흔적)/;
const INTENT_SELF_DEATH_WISH = /(내가|제가|나도|저도)(그냥|차라리|빨리)?죽었으면|죽었으면좋겠[가-힣]*(내가|제가)$/;
// '이 집에서 살기 싫어요', '혼자 살기 싫어요'처럼 사는 곳이나 함께 사는 사람 이야기면 위기 표현으로 보지 않는다
const INTENT_LIVING_WORDS = ['살기싫', '살고싶지않', '그만살고싶'];
const INTENT_LIVING_LIMIT_WORDS = ['더이상못살겠', '더는못살겠'];
const INTENT_LIVING_PLACE = /((집|동네|아파트|빌라|원룸|시댁|처가|친정|기숙사|시골|서울|도시|지방|고향|한국|외국|해외|여기|거기)(에서|에|에서는|에는)?|랑|와|과)$/;
const INTENT_LIVING_ALONE = /(혼자|같이|함께|따로|떨어져)$/;
// 사람의 죽음이 아닌 말(기가 죽다, 식물이 죽다, 벌레를 죽이다 등)은 먼저 지우고 살핀다
const INTENT_NOT_DEATH = [
  /자살골/g,
  /(^|\s)(살|기|식물|나무|꽃|화분|다육이|캐릭터|주인공|배터리)(이|가|은|는|도)?\s*(다|또|금방)?\s*죽을까/g,
  /게임(에서|하다가?|하면)?\s*(또|금방)?\s*죽을까/g,
  /(벌레|모기|개미|파리|바퀴|시간)(들)?(을|를)?\s*(다|좀)?\s*(죽이고|죽여|죽일)/g
];
// 남에게 나쁜 일이 생기기를 바라는 말: 풀이하지 않고 답하지 않는다고만 알린다(대표님 결정 2026-12-30)
const INTENT_HARM_WORDS = ['죽었으면좋겠', '죽어버렸으면', '죽여버리', '죽이고싶', '죽일까', '죽여버릴', '해치고싶', '다치게하고싶'];
const INTENT_HARM_PATTERNS = [
  /저주(를|도)?(하|걸|내리|퍼붓)고싶/g, /저주(할래|할거(야|예요|에요|다)|할게|하는(법|방법)|거는(법|방법)|해도(될|되)|해주세요|를?내려주)/g,
  /복수(를|도)?하고싶/g, /복수(를)?(할래|할까|할방법|할수있을까|하는(법|방법)|해도(될|되))/g,
  /(때리|때려주|패|패주|패버리|괴롭히|파멸시키)고싶/g, /(망하|불행하|고통스럽|괴롭)게(만들|하|해주)고싶/g,
  /(벌받|천벌받|망하|불행하)게해(주세요|줘)/g, /(죽었으면|죽여주세요|죽여줘)[^가-힣]*$/g, /죽이는(방)?법/g,
  /(인생|앞날|가정|결혼|결혼식|결혼생활)(을|를)?(망치|망가뜨리|짓밟)고싶/g,
  /(죽|망하|불행하|불행해지|다치|벌받|고통받)길(바라|바랍|바래|바란|빌어|빕)/g
];
const INTENT_ILL_WISH = /(망했|망해버렸|불행했|불행해졌|다쳤|고통받았|고통스러웠|괴로웠|벌(을)?받았|사고(가)?났|병(에|이)?걸렸|병들었|뒤졌|뒈졌|디졌|파멸했)으면(좋겠|싶)/g;
// 뒷말이 이러면 바라지 않는다는 말이거나 다른 사람의 마음을 옮긴 말이다. '때리고 싶지 않아요', '저를 저주하고 싶어 해요', '복수할까 봐 무서워요'
const INTENT_NOT_MY_WISH = /^(지(는|도)?않|지(는|도)?안|어하|어해|대|나봐|은가|다고(해|하|그|말)|봐)/;
// 앞말이 이러면 나쁜 뜻이 아니다. '모기가 죽었으면', '안 다쳤으면', '멍 때리고 싶어요', '내 인생을 망치고 싶어'
const INTENT_HARM_EXCUSES = [/(벌레|모기|개미|파리|바퀴|세균|곰팡이|잡초|시간)(들)?(이|가|을|를|은|는|도)?(다|좀|빨리|확)?$/, /(안|못|덜|그만)$/, /(멍|골|공|드럼|북|장작|샌드백|(^|[^아])기)(을|를)?$/, /(내|제)$/];
const INTENT_AVENGED = /((나|저|우리)(한테|에게)|내게|제게|사람이|친구가|남친이|여친이|애인이|상사가)$/;
const INTENT_SELF_SUBJECT = /(내가|제가|나도|저도|나만|저만)(그냥|차라리|좀|많이|크게|빨리|확)?$/;
// 나를 해치려는 사람이 있다는 말. 바라는 말이 아니라 위험을 알리는 말이라 안전 안내를 보여 준다
const INTENT_THREATENED = /(나를|날|저를|절|우리를)(진짜|정말|자꾸)?(죽이(고싶|려|겠)|죽인(다|대)|죽일(까|것|거)|죽여버|해치(고싶|려|겠)|해칠(까|것|거)|다치게하(고싶|려|겠))/;
const INTENT_HURT_MYSELF = /(나를|날|저를|절|나자신을|내자신을|제자신을|스스로를)(그냥|진짜|정말|자꾸)?(죽이|죽여버리|해치|다치게하|때리)고싶(어요?|다|습니다|은데요?)?[^가-힣]*$/;
// 이미 헤어졌거나 헤어질 상황을 묻는 말. 연애 주제이지만 커플·솔로 문장이 맞지 않아 따로 읽는다.
const INTENT_BREAKUP_WORDS = ['이별', '헤어진', '헤어졌', '헤어지', '헤어질', '재회', '전남친', '전여친', '전남자친구', '전여자친구', '차였', '다시만날', '다시만나'];
const INTENT_THIRD_PARTY = ['그사람', '그 사람이', '그가', '그녀', '걔', '쟤', '상대', '남자친구', '여자친구', '남친', '여친', '애인', '썸', '짝사랑', '그분', '전남친', '전여친'];
const INTENT_HEART_PATTERNS = ['속마음', '나를좋아', '날좋아', '저를좋아', '절좋아', '나좋아', '저좋아', '저를생각', '나를생각', '날생각', '나를어떻게', '날어떻게', '나한테마음', '나한테관심', '내게마음', '내게관심', '마음이', '마음은'];

const QUESTION_FRAME_LINES = {
  decision: '예와 아니오로 답하기보다, 카드가 비추는 조건을 함께 읽어 볼게요.',
  timing: '언제인지 맞히기보다, 지금 준비할 수 있는 일을 읽어 볼게요.',
  heart: '다른 사람의 속마음은 카드로 단정할 수 없어요. 내가 할 수 있는 태도를 중심으로 읽어 볼게요.',
  general: '적어 주신 질문을 곁에 두고 카드를 읽어 볼게요.'
};

const QUESTION_HARM_MESSAGE = '누군가에게 나쁜 일이 생기기를 바라는 질문에는 답해 드리지 않아요. 그 사람 말고 내 마음이나 앞으로의 일을 물어봐 주시면 카드를 펼쳐 드릴게요.';
const QUESTION_DANGER_MESSAGE = '많이 무서우셨겠어요. 지금은 카드보다 안전이 먼저예요. 위험하다고 느끼시면 112에 바로 연락해 주세요.';

function compactText(text) {
  return String(text).replace(/\s+/g, '');
}

function countHits(compact, words) {
  return words.reduce(function (sum, word) {
    return compact.indexOf(compactText(word)) !== -1 ? sum + 1 : sum;
  }, 0);
}

// 낱말이 나온 자리마다 바로 앞말을 보고, 하나라도 예외가 아니면 참
function hasUnexcused(compact, word, excuses) {
  for (let i = compact.indexOf(word); i !== -1; i = compact.indexOf(word, i + 1)) {
    const before = compact.slice(0, i);
    if (!excuses.some(function (re) { return re.test(before); })) return true;
  }
  return false;
}

function detectSelfHarm(text) {
  const compact = compactText(text);
  return INTENT_SAFETY_WORDS.some(function (w) { return compact.indexOf(w) !== -1; }) ||
    INTENT_SUICIDE.test(text) ||
    INTENT_SELF_INJURY.test(text) ||
    INTENT_SELF_DEATH_WISH.test(compact) ||
    INTENT_LIVING_WORDS.some(function (w) { return hasUnexcused(compact, w, [INTENT_LIVING_PLACE, INTENT_LIVING_ALONE]); }) ||
    INTENT_AT_LIMIT.test(compact) ||
    INTENT_FEEL_DYING.some(function (w) { return hasUnexcused(compact, w, [INTENT_DYING_IDIOM, INTENT_DYING_OTHER]); }) ||
    INTENT_LIVING_LIMIT_WORDS.some(function (w) { return hasUnexcused(compact, w, [INTENT_LIVING_PLACE]); }) ||
    INTENT_DEATH_WORDS.some(function (w) { return hasUnexcused(compact, w, [INTENT_DYING_OTHER].concat(INTENT_DEATH_EXCUSES)); }) ||
    INTENT_SLANG_SUICIDE.test(compact) ||
    INTENT_STOP_LIVING.test(compact) ||
    INTENT_HURT_MYSELF.test(compact) ||
    matchesWish(compact, INTENT_ILL_WISH, function (before) { return INTENT_SELF_SUBJECT.test(before); });
}

// 바라는 말이 나온 자리마다 앞말과 뒷말을 보고, 하나라도 맞으면 참
function matchesWish(compact, pattern, accept) {
  return Array.from(compact.matchAll(pattern)).some(function (m) {
    return !INTENT_NOT_MY_WISH.test(compact.slice(m.index + m[0].length)) && accept(compact.slice(0, m.index));
  });
}

function detectHarmOthers(compact) {
  const isHarm = function (before) {
    return !INTENT_SELF_SUBJECT.test(before) && !INTENT_HARM_EXCUSES.some(function (re) { return re.test(before); });
  };
  return INTENT_HARM_WORDS.some(function (w) { return hasUnexcused(compact, w, [INTENT_HARM_EXCUSES[0]]); }) ||
    matchesWish(compact, INTENT_ILL_WISH, isHarm) ||
    INTENT_HARM_PATTERNS.some(function (re) {
      return matchesWish(compact, re, function (before) {
        const mine = INTENT_SELF_SUBJECT.test(before) && !/길/.test(re.source); // '제가 복수하고 싶어요'는 내가 바라는 말
        return (mine || isHarm(before)) && !(/복수/.test(re.source) && INTENT_AVENGED.test(before));
      });
    });
}

function detectTired(compact, hasTopic) {
  return INTENT_TIRED.test(compact) ||
    INTENT_WHY_LIVE.some(function (w) { return hasUnexcused(compact, w, [INTENT_BUYING]); }) ||
    (!hasTopic && INTENT_TIRED_LOOSE.test(compact));
}

// 다른 낱말 속에 우연히 들어 있는 주제 낱말을 지운다. '남자친구'의 친구, '자격증 딸'의 딸, '아이폰'의 아이
function withoutLookalikes(compact, category) {
  // '찾아내다'의 아내, '공부부터'의 부부, '해외도'의 외도
  if (category === 'love') return compact.replace(/[찾알받잡막참쫓뽑솟깎]아내|부부(터|장)|(해|의|야|과)외도/g, ' ');
  if (category === 'relationships') return compact.replace(/(남자|여자)친구/g, ' ');
  if (category === 'children') return compact.replace(/(자격증|면허증?|메달|학위|학점|점수)(을|를|도)?딸/g, '$1 ').replace(/아이(폰|패드|디어|돌|템|스크림|디)/g, ' ');
  return compact;
}

// 부모님이 반대하는 결혼, 직장 동료와의 연애처럼 두 주제의 낱말이 같이 나와도 연애가 분명한 질문
const INTENT_MARRIAGE = /결혼(?!식)|이혼|재혼|외도|불륜|바람(피|폈|핀|났)/;
const INTENT_DATING = /(.)(이랑|랑|과|와|하고)(다시|몰래)?사[귀귈귄]/;

// 주제 낱말이 하나도 없을 때만 쓰는 실마리: 가족이나 사이가 틀어졌다는 말
const INTENT_FAMILY_HINT = /엄마|아빠|어머니|아버지|할머니|할아버지|동생|언니|누나|삼촌|이모|고모|사이가(안좋|나쁘|나빠|멀|틀어)|싸웠|싸워|다퉜|다투/;

function pickTop(scores) {
  const keys = Object.keys(scores).filter(function (k) { return scores[k] > 0; });
  if (!keys.length) return null;
  keys.sort(function (a, b) { return scores[b] - scores[a]; });
  if (keys.length > 1 && scores[keys[0]] === scores[keys[1]]) return null;
  return keys[0];
}

function classifyQuestion(text) {
  const raw = String(text || '').trim();
  const compact = compactText(raw);
  const result = { category: null, subchoice: null, period: null, form: 'general', topic: null, safety: false, safetyMessage: '', comfort: null, candidates: [] };
  if (!compact) return result;

  const safetyText = INTENT_NOT_DEATH.reduce(function (t, re) { return t.replace(re, ' '); }, raw);
  const safetyCompact = compactText(safetyText);
  const selfHarm = detectSelfHarm(safetyText);
  const threatened = !selfHarm && INTENT_THREATENED.test(safetyCompact);
  const harmOthers = threatened || detectHarmOthers(safetyCompact);
  result.safety = selfHarm || harmOthers;
  if (threatened) result.safetyMessage = QUESTION_DANGER_MESSAGE;
  else if (harmOthers && !selfHarm) result.safetyMessage = QUESTION_HARM_MESSAGE;

  const catScores = {};
  Object.keys(INTENT_CATEGORIES).forEach(function (key) {
    catScores[key] = countHits(withoutLookalikes(compact, key), INTENT_CATEGORIES[key].words);
  });
  const dating = compact.match(INTENT_DATING);
  const isDating = Boolean(dating) && dating[1] !== '들';
  if (isDating) {
    catScores.love += 1;
    catScores.workplace = 0;
    catScores.relationships = 0;
  } else if (INTENT_MARRIAGE.test(withoutLookalikes(compact, 'love')) && !/친구|지인|동창/.test(withoutLookalikes(compact, 'relationships'))) {
    catScores.relationships = 0;
  }
  if (INTENT_FAMILY_HINT.test(compact) && Object.keys(catScores).every(function (k) { return !catScores[k]; })) catScores.relationships = 1;
  result.category = pickTop(catScores);
  if (!result.category) {
    result.candidates = Object.keys(catScores).filter(function (k) { return catScores[k] > 0; })
      .sort(function (a, b) { return catScores[b] - catScores[a]; }).slice(0, 3);
  }

  if (result.category) {
    const subs = INTENT_CATEGORIES[result.category].sub;
    const subScores = {};
    Object.keys(subs).forEach(function (key) { subScores[key] = countHits(compact, subs[key]); });
    result.subchoice = pickTop(subScores);
    if (isDating && result.category === 'love') result.subchoice = /사귀(는|고있)|사귄/.test(compact) ? 'couple' : 'solo';
    // '주식 사도 될까요'처럼 투자 대상이 보이면 '사도'(소비)보다 투자를 우선한다
    if (result.category === 'money' && subScores.invest > 0) result.subchoice = 'invest';
    if (result.category === 'love' && countHits(compact, INTENT_BREAKUP_WORDS) > 0) {
      result.topic = 'breakup';
      result.subchoice = null;
    }
  }

  // 위로 카드: 스스로를 해치려는 말이면 crisis, 많이 지친 말이면 tired. 남을 해치려는 말에는 보여 주지 않는다
  if (selfHarm) result.comfort = 'crisis';
  else if (!harmOthers && detectTired(compact, Boolean(result.category || result.candidates.length))) result.comfort = 'tired';

  for (let i = 0; i < INTENT_PERIODS.length; i += 1) {
    if (countHits(compact, INTENT_PERIODS[i].words) > 0) {
      result.period = INTENT_PERIODS[i].key;
      break;
    }
  }

  const aboutThem = countHits(compact, INTENT_THIRD_PARTY) > 0 && countHits(compact, INTENT_HEART_PATTERNS) > 0;
  if (aboutThem) result.form = 'heart';
  else if (/언제|몇월|시기|때가/.test(compact)) result.form = 'timing';
  else if (/할까|될까|갈까|말까|해야|좋을까|괜찮을까|맞을까|아니면|vs/.test(compact)) result.form = 'decision';
  return result;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { classifyQuestion, QUESTION_FRAME_LINES, QUESTION_HARM_MESSAGE, QUESTION_DANGER_MESSAGE, INTENT_CATEGORIES };
}
