import { test, expect } from '@playwright/test';
import { careers } from '../src/data/careers.ts';
import { qualifications } from '../src/data/qualifications.ts';
import { learningResources } from '../src/data/learning-resources.ts';
import { certifications } from '../src/data/certifications.ts';
import { selectCertifications } from '../src/lib/cert-rules.mjs';
import { journeys } from '../src/data/journeys.ts';
import { selectJourneyResources } from '../src/lib/journey-rules.mjs';
import { curatedCalendarEvents } from '../src/data/curated-calendar.mjs';

test('학습 여정의 자료와 자격증은 실제 원본을 참조한다', () => {
  expect(new Set(journeys.map((journey) => journey.id)).size).toBe(journeys.length);
  for (const journey of journeys) {
    if (journey.careerId) expect(careers.some((career) => career.id === journey.careerId)).toBe(true);
    for (const id of journey.qualificationIds) expect(qualifications.some((exam) => exam.id === id)).toBe(true);
    for (const step of journey.steps) for (const reference of step.resources) {
      expect(reference.reason).toBeTruthy();
      expect(learningResources.some((resource) => resource.id === reference.id)).toBe(true);
    }
  }
});

test('실제 여정의 대체 자료는 기본 자료가 없을 때만 같은 단계에 표시된다', () => {
  const alternatives = journeys.flatMap((journey) => journey.steps)
    .filter((step) => step.resources.some((ref, index, all) => ref.slot && all.findIndex((item) => item.slot === ref.slot) < index));
  expect(alternatives.length).toBeGreaterThanOrEqual(8);
  for (const step of alternatives) {
    const slot = step.resources.find((ref, index, all) => ref.slot && all.findIndex((item) => item.slot === ref.slot) < index).slot;
    const candidates = step.resources.filter((ref) => ref.slot === slot);
    const find = (id) => learningResources.find((resource) => resource.id === id);
    const normal = selectJourneyResources(step.resources, find, () => true);
    const fallback = selectJourneyResources(step.resources, find, (item) => item.id !== candidates[0].id);
    expect(normal.find(({ ref }) => ref.slot === slot)?.item.id).toBe(candidates[0].id);
    expect(fallback.find(({ ref }) => ref.slot === slot)?.item.id).toBe(candidates[1].id);
  }
});

test('직무 연결은 실제 자격과 검색 결과를 가리킨다', () => {
  for (const career of careers) {
    for (const item of career.qualifications) expect(qualifications.some((exam) => exam.id === item.id)).toBe(true);
    for (const item of career.resources) {
      const url = new URL(item.url, 'https://example.test');
      const query = url.searchParams.get('query') ?? '';
      const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
      if (url.pathname === '/resources') expect(learningResources.some((resource) => words.every((word) => `${resource.name} ${resource.provider} ${resource.description}`.toLocaleLowerCase().includes(word)))).toBe(true);
      else if (url.pathname === '/certs') expect(selectCertifications(certifications.filter((course) => course.completionCertificateVerified), { type: 'course', query }).length).toBeGreaterThan(0);
      else throw new Error(`지원하지 않는 자료 경로: ${url.pathname}`);
    }
  }
});

test('기업 SNS는 최근 7일의 Bluesky와 Mastodon 게시물만 표시한다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-01T12:00:00Z'));
  await page.route('**/data/social.json', (route) => route.fulfill({ json: [] }));
  await page.route('https://public.api.bsky.app/**', (route) => route.fulfill({ json:{ feed:[] }, headers:{ 'access-control-allow-origin':'*' } }));
  await page.route('https://mastodon.social/api/v1/accounts/**', (route) => route.fulfill({ json:[
    { url:'https://mastodon.social/@MozillaAI/12345', visibility:'public', sensitive:false, created_at:'2026-10-31T12:00:00Z', content:'<p>최근 공식 소식</p>', account:{ id:'111910184138509793', display_name:'Mozilla.ai' } },
    { url:'https://mastodon.social/@MozillaAI/12344', visibility:'public', sensitive:false, created_at:'2026-10-20T12:00:00Z', content:'<p>오래된 소식</p>', account:{ id:'111910184138509793', display_name:'Mozilla.ai' } },
  ], headers:{ 'access-control-allow-origin':'*' } }));
  await page.goto('social');
  await expect(page.getByText('최근 공식 소식')).toBeVisible();
  await expect(page.getByText('오래된 소식')).toHaveCount(0);
  await expect(page.getByLabel('게시 기간')).toHaveValue('7');
  await expect(page.getByLabel('게시 기간').locator('option')).toHaveCount(3);
  await expect(page.getByText(/Mozilla.ai · 기업 공식 · Mastodon/)).toBeVisible();
});

