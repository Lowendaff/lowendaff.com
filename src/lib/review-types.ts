import type { Locale } from './i18n.ts';

export const reviewTypes = ['vps', 'dedicated'] as const;
export type ReviewType = (typeof reviewTypes)[number];

export const reviewTypeLabels: Record<ReviewType, string> = {
  vps: 'VPS',
  dedicated: '独立服务器',
};

export const reviewTypeLabelsEn: Record<ReviewType, string> = {
  vps: 'VPS',
  dedicated: 'Dedicated Server',
};

export function getReviewTypeLabel(
  type: ReviewType,
  locale: Locale = 'zh',
): string {
  return locale === 'en' ? reviewTypeLabelsEn[type] : reviewTypeLabels[type];
}

export function isReviewType(value: string | null): value is ReviewType {
  return value === 'vps' || value === 'dedicated';
}
