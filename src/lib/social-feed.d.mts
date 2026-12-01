export type SocialRole = 'official' | 'leader' | 'curator';
export type SocialPlatform = 'X' | 'Threads';
export type SocialLanguage = 'ko' | 'en';

export type SocialChannel = {
  id: string;
  name: string;
  handle: string;
  company: string;
  role: SocialRole;
  roleLabel: string;
  isOfficialAccount: boolean;
  platform: SocialPlatform;
  language: SocialLanguage;
  topics: string[];
  url: string;
  description: string;
  verifiedAt: string;
};

export type SocialChannelFilter = {
  role?: string;
  platform?: string;
  language?: string;
  topic?: string;
  query?: string;
};

export const socialRoleLabels: Record<SocialRole, string>;
export const socialTopics: string[];
export const socialChannels: SocialChannel[];
export function filterSocialChannels(channels: SocialChannel[], filter: SocialChannelFilter): SocialChannel[];