test('기업 SNS는 빈 계정과 조회 실패를 구분해 보여준다', async ({ page }) => {
  await page.route('**/data/social.json', (route) => route.fulfill({ json: [] }));
  await page.route('https://public.api.bsky.app/**', (route) => route.request().url().includes('7xblllgnpqtiotu62pic747n') ? route.fulfill({ status: 503 }) : route.fulfill({ json: { feed: [] }, headers: { 'access-control-allow-origin': '*' } }));
  await page.route('https://mastodon.social/api/v1/accounts/**', (route) => route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('social');
  await expect(page.getByRole('alert')).toContainText('@anthropic.com');
  await expect(page.getByRole('alert')).toContainText('일부 채널');
  await page.getByText(/채널별 연동 상태/).click();
  await expect(page.getByText('@anthropic.com (Bluesky) · 조회 실패')).toBeVisible();
  await expect(page.getByText('@hf.co (Bluesky) · 최근 7일 표시 가능 0건')).toBeVisible();
  await expect(page.getByText('AI 선도 대기업 메인 소통구 (X · Twitter)')).toBeVisible();
});

test('기업 SNS는 일부 실패 시 정상 게시물을 유지하고 전체 실패·빈 결과와 구분한다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-01T12:00:00Z'));
  await page.route('**/data/social.json', (route) => route.fulfill({ json: [] }));
  await page.route('https://public.api.bsky.app/**', (route) => route.request().url().includes('7xblllgnpqtiotu62pic747n') ? route.fulfill({ status: 503 }) : route.fulfill({ json: { feed: [] }, headers: { 'access-control-allow-origin': '*' } }));
  await page.route('https://mastodon.social/api/v1/accounts/**', (route) => route.fulfill({ json: [
    { url: 'https://mastodon.social/@MozillaAI/99999', visibility: 'public', sensitive: false, created_at: '2026-10-31T12:00:00Z', content: '<p>정상 채널 소식</p>', account: { id: '111910184138509793', display_name: 'Mozilla.ai' } },
  ], headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('social');
  await expect(page.getByRole('alert')).toContainText('일부 채널');
  await expect(page.getByRole('alert')).toContainText('@anthropic.com');
  await expect(page.getByText('정상 채널 소식')).toBeVisible();

  // 전체 실패 상태
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.route('**/data/social.json', (route) => route.fulfill({ status: 503 }));
  await page.route('https://public.api.bsky.app/**', (route) => route.fulfill({ status: 503 }));
  await page.route('https://mastodon.social/api/v1/accounts/**', (route) => route.fulfill({ status: 503 }));
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('모든 소셜 및 미디어 채널을 불러오지 못했습니다');

  // 빈 결과 상태
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.route('**/data/social.json', (route) => route.fulfill({ json: [] }));
  await page.route('https://public.api.bsky.app/**', (route) => route.fulfill({ json: { feed: [] }, headers: { 'access-control-allow-origin': '*' } }));
  await page.route('https://mastodon.social/api/v1/accounts/**', (route) => route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*' } }));
  await page.reload();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText(/해당하는 공식 발표가 없습니다/)).toBeVisible();
});

test('홈과 주요 공간을 직접 열 수 있다', async ({ page }) => {
  const routes = [
    ['', 'AI의 세계로'], ['dashboard', 'AI 소식 한눈에'], ['updates', 'AI 소식'],
    ['calendar', 'AI 캘린더'], ['social', '기업 SNS'], ['path', '추천 커리큘럼'],
    ['resources', '학습 자료실'], ['certs', '수료증 취득 강의'], ['qualifications', '자격증 도전'],
    ['learning', '학습관'], ['information', '정보관'], ['careers', '채용관'],
  ];
  for (const [route, heading] of routes) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1, name: new RegExp(heading) })).toBeVisible();
  }
});

test('맨 위로 이동 버튼은 스크롤 후 나타나고 본문 시작으로 이동한다', async ({ page }) => {
  await page.goto('learning');
  const top = page.getByRole('button', { name: '페이지 맨 위로 이동' });
  await expect(top).toBeHidden();
  await page.getByRole('link', { name: '개인정보 처리방침' }).scrollIntoViewIfNeeded();
  await expect(top).toBeVisible();
  await top.click();
  await expect(page.locator('#main-content')).toBeFocused();
  await expect(top).toBeHidden();
});

