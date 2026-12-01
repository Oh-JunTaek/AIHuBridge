export const socialRoleLabels = {
  official: '기업 공식',
  leader: '창립자·임원',
  curator: 'AI 큐레이터·실무자',
};

export const socialTopics = [
  '모델 출시',
  '산업 동향',
  '실무 활용',
  '기술 해설',
  '연구/논문',
  '오픈소스',
];

// 자동 수집이 제한되는 플랫폼(X, Threads)의 검증된 메인 소통 창구를 정적 큐레이션으로 제공한다.
// 개인 계정(창립자·임원, AI 큐레이터·실무자)은 기업의 공식 입장이 아님을 구분한다.
export const socialChannels = [
  // 기업 공식
  {
    id: 'openai-official',
    name: 'OpenAI 공식',
    handle: 'OpenAI',
    company: 'OpenAI',
    role: 'official',
    roleLabel: socialRoleLabels.official,
    isOfficialAccount: true,
    platform: 'X',
    language: 'en',
    topics: ['모델 출시', '산업 동향'],
    url: 'https://x.com/OpenAI',
    description: 'ChatGPT, GPT 시리즈 등 신규 모델 출시 및 공식 서비스 공지 채널입니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'anthropic-official',
    name: 'Anthropic 공식',
    handle: 'AnthropicAI',
    company: 'Anthropic',
    role: 'official',
    roleLabel: socialRoleLabels.official,
    isOfficialAccount: true,
    platform: 'X',
    language: 'en',
    topics: ['모델 출시', '기술 해설', '연구/논문'],
    url: 'https://x.com/AnthropicAI',
    description: 'Claude 모델 업데이트와 AI 안전성·해석 가능성 연구 소식을 발표합니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'google-deepmind-official',
    name: 'Google DeepMind',
    handle: 'GoogleDeepMind',
    company: 'Google',
    role: 'official',
    roleLabel: socialRoleLabels.official,
    isOfficialAccount: true,
    platform: 'X',
    language: 'en',
    topics: ['연구/논문', '모델 출시'],
    url: 'https://x.com/GoogleDeepMind',
    description: 'Gemini 모델과 AlphaFold 등 구글의 선행 AI 연구 성과를 공개합니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'xai-official',
    name: 'xAI 공식',
    handle: 'xai',
    company: 'xAI / Grok',
    role: 'official',
    roleLabel: socialRoleLabels.official,
    isOfficialAccount: true,
    platform: 'X',
    language: 'en',
    topics: ['모델 출시', '산업 동향'],
    url: 'https://x.com/xai',
    description: 'Grok 모델 정식 릴리즈 및 xAI 엔지니어링 공식 공지 채널입니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'nvidia-ai-official',
    name: 'NVIDIA AI',
    handle: 'NVIDIAAI',
    company: 'NVIDIA',
    role: 'official',
    roleLabel: socialRoleLabels.official,
    isOfficialAccount: true,
    platform: 'X',
    language: 'en',
    topics: ['산업 동향', '기술 해설'],
    url: 'https://x.com/NVIDIAAI',
    description: 'AI 가속 컴퓨팅, 추론 최적화 및 엔터프라이즈 AI 솔루션 소식을 전합니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'huggingface-official',
    name: 'Hugging Face',
    handle: 'huggingface',
    company: 'Hugging Face',
    role: 'official',
    roleLabel: socialRoleLabels.official,
    isOfficialAccount: true,
    platform: 'X',
    language: 'en',
    topics: ['오픈소스', '연구/논문', '모델 출시'],
    url: 'https://x.com/huggingface',
    description: '오픈소스 모델·데이터셋 허브와 커뮤니티 주요 AI 프로젝트 소식을 공유합니다.',
    verifiedAt: '2026-12-01',
  },

  // 창립자·임원 (개인 계정)
  {
    id: 'elonmusk-leader',
    name: 'Elon Musk',
    handle: 'elonmusk',
    company: 'xAI / Grok',
    role: 'leader',
    roleLabel: socialRoleLabels.leader,
    isOfficialAccount: false,
    platform: 'X',
    language: 'en',
    topics: ['모델 출시', '산업 동향'],
    url: 'https://x.com/elonmusk',
    description: 'xAI 창립자로 Grok 및 xAI 관련 주요 업데이트를 가장 빠르게 언급하는 개인 계정입니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'sama-leader',
    name: 'Sam Altman',
    handle: 'sama',
    company: 'OpenAI',
    role: 'leader',
    roleLabel: socialRoleLabels.leader,
    isOfficialAccount: false,
    platform: 'X',
    language: 'en',
    topics: ['산업 동향', '모델 출시'],
    url: 'https://x.com/sama',
    description: 'OpenAI CEO로 제품 로드맵, 산업 전망 및 주요 발표 예고를 공유하는 개인 계정입니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'demis-hassabis-leader',
    name: 'Demis Hassabis',
    handle: 'demishassabis',
    company: 'Google',
    role: 'leader',
    roleLabel: socialRoleLabels.leader,
    isOfficialAccount: false,
    platform: 'X',
    language: 'en',
    topics: ['연구/논문', '산업 동향'],
    url: 'https://x.com/demishassabis',
    description: 'Google DeepMind 공동 창립자의 AI 연구 비전과 과학 응용 견해를 공유하는 개인 계정입니다.',
    verifiedAt: '2026-12-01',
  },

  // AI 큐레이터·실무자 (개인/전문 채널)
  {
    id: 'choi-openai-curator',
    name: '최원영 · AI 트렌드 큐레이션',
    handle: 'choi.openai',
    company: '독립 큐레이터',
    role: 'curator',
    roleLabel: socialRoleLabels.curator,
    isOfficialAccount: false,
    platform: 'Threads',
    language: 'ko',
    topics: ['실무 활용', '산업 동향', '모델 출시'],
    url: 'https://www.threads.com/@choi.openai?hl=ko',
    description: '글로벌 빅테크 AI 업데이트, 프롬프트·실무 활용 팁을 한국어로 빠르게 정리하는 대표 채널입니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'karpathy-curator',
    name: 'Andrej Karpathy',
    handle: 'karpathy',
    company: 'Eureka Labs · 연구자',
    role: 'curator',
    roleLabel: socialRoleLabels.curator,
    isOfficialAccount: false,
    platform: 'X',
    language: 'en',
    topics: ['기술 해설', '연구/논문'],
    url: 'https://x.com/karpathy',
    description: 'LLM 아키텍처, 에이전트 개발 및 AI 코딩 실무에 관한 심층 기술 해설을 공유합니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'emollick-curator',
    name: 'Ethan Mollick',
    handle: 'emollick',
    company: '펜실베이니아대 와튼스쿨',
    role: 'curator',
    roleLabel: socialRoleLabels.curator,
    isOfficialAccount: false,
    platform: 'X',
    language: 'en',
    topics: ['실무 활용', '연구/논문'],
    url: 'https://x.com/emollick',
    description: '생성형 AI의 업무·교육 현장 실증 실험과 신규 모델 비교 테스트 결과를 공유합니다.',
    verifiedAt: '2026-12-01',
  },
  {
    id: 'andrew-ng-curator',
    name: 'Andrew Ng',
    handle: 'AndrewYNg',
    company: 'DeepLearning.AI',
    role: 'curator',
    roleLabel: socialRoleLabels.curator,
    isOfficialAccount: false,
    platform: 'X',
    language: 'en',
    topics: ['기술 해설', '산업 동향'],
    url: 'https://x.com/AndrewYNg',
    description: '에이전트 워크플로우, 머신러닝 교육 및 AI 산업 동향에 대한 실무적 인사이트를 제공합니다.',
    verifiedAt: '2026-12-01',
  },
];

export function filterSocialChannels(channels, filter = {}) {
  const role = filter.role || '';
  const platform = filter.platform || '';
  const language = filter.language || '';
  const topic = filter.topic || '';
  const words = String(filter.query || '').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);

  return channels.filter((item) => {
    if (role && item.role !== role) return false;
    if (platform && item.platform !== platform) return false;
    if (language && item.language !== language) return false;
    if (topic && !item.topics.includes(topic)) return false;
    if (words.length > 0) {
      const haystack = `${item.name} ${item.handle} ${item.company} ${item.roleLabel} ${item.platform} ${item.topics.join(' ')} ${item.description}`.toLocaleLowerCase();
      if (!words.every((word) => haystack.includes(word))) return false;
    }
    return true;
  });
}
