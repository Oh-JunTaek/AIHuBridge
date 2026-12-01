import test from 'node:test';
import assert from 'node:assert/strict';
import { filterSocialChannels, socialChannels, socialRoleLabels, socialTopics } from '../src/lib/social-feed.mjs';

test('SNS 채널 카탈로그는 중복 ID 없이 유효한 역할·플랫폼·주제·공식 URL을 가진다', () => {
  assert.ok(socialChannels.length >= 10);
  const ids = new Set();
  for (const ch of socialChannels) {
    assert.ok(!ids.has(ch.id), `중복 ID: ${ch.id}`);
    ids.add(ch.id);
    assert.ok(Object.hasOwn(socialRoleLabels, ch.role));
    assert.equal(ch.roleLabel, socialRoleLabels[ch.role]);
    assert.equal(ch.isOfficialAccount, ch.role === 'official');
    assert.ok(['X', 'Threads'].includes(ch.platform));
    assert.ok(['ko', 'en'].includes(ch.language));
    assert.ok(ch.topics.length > 0 && ch.topics.every((t) => socialTopics.includes(t)));
    assert.match(ch.url, /^https:\/\/(?:x\.com|www\.threads\.com)\//);
    assert.match(ch.verifiedAt, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('역할·플랫폼·언어·주제·검색어 조합으로 SNS 채널을 필터링한다', () => {
  const officials = filterSocialChannels(socialChannels, { role: 'official' });
  assert.ok(officials.length > 0 && officials.every((c) => c.isOfficialAccount));

  const curators = filterSocialChannels(socialChannels, { role: 'curator' });
  assert.ok(curators.length > 0 && curators.every((c) => !c.isOfficialAccount));

  const threadsKo = filterSocialChannels(socialChannels, { platform: 'Threads', language: 'ko' });
  assert.ok(threadsKo.some((c) => c.handle === 'choi.openai'));

  const openSource = filterSocialChannels(socialChannels, { topic: '오픈소스' });
  assert.ok(openSource.some((c) => c.company === 'Hugging Face'));

  const searched = filterSocialChannels(socialChannels, { query: 'karpathy' });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].handle, 'karpathy');
});