test('캘린더 유형과 지역 선택 및 행사 상세가 함께 동작한다', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-11-09T11:30:00Z'));
  await page.route('**/data/calendar.json', (route) => route.fulfill({ json: [] }));
  await page.route('**/data/calendar-meta.json', (route) => route.fulfill({ json: { fetchedAt: '2026-11-09T11:00:00Z', status: 'success' } }));
  await page.goto('calendar');
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: /탐색 조건/ }).click();
  await page.getByLabel('지역', { exact: true }).selectOption('seoul');
  const intel = page.getByRole('button', { name: /Intel AI Summit Seoul 2026/ });
  await expect(intel).toBeVisible();
  await expect(page.getByRole('button', { name: /NVIDIA AI Day Seoul 2026/ })).toBeVisible();
  await intel.click();
  const dialog = page.getByRole('dialog', { name: '행사 상세 정보' });
  await expect(dialog.getByText('항목 수동 확인', { exact: false })).toBeVisible();
  await expect(dialog.getByText('참가 비용:', { exact: false })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(intel).toBeFocused();
  await page.getByRole('button', { name: '해커톤', exact: true }).click();
  await expect(page.getByRole('button', { name: '해커톤', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(intel).toHaveCount(0);
  await page.getByRole('button', { name: '목록 보기' }).click();
  await expect(page.getByRole('button', { name: '해커톤', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('달력 날짜를 누르면 조건에 맞는 일정과 빈 결과를 즉시 보여준다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-09T11:30:00Z'));
  await page.route('**/data/calendar.json', (route) => route.fulfill({ json: [] }));
  await page.route('**/data/calendar-meta.json', (route) => route.fulfill({ json: { fetchedAt: '2026-11-09T11:00:00Z', status: 'success' } }));
  await page.goto('calendar');
  await page.getByRole('button', { name: '컨퍼런스', exact: true }).click();
  const date = page.getByRole('button', { name: /2026-11-12 목요일, 일정/ });
  await date.click();
  let dialog = page.getByRole('dialog', { name: '선택 날짜 일정' });
  await expect(dialog.getByRole('heading', { name: '2026-11-12 일정' })).toBeVisible();
  await dialog.getByRole('button', { name: /Intel AI Summit Seoul 2026/ }).click();
  await expect(page.getByRole('dialog', { name: '행사 상세 정보' }).getByRole('heading', { name: 'Intel AI Summit Seoul 2026' })).toBeVisible();
  await page.getByRole('button', { name: '날짜 일정으로 돌아가기' }).click();
  dialog = page.getByRole('dialog', { name: '선택 날짜 일정' });
  await expect(dialog.getByRole('button', { name: /Intel AI Summit Seoul 2026/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(date).toBeFocused();
  await date.click();
  await expect(dialog).toBeVisible();
  await page.getByRole('button', { name: '날짜 일정 닫기' }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole('button', { name: /2026-11-02 월요일, 일정 0건/ }).click();
  await expect(dialog.getByText('이 날짜와 조건에 맞는 일정이 없습니다.')).toBeVisible();
});

test('캘린더 전체 기간에도 국내 참여 근거가 없는 행사는 표시하지 않는다', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-11-09T11:30:00Z'));
  const base = curatedCalendarEvents[0];
  const event = (id, title, patch) => ({ ...base, id, title, url: `https://example.org/${id}`, ...patch });
  const items = [
    event('egypt', '해외 현장 행사', { location: 'Cairo', region: 'Cairo', isOnline: false }),
    event('unknown', '방식 미확인 행사', { location: null, region: null, host: 'NVIDIA Korea', isOnline: null }),
    event('community', '국내 커뮤니티 장소 미확인', { location: null, region: null, territory: 'domestic', territoryBasis: 'community-location', isOnline: false }),
    event('online', '참여 가능한 온라인 행사', { location: 'Cairo', region: 'Cairo', isOnline: true }),
    event('hybrid', '온라인 병행 행사', { location: 'Cairo', region: 'Cairo', isOnline: true, attendanceMode: 'hybrid' }),
    event('limited', '온라인 행사 US residents only', { location: null, region: null, isOnline: true }),
  ];
  await page.route('**/data/calendar.json', (route) => route.fulfill({ json: items }));
  await page.route('**/data/calendar-meta.json', (route) => route.fulfill({ json: { fetchedAt: '2026-11-09T11:00:00Z', status: 'success' } }));
  await page.goto('calendar');
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: /탐색 조건/ }).click();
  await page.getByRole('button', { name: '전체 기간', exact: true }).click();
  await expect(page.getByRole('button', { name: /참여 가능한 온라인 행사/ })).toBeVisible();
  await page.getByRole('button', { name: /온라인 병행 행사/ }).click();
  await expect(page.getByRole('dialog').getByText('진행 방식: 온라인·현장 병행', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: '행사 상세 닫기' }).click();
  await expect(page.getByRole('button', { name: /Intel AI Summit Seoul 2026/ })).toBeVisible();
  await page.getByLabel('지역', { exact: true }).selectOption('online');
  await expect(page.getByRole('button', { name: /참여 가능한 온라인 행사/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /온라인 병행 행사/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Intel AI Summit Seoul 2026/ })).toHaveCount(0);
  for (const title of ['해외 현장 행사', '방식 미확인 행사', '국내 커뮤니티 장소 미확인', '온라인 행사 US residents only']) await expect(page.getByRole('button', { name: title })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '해외', exact: true })).toHaveCount(0);
});

test('모델 소식은 신규 모델 발표만 보여준다', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-11-08T00:00:00Z'));
  const base = { source: 'AI타임스', sourceId: 'aitimes', category: '언론', lang: 'ko', publishedAt: '2026-11-07T00:00:00Z', excerpt: '', summary: null, tags: [], readMinutes: 1 };
  const items = [
    { ...base, id: 'one', url: 'https://example.org/1', title: '새로운 판단 모델 공개' },
    { ...base, id: 'two', url: 'https://example.org/2', title: 'LLM 검색 비용을 줄인 방법' },
    { ...base, id: 'three', url: 'https://example.org/3', title: 'AI 창업의 수익 모델은 숙제' },
  ];
  await page.route('**/data/news.json', (route) => route.fulfill({ json: items }));
  await page.route('**/data/meta.json', (route) => route.fulfill({ json: { total: 3, fetchedAt: '2026-11-07T23:00:00Z' } }));
  await page.goto('updates');
  await expect(page.getByText('LLM 검색 비용을 줄인 방법')).toBeVisible();
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: /탐색 조건/ }).click();
  await page.getByRole('button', { name: '모델 소식', exact: true }).click();
  await expect(page.getByRole('heading', { name: '새로 나온 AI 모델' })).toBeVisible();
  await expect(page.getByText('새로운 판단 모델 공개')).toBeVisible();
  await expect(page.getByText('LLM 검색 비용을 줄인 방법')).toHaveCount(0);
  await expect(page.getByText('AI 창업의 수익 모델은 숙제')).toHaveCount(0);
});

