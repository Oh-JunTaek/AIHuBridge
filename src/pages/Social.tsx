import { useMemo, useState } from 'react';
import { WayfindingIcon } from '../components/WayfindingIcon';
import {
  filterSocialChannels,
  socialChannels,
  socialRoleLabels,
  socialTopics,
} from '../lib/social-feed.mjs';
import type { SocialRole } from '../lib/social-feed.mjs';

const roleBadgeClass: Record<SocialRole, string> = {
  official: 'bg-blue-50 text-blue-700 border-blue-200',
  leader: 'bg-amber-50 text-amber-800 border-amber-200',
  curator: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export default function Social() {
  const [role, setRole] = useState('');
  const [platform, setPlatform] = useState('');
  const [language, setLanguage] = useState('');
  const [topic, setTopic] = useState('');
  const [query, setQuery] = useState('');

  const shown = useMemo(
    () => filterSocialChannels(socialChannels, { role, platform, language, topic, query }),
    [role, platform, language, topic, query]
  );

  const hasFilter = Boolean(role || platform || language || topic || query.trim());

  const resetFilters = () => {
    setRole('');
    setPlatform('');
    setLanguage('');
    setTopic('');
    setQuery('');
  };

  return (
    <div className="space-page space-plaza mx-auto max-w-6xl px-4 py-6">
      <header className="space-header mb-6">
        <div>
          <p className="space-label">정보관</p>
          <h1>기업 SNS</h1>
          <p className="space-caption">
            검증된 AI 선도 기업과 창립자, 전문 큐레이터의 메인 소통 채널로 바로 이동하세요.
          </p>
        </div>
      </header>

      <section className="qualification-filters" aria-label="SNS 채널 탐색 조건">
        <div className="qualification-filter-heading">
          <div>
            <span>메인 소통구 안내</span>
            <h2>역할·플랫폼·주제별 채널 찾기</h2>
          </div>
          <p>X · Threads 검증 채널 허브</p>
        </div>

        <div className="social-filter-grid">
          <label>
            역할 구분
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">전체 역할</option>
              <option value="official">{socialRoleLabels.official}</option>
              <option value="leader">{socialRoleLabels.leader}</option>
              <option value="curator">{socialRoleLabels.curator}</option>
            </select>
          </label>
          <label>
            플랫폼
            <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
              <option value="">전체 플랫폼</option>
              <option value="X">X (Twitter)</option>
              <option value="Threads">Threads</option>
            </select>
          </label>
          <label>
            언어
            <select value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="">전체 언어</option>
              <option value="ko">한국어</option>
              <option value="en">영어</option>
            </select>
          </label>
          <label>
            주제
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">전체 주제</option>
              {socialTopics.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2 lg:col-span-4">
            채널·기업·주제 검색
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="기업명·@핸들·큐레이터·키워드 검색"
            />
          </label>
        </div>

        <p className="social-note">
          X와 Threads는 플랫폼 정책상 제3자 자동 수집을 허용하지 않으므로, 검증된 메인 소통 채널의 직통 링크를 제공합니다.{' '}
          <strong>창립자·임원 및 AI 큐레이터·실무자 등 개인 계정은 기업의 공식 입장이 아닙니다.</strong>
        </p>

        <details className="social-note">
          <summary className="cursor-pointer font-semibold">출처 선정·검증 기준 및 관리 정책</summary>
          <ul className="mt-2 space-y-1 list-disc pl-5">
            <li>역할 명확화: 기업 공식·창립자/임원·AI 큐레이터/실무자를 구분해 표시합니다.</li>
            <li>신원·진위 검증: 공식 사이트·블로그·타 채널과 상호 연결되거나 실명·이력이 확인된 계정만 수록합니다.</li>
            <li>콘텐츠 품질: 공식 발표 전달, 논문·모델 리뷰, 실무 활용 팁 위주 계정을 우선하며 과장·광고성 계정은 제외합니다.</li>
            <li>주기적 점검: 수록 채널은 정기 수동 검토를 통해 활동 중단·사칭·정책 변경 여부를 반영합니다.</li>
          </ul>
        </details>

        <div className="qualification-filter-footer">
          <p role="status">{shown.length}개 채널 표시</p>
          {hasFilter && (
            <button type="button" onClick={resetFilters}>
              조건 초기화
            </button>
          )}
        </div>
      </section>

      <section className="qualification-results" aria-label="SNS 채널 목록">
        {shown.length === 0 ? (
          <p className="qualification-empty">
            선택한 조건에 맞는 SNS 채널이 없습니다. 필터를 초기화하거나 다른 검색어를 입력해 보세요.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {shown.map((channel) => (
              <article
                key={channel.id}
                className="space-card rounded-xl border border-gray-200 bg-white p-4 hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${roleBadgeClass[channel.role]}`}
                    >
                      {channel.roleLabel}
                    </span>
                    <span className="text-xs font-medium text-gray-500">
                      {channel.platform} · {channel.language === 'ko' ? '한국어' : '영어'}
                    </span>
                  </div>

                  <h3 className="font-bold text-gray-900 text-base leading-snug">
                    {channel.name}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    @{channel.handle} · {channel.company}
                  </p>

                  <p className="text-sm text-gray-700 mt-3 leading-relaxed">
                    {channel.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {channel.topics.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-[11px] font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 mt-4 border-t border-gray-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-gray-400">
                    {channel.isOfficialAccount ? `확인일 ${channel.verifiedAt}` : '개인 견해 · 공식 입장 아님'}
                  </span>
                  <a
                    href={channel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 shrink-0"
                  >
                    채널 바로가기 <WayfindingIcon direction="external" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className="social-note mt-8">
          채널 추천·신고·정정 요청은{' '}
          <a href="mailto:eunmastudio@gmail.com" className="underline">
            eunmastudio@gmail.com
          </a>
          으로 보내주세요.
        </p>
      </section>
    </div>
  );
}