test('같은 모델 발표 후보를 묶되 필터에 맞는 원문은 모두 볼 수 있다', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-11-10T00:00:00Z'));
  const base = { source: 'AI타임스', sourceId: 'aitimes', category: '언론', lang: 'ko', publishedAt: '2026-11-09T00:00:00Z', excerpt: '', summary: null, tags: [], readMinutes: 1 };
  const items = [
    { ...base, id: 'a', url: 'https://example.org/a', title: 'LG K-엑사원 2.5 API 무료개방 - 연합뉴스' },
    { ...base, id: 'b', url: 'https://example.org/b', title: 'LG K-엑사원 2.5 API 무료 개방 - 서울경제TV' },
    { ...base, id: 'c', url: 'https://example.org/c', title: 'LG K-엑사원 2.6 API 무료 개방' },
  ];
  await page.route('**/data/news.json', (route) => route.fulfill({ json: items }));
  await page.route('**/data/meta.json', (route) => route.fulfill({ json: { total: 3, fetchedAt: '2026-11-09T23:00:00Z' } }));
  await page.goto('updates');
  const related = page.locator('details.news-related');
  await expect(related).toHaveCount(1);
  await related.locator('summary').click();
  await expect(related.getByRole('link', { name: /서울경제TV/ })).toHaveAttribute('href', 'https://example.org/b');
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: /탐색 조건/ }).click();
  await page.getByLabel('검색어').fill('서울경제TV');
  await expect(page.getByRole('link', { name: /서울경제TV/ })).toBeVisible();
  await expect(page.locator('details.news-related')).toHaveCount(0);
});

test('논문 카드에서 피드 머리말을 숨기고 원문 초록 발췌를 보여준다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-10T00:00:00Z'));
  const article = { id: 'paper-one', title: 'Image research', url: 'https://arxiv.org/abs/2611.12345', source: 'arXiv AI 논문', sourceId: 'arxiv', category: '연구/논문', lang: 'en', publishedAt: '2026-11-09T00:00:00Z', excerpt: 'arXiv:2611.12345v1 Announce Type: new Abstract: This paper studies image recognition.', summary: 'arXiv:2611.12345v1 Announce Type: new Abstract: This paper studies image recognition.', tags: [], readMinutes: 1 };
  await page.route('**/data/news.json', (route) => route.fulfill({ json: [article] }));
  await page.route('**/data/meta.json', (route) => route.fulfill({ json: { total: 1, fetchedAt: '2026-11-09T23:00:00Z' } }));
  await page.goto('updates');
  const card = page.locator('article').filter({ hasText: 'Image research' });
  await expect(card.getByText('This paper studies image recognition.', { exact: false })).toBeVisible();
  await expect(card.getByText(/Announce Type/)).toHaveCount(0);
  await expect(card.getByRole('link', { name: /Image research/ })).toHaveAttribute('href', article.url);
});

test('AI 관심 분야는 소식 분류와 조합되고 겹치는 분야에서 각각 표시된다', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-11-08T00:00:00Z'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const base = { source: 'AI타임스', sourceId: 'aitimes', lang: 'ko', publishedAt: '2026-11-07T00:00:00Z', excerpt: '', summary: null, tags: [], readMinutes: 1 };
  const items = [
    { ...base, id: 'paper', url: 'https://example.org/paper', category: '연구/논문', title: 'Image and video generation 연구' },
    { ...base, id: 'model', url: 'https://example.org/model', category: '언론', title: '새로운 이미지 모델 공개' },
    { ...base, id: 'other', url: 'https://example.org/other', category: '연구/논문', title: 'Audio generation 연구' },
  ];
  await page.route('**/data/news.json', (route) => route.fulfill({ json: items }));
  await page.route('**/data/meta.json', (route) => route.fulfill({ json: { total: 3, fetchedAt: '2026-11-07T23:00:00Z' } }));
  await page.goto('updates');
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: /탐색 조건/ }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const interests = page.getByRole('group', { name: 'AI 관심 분야', exact: true });
  await expect(interests.getByRole('button', { name: '전체', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '연구·논문', exact: true }).click();
  await interests.getByRole('button', { name: '이미지', exact: true }).click();
  await expect(page.getByText('Image and video generation 연구')).toBeVisible();
  await expect(page.getByText('Audio generation 연구')).toHaveCount(0);
  await expect(page.getByText('새로운 이미지 모델 공개')).toHaveCount(0);
  await expect(page.locator('.news-interest-result')).toHaveCSS('animation-name', 'news-interest-enter');
  await interests.getByRole('button', { name: '영상', exact: true }).click();
  await expect(page.getByText('Image and video generation 연구')).toBeVisible();
  await page.getByRole('button', { name: '모델 소식', exact: true }).click();
  await expect(interests.getByRole('button', { name: '영상', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Image and video generation 연구')).toHaveCount(0);
  await interests.getByRole('button', { name: '이미지', exact: true }).click();
  await expect(page.getByText('새로운 이미지 모델 공개')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.news-interest-result')).toHaveCSS('animation-name', 'none');
  await page.getByRole('button', { name: '조건 초기화', exact: true }).click();
  await expect(interests.getByRole('button', { name: '전체', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('모든 커리큘럼 상세 주소를 직접 열 수 있다', async ({ page }) => {
  for (const journey of journeys) {
    await page.goto(`path/${journey.id}`);
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: journey.title, exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: '커리큘럼 상세 닫기' })).toBeVisible();
  }
});

test('목적과 분야 선택을 유지하며 상세 창을 열고 닫는다', async ({ page }, testInfo) => {
  await page.goto('path');
  await expect(page.getByRole('region', { name: '선택한 학습 여정' })).toHaveCount(0);
  await page.getByRole('button', { name: /새로운 직무에 도전/ }).click();
  await expect(page.getByRole('button', { name: /데이터 분석 기초/ })).toBeVisible();
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  await page.getByRole('button', { name: 'QA', exact: true }).click();
  await expect(page.getByRole('button', { name: /데이터 분석 기초/ })).toHaveCount(0);
  await expect(page.locator('.journey-catalog-card')).toHaveCount(3);
  const opener = page.getByRole('button', { name: /소프트웨어 QA 기초/ });
  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '소프트웨어 QA 기초' })).toBeVisible();
  await expect(dialog.getByText(/테스트 조건, 기대 결과와 실제 결과/)).toBeVisible();
  await expect(dialog.getByRole('heading', { name: '국민내일배움카드 훈련' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
  await expect(page.getByRole('button', { name: 'QA', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '데이터', exact: true }).click();
  await expect(page.getByRole('button', { name: /데이터 분석 기초/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /소프트웨어 QA 기초/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'QA', exact: true })).toHaveAttribute('aria-pressed', 'false');
  expect(new URL(page.url()).searchParams.getAll('topic')).toEqual(['data']);
  await page.getByRole('button', { name: '데이터', exact: true }).click();
  await expect(page.getByRole('button', { name: '전체', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /소프트웨어 QA 기초/ })).toBeVisible();
  await page.getByRole('button', { name: 'QA', exact: true }).click();
  await page.getByRole('button', { name: /직접 만들고 활용/ }).click();
  await page.getByRole('button', { name: /웹 테스트 자동화 시작하기/ }).click();
  await expect(page.getByRole('heading', { name: '국민내일배움카드 훈련' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Playwright 테스트 작성/ })).toHaveAttribute('href', /resources\?query=/);
  await page.goto('path/unknown');
  await expect(page.getByRole('heading', { name: '학습 여정을 찾을 수 없습니다' })).toBeVisible();
});

test('전체 커리큘럼은 모든 여정을 표시하고 바깥을 눌러 상세 창을 닫는다', async ({ page }) => {
  await page.goto('path');
  await page.getByRole('button', { name: /전체 커리큘럼 둘러보기/ }).click();
  await expect(page.locator('.journey-catalog-card')).toHaveCount(journeys.length);
  const opener = page.getByRole('button', { name: /데이터 분석 기초/ });
  await opener.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(opener).toBeFocused();
});

test('커리큘럼 상세는 닫힘 애니메이션 후 포커스와 목록 위치를 유지한다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('path?purpose=explore');
  const opener = page.getByRole('button', { name: /AI 에이전트 살펴보기/ });
  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const before = await page.evaluate(() => window.scrollY);
  await dialog.getByRole('button', { name: '커리큘럼 상세 닫기' }).click();
  await expect(dialog).toHaveClass(/is-closing/);
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
  expect(Math.abs(await page.evaluate(() => window.scrollY) - before)).toBeLessThan(5);
});

test('목록 새로고침은 목적 선택으로 돌아가고 상세 새로고침은 유지한다', async ({ page }) => {
  await page.goto('path?purpose=career&topic=qa');
  await expect(page.getByRole('button', { name: /소프트웨어 QA 기초/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: '어떤 배움을 시작하고 싶나요?' })).toBeVisible();
  expect(new URL(page.url()).searchParams.has('purpose')).toBe(false);
  expect(new URL(page.url()).searchParams.has('topic')).toBe(false);
  await page.getByRole('button', { name: /새로운 직무에 도전/ }).click();
  await page.getByRole('button', { name: /소프트웨어 QA 기초/ }).click();
  await page.reload();
  await expect(page.getByRole('dialog').getByRole('heading', { name: '소프트웨어 QA 기초' })).toBeVisible();
});

test('분야 변경 시 결과가 부드럽게 나타나며 모션 축소 설정을 따른다', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('path?purpose=explore');
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  await page.getByRole('button', { name: 'QA', exact: true }).click();
  await expect(page.locator('.journey-catalog')).toHaveCSS('animation-name', 'journey-filter-appear');
  await expect(page.getByRole('button', { name: /소프트웨어 QA 기초/ })).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: '데이터', exact: true }).click();
  await expect(page.locator('.journey-catalog')).toHaveCSS('animation-name', 'none');
  await expect(page.getByRole('button', { name: /데이터 분석 기초/ })).toBeVisible();
});

test('이동 표식과 제목은 함께 반응하고 모션 축소 설정을 따른다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('dashboard');
  const link = page.getByRole('complementary', { name: '대시보드 빠른 이동' }).getByRole('link', { name: 'AI 소식', exact: true });
  await link.hover();
  await expect.poll(() => link.locator('span').evaluate((element) => getComputedStyle(element).transform)).toBe('matrix(1.035, 0, 0, 1.035, 0, 0)');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(link.locator('span')).toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('');
  const card = page.locator('.exhibit-card.is-centered');
  await expect(card).toHaveCount(1);
  await card.hover();
  await expect.poll(() => card.evaluate((element) => getComputedStyle(element).transform)).toBe('matrix(1.035, 0, 0, 1.035, 0, 0)');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(card).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
});

test('개인정보 문의 안내와 이미지 대체 텍스트를 제공한다', async ({ page }) => {
  await page.goto('privacy');
  await expect(page.getByText(/보낸 사람의 주소와 문의 내용/)).toBeVisible();
  await expect(page.getByText(/열람·정정·삭제 요청/)).toBeVisible();
  for (const route of ['', 'qualifications', 'resources', 'certs']) {
    await page.goto(route);
    expect(await page.locator('img:not([alt])').count()).toBe(0);
  }
  await page.goto('qualifications');
  await expect(page.locator('.qualification-field-icon').first()).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.qualification-card img')).toHaveCount(0);
});

test('자격증 카드의 상세 창과 공식 링크가 열린다', async ({ page }) => {
  await page.goto('qualifications');
  await page.getByRole('button', { name: /데이터분석 준전문가/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: /데이터분석 준전문가/ })).toBeVisible();
  await expect(dialog.getByRole('link', { name: /공식홈페이지 방문/ })).toHaveAttribute('href', /dataq\.or\.kr/);
  await dialog.getByRole('button', { name: '상세 안내 닫기' }).click();
  await expect(dialog).not.toBeVisible();
});

test('QA 자격과 학습 자료·수료 과정을 구분해 찾는다', async ({ page }, testInfo) => {
  await page.goto('qualifications');
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  await page.getByRole('button', { name: 'QA', exact: true }).click();
  await page.getByRole('button', { name: /ISTQB Certified Tester AI Testing/ }).click();
  await expect(page.getByRole('dialog').getByText(/CTFL 자격 보유 필수/)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('resources');
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  await page.getByLabel('자료·기관 검색').fill('QA');
  await expect(page.getByRole('button', { name: /Playwright 테스트 작성/ })).toBeVisible();
  await page.goto('certs');
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  await page.getByLabel('교육·기관 검색').fill('QA');
  await page.getByRole('button', { name: /Introduction to Software Testing/ }).click();
  await expect(page.getByRole('dialog').getByText(/수료증·평가 비용 · 유료/)).toBeVisible();
});

test('분야 태그 색상과 왼쪽 필터 열 너비가 일관된다', async ({ page }, testInfo) => {
  await page.goto('qualifications');
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  const tags = page.locator('.qualification-tags [data-category="QA"]');
  const colors = await tags.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor));
  expect(colors.length).toBeGreaterThan(1);
  expect(new Set(colors).size).toBe(1);
  for (const [route, selector] of [
    ['qualifications', '.qualification-category > div'],
    ['updates', 'nav[aria-label="소식 분야"]'],
    ['resources', '[aria-label="자료 유형"]'],
  ]) {
    await page.goto(route);
    if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
    const layout = await page.locator(selector).evaluate((node) => {
      const buttons = [...node.querySelectorAll('button')];
      return { grid: getComputedStyle(node).display, widths: buttons.slice(0, 2).map((button) => button.getBoundingClientRect().width), overflow: buttons.some((button) => button.scrollWidth > button.clientWidth + 1) };
    });
    expect(layout.grid).toBe('grid');
    expect(Math.abs(layout.widths[0] - layout.widths[1])).toBeLessThan(1);
    expect(layout.overflow).toBe(false);
  }
});

test('소식의 상세 필터가 열리고 조건을 적용할 수 있다', async ({ page }, testInfo) => {
  await page.goto('updates');
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  await page.getByText('상세 조건', { exact: false }).click();
  await page.getByLabel('자료 언어').selectOption('ko');
  await expect(page.getByText(/상세 조건 · 1개 적용/)).toBeVisible();
});

test('소식 출처 지역을 상세 조건을 열지 않고 선택한다', async ({ page }, testInfo) => {
  await page.goto('updates');
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  const origin = page.getByRole('group', { name: '출처 지역' });
  await expect(origin.getByRole('button', { name: '국내 출처' })).toBeVisible();
  await origin.getByRole('button', { name: '국내 출처' }).click();
  await expect(origin.getByRole('button', { name: '국내 출처' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '조건 초기화' }).click();
  await expect(origin.getByRole('button', { name: '전체 출처' })).toHaveAttribute('aria-pressed', 'true');
});

test('학습 자료 검색과 수료 강의 공식 링크를 유지한다', async ({ page }, testInfo) => {
  await page.goto('resources');
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  await page.getByLabel('자료·기관 검색').fill('Pandas');
  await page.locator('.learning-list-card').filter({ has: page.getByText('Pandas', { exact: true }) }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Pandas', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('link', { name: /Pandas 공식 페이지/ })).toHaveAttribute('href', /kaggle\.com/);
  await page.getByRole('dialog').getByRole('button', { name: '상세 안내 닫기' }).click();
  await page.goto('certs');
  await page.getByRole('button', { name: /Hugging Face Agents Course/ }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Hugging Face Agents Course' })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('link', { name: /Hugging Face Agents Course 공식 페이지/ })).toHaveAttribute('href', /huggingface\.co/);
  await expect(page.getByRole('dialog').getByText(/수료증·평가 비용/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('AI 도구함은 분야와 검색을 조합하고 활용 링크를 제공한다', async ({ page }) => {
  await page.goto('tools');
  await expect(page.getByRole('heading', { name: 'AI 도구함', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'NotebookLM', exact: true })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(11);
  await expect(page.getByRole('link', { name: 'Liner Scholar 공식 도구 열기 (새 탭)' })).toHaveAttribute('href', 'https://liner.com/scholar');
  await expect(page.getByRole('article').locator('img')).toHaveCount(0);
  await expect(page.getByText('무료 조건 확인 (새 탭)')).toHaveCount(0);
  await expect(page.getByText('자료 기반 학습', { exact: true })).toBeVisible();
  await expect(page.getByText('자료 질문', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Liner Scholar 상세 활용 안내' }).click();
  await expect(page.getByRole('dialog', { name: 'Liner Scholar' }).getByText('함께 활용해요')).toBeVisible();
  await page.getByRole('button', { name: '상세 활용 안내 닫기' }).click();
  await page.getByRole('button', { name: '논문·검색', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Consensus', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'NotebookLM', exact: true })).toHaveCount(0);
  await page.getByLabel('도구·용도 검색').fill('Consensus');
  await expect(page.getByRole('heading', { name: 'Perplexity', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Consensus 공식 도구 열기 (새 탭)' })).toHaveAttribute('href', /consensus\.app/);
  const detailButton = page.getByRole('button', { name: 'Consensus 상세 활용 안내' });
  await expect(detailButton.getByText('이렇게 활용해요')).toBeVisible();
  await expect(detailButton.getByText('자세히 보기')).toBeVisible();
  await detailButton.click();
  const dialog = page.getByRole('dialog', { name: 'Consensus' });
  await expect(dialog.getByText('함께 활용해요')).toBeVisible();
  await expect(dialog.getByRole('link', { name: /AI 소식에서 연구·논문 찾기/ })).toHaveAttribute('href', /\/updates$/);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(detailButton).toBeFocused();
  await page.getByRole('button', { name: '조건 초기화' }).click();
  await expect(page.getByRole('heading', { name: 'NotebookLM', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '음성·회의', exact: true }).click();
  await expect(page.getByRole('heading', { name: '클로바노트', exact: true })).toBeVisible();
  await page.getByLabel('도구·용도 검색').fill('한국어 요약');
  await expect(page.getByRole('article')).toHaveCount(1);
});

test('수료 과정 카드에는 학습 내용을 먼저 보여주고 비용 조건은 상세에 유지한다', async ({ page }) => {
  await page.goto('certs');
  const course = page.getByRole('button', { name: /Google AI Essentials/ });
  await expect(course).toContainText('AI 도구와 프롬프트');
  await course.click();
  const dialog = page.getByRole('dialog', { name: 'Google AI Essentials' });
  await expect(dialog.getByText(/수료증·평가 비용/)).toBeVisible();
  await expect(dialog.getByText(/유료 과정 완료 시 수료증 제공/)).toBeVisible();
});

test('부스트코스 수료 안내가 확인된 강의는 목록에 나오고 발급 비용은 미확인으로 표시한다', async ({ page }) => {
  await page.goto('certs');
  const course = page.getByRole('button', { name: /모두를 위한 인공지능 기초/ });
  await expect(course).toBeVisible();
  await course.click();
  const dialog = page.getByRole('dialog', { name: '모두를 위한 인공지능 기초' });
  await expect(dialog).toContainText('수료증·평가 비용 · 미확인');
  await expect(dialog).toContainText('별도 발급 요금·세부 수료 기준은 확인하지 못했습니다');
});

test('캐러셀은 복제 링크를 숨기고 키보드로 이동한다', async ({ page }) => {
  await page.goto('');
  const carousel = page.getByRole('region', { name: '전시 공간 목록' });
  await expect(carousel.getByRole('link')).toHaveCount(12);
  await expect(carousel.getByRole('link', { name: /AI 도구함/ })).toHaveAttribute('href', /\/tools$/);
  await carousel.focus();
  await page.keyboard.press('ArrowRight');
  await expect(carousel.locator('.is-centered h3')).toHaveText('AI 캘린더');
  await page.keyboard.press('ArrowLeft');
  await expect(carousel.locator('.is-centered h3')).toHaveText('AI 소식');
});

test('대시보드에서 AI 도구함으로 이동할 수 있다', async ({ page }) => {
  await page.goto('dashboard');
  await page.getByRole('complementary', { name: '대시보드 빠른 이동' }).getByRole('link', { name: 'AI 도구함' }).click();
  await expect(page.getByRole('heading', { name: 'AI 도구함', exact: true })).toBeVisible();
});

test('직무에서 학습 자료와 자격 상세로 연결하고 채용행사 출처를 안내한다', async ({ page }, testInfo) => {
  await page.goto('careers');
  await expect(page.getByRole('link', { name: /고용24 채용행사 찾아보기/ })).toHaveAttribute('href', /work24\.go\.kr\/wk\/a\/f\/1100\/retrieveEmpEventList/);
  await page.getByRole('link', { name: /소프트웨어 QA·테스터/ }).click();
  await expect(page.getByRole('heading', { name: '소프트웨어 QA·테스터' })).toBeVisible();
  await page.getByRole('link', { name: /소프트웨어 QA 기초/ }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: '소프트웨어 QA 기초' })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('heading', { name: '국민내일배움카드 훈련' })).toBeVisible();
  await page.getByRole('dialog').getByRole('link', { name: /관련 직무 살펴보기/ }).click();
  await expect(page.getByRole('heading', { name: '소프트웨어 QA·테스터' })).toBeVisible();
  await page.getByRole('link', { name: /QA 기초 자료 살펴보기/ }).click();
  if (testInfo.project.name === 'mobile') await page.getByText('탐색 조건', { exact: false }).first().click();
  await expect(page.getByLabel('자료·기관 검색')).toHaveValue('QA');
  await expect(page.getByRole('button', { name: /Playwright 테스트 작성/ })).toBeVisible();
  await page.goto('careers/qa');
  await page.getByRole('link', { name: /ISTQB CTFL 기초 자격/ }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: /CTFL/ })).toBeVisible();
  await page.goto('careers/없는직무');
  await expect(page.getByRole('heading', { name: '직무를 찾을 수 없습니다' })).toBeVisible();
});

test('국민내일배움카드 과정은 직무와 시작일에 맞게 안내한다', async ({ page }) => {
  // 이 검사는 수동 예시의 만료 규칙을 확인한다. 실제 수집 결과는 별도 검사에서 다룬다.
  await page.route('**/data/funded-training.json', (route) => route.fulfill({ json:{ fetchedAt:null, courses:[] } }));
  await page.clock.setFixedTime(new Date('2026-10-31T03:00:00Z'));
  await page.goto('careers/data-analyst');
  const training = page.locator('.funded-training');
  await expect(training.getByRole('link', { name: /입문자를 위한 파이썬/ })).toHaveAttribute('href', /work24\.go\.kr/);
  await expect(training.getByText(/실시간 모집 정보가 아닙니다/)).toBeVisible();
  await page.goto('careers/qa');
  await expect(training.getByText(/현재 소개할 회차는 없습니다/)).toBeVisible();
  await expect(training.getByText(/소프트웨어 테스트, QA/)).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-11-05T03:00:00Z'));
  await page.goto('careers/data-analyst');
  await expect(training.getByText(/현재 소개할 회차는 없습니다/)).toBeVisible();
  await expect(training.getByRole('link', { name: /고용24에서 훈련 찾기/ })).toHaveAttribute('href', /work24\.go\.kr/);
  await expect(training.getByRole('link', { name: /K-디지털 훈련과정 찾기/ })).toHaveAttribute('href', /trnnCrsInf2\.do/);
});

test('고용24 수집 자료는 해당 직무의 시작 전 과정만 표시한다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-01T03:00:00Z'));
  await page.route('**/data/work24-codes.json', (route) => route.fulfill({ json: { fetchedAt:'2026-11-01T00:00:00Z', data:{ ncs:[{code:'20', name:'정보통신'}] } } }));
  await page.route('**/data/funded-training.json', (route) => route.fulfill({ json: {
    fetchedAt: '2026-11-01T00:00:00Z', courses: [
      { id:'qa-1', title:'테스트 실습 과정', provider:'훈련기관', category:'국민내일배움카드 훈련', ncsCode:'20010101', start:'2026-11-10', end:'2026-12-10', checked:'2026-11-01', careers:['qa'], url:'https://www.work24.go.kr/' },
      { id:'past', title:'이미 시작한 과정', provider:'훈련기관', category:'훈련', start:'2026-10-01', end:'2026-12-10', checked:'2026-11-01', careers:['qa'], url:'https://www.work24.go.kr/' },
    ],
  } }));
  await page.goto('careers/qa');
  const training = page.locator('.funded-training');
  await expect(training.getByRole('link', { name: /테스트 실습 과정/ })).toBeVisible();
  await expect(training.getByText(/NCS 정보통신/)).toBeVisible();
  await expect(training.getByText('이미 시작한 과정')).toHaveCount(0);
  await page.goto('careers/data-analyst');
  await expect(training.getByText('테스트 실습 과정')).toHaveCount(0);
});

test('고용24 직업 검색과 채용행사는 출처를 밝히고 종료 행사를 숨긴다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-01T03:00:00Z'));
  await page.route('**/data/work24-jobs.json', (route) => route.fulfill({ json:{ fetchedAt:'2026-11-01T00:00:00Z', data:{ qa:{ query:'테스터', items:[{ name:'소프트웨어 테스터', code:'1' }] } } } }));
  await page.route('**/data/work24-duties.json', (route) => route.fulfill({ json:{ fetchedAt:'2026-11-01T00:00:00Z', data:{ qa:{ query:'테스트', items:[{ name:'소프트웨어 테스트', category:'정보기술' }] } } } }));
  await page.route('**/data/work24-events.json', (route) => route.fulfill({ json:{ fetchedAt:'2026-11-01T00:00:00Z', data:[
    { id:'1', name:'취업박람회', area:'서울', start:'2026-11-03', end:'2026-11-04' },
    { id:'2', name:'종료된 행사', area:'서울', start:'2026-10-01', end:'2026-10-02' },
  ] } }));
  await page.goto('careers/qa');
  const reference = page.getByRole('region', { name:'고용24 관련 직업 및 역량' });
  await expect(reference.getByText(/소프트웨어 테스터/)).toBeVisible();
  await expect(reference.getByText(/NCS 관련 분야/)).toBeVisible();
  await page.goto('careers');
  await expect(page.getByText('취업박람회', { exact:true })).toBeVisible();
  await expect(page.getByText('종료된 행사', { exact:true })).toHaveCount(0);
  await expect(page.getByText(/고용24 제공/)).toBeVisible();
});

test('상위 메뉴에서 각 공간 소개와 하위 페이지로 이동한다', async ({ page }) => {
  await page.goto('dashboard');
  const nav = page.getByRole('navigation', { name: '주요 메뉴' });
  await nav.getByRole('link', { name: '학습관', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: '학습관' })).toBeVisible();
  await expect(page.locator('main').getByRole('link', { name: /채용관/ })).toHaveCount(0);
  await expect(page.locator('main').getByRole('link', { name: /추천 커리큘럼/ })).toHaveAttribute('href', /\/path$/);
  await page.locator('main').getByRole('link', { name: /학습 자료실/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: '학습 자료실' })).toBeVisible();
  await nav.getByRole('link', { name: '정보관', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: '정보관' })).toBeVisible();
  await page.locator('main').getByRole('link', { name: /채용관/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: '채용관' })).toBeVisible();
  await expect(page.locator('.career-page')).toHaveClass(/space-plaza/);
  await nav.getByRole('link', { name: '정보관', exact: true }).click();
  await page.locator('main').getByRole('link', { name: /AI 캘린더/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'AI 캘린더' })).toBeVisible();
  await nav.getByRole('link', { name: '홈', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: /AI의 세계로/ })).toBeVisible();
});

test('상세 창은 닫기 효과를 마친 뒤 닫히며 포커스를 돌려준다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('qualifications');
  const card = page.getByRole('button', { name: /데이터분석 준전문가/ });
  await card.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveClass(/is-closing/);
  await expect(dialog).not.toBeVisible();
  await expect(card).toBeFocused();
});
