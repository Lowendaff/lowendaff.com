import type { CollectionEntry } from 'astro:content';
import { localePath, type Locale } from './i18n.ts';
import {
  postQualifiesForBgpVpsHub,
  postQualifiesForChinaRoutesHub,
  postQualifiesForLeasedLineHub,
  postQualifiesForNativeIpHub,
  postQualifiesForPort25VpsHub,
  postQualifiesForResidentialIpHub,
  postQualifiesForStorageVpsHub,
} from './feature-hubs.ts';

export interface MethodologyOverview {
  path: string;
  title: string;
  seoTitle: string;
  heading: string;
  description: string;
  lead: string;
  lastmod: string;
  latestBenchVersion: string;
  totalCount: number;
  vpsCount: number;
  dedicatedCount: number;
  providerCount: number;
  cityCount: number;
  countryCount: number;
  nativeIpCount: number;
  residentialIpCount: number;
  premiumNetworkCount: number;
  storageVpsCount: number;
  port25OpenCount: number;
  bgpVpsCount: number;
  leasedLineVpsCount: number;
}

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function buildMethodologyOverview(
  publishedPosts: CollectionEntry<'posts'>[],
  locale: Locale = 'zh',
): MethodologyOverview {
  const isEn = locale === 'en';
  const localPosts = publishedPosts.filter(
    ({ data }) => !data.draft && data.kind === 'review',
  );
  const vpsCount = localPosts.filter(
    ({ data }) => data.reviewType === 'vps',
  ).length;
  const dedicatedCount = localPosts.filter(
    ({ data }) => data.reviewType === 'dedicated',
  ).length;
  const providers = new Set(
    localPosts.map(({ data }) => data.vendor.trim()).filter(Boolean),
  );
  const cities = new Set(
    localPosts
      .map(({ data }) =>
        (isEn ? (data.en?.city ?? data.geo?.city) : data.geo?.city)?.trim(),
      )
      .filter(Boolean),
  );
  const countries = new Set(
    localPosts
      .map(({ data }) => data.country?.trim().toUpperCase())
      .filter(Boolean),
  );
  const versions = localPosts
    .map(({ data }) => data.benchVersion?.trim())
    .filter((v): v is string => Boolean(v))
    .sort(compareSemver);
  const latestBenchVersion = versions.at(-1) ? `v${versions.at(-1)}` : 'v0.1.8';
  const lastmod =
    localPosts
      .map(({ data }) => data.updatedAt ?? data.publishedAt)
      .sort()
      .at(-1) ?? '';

  const nativeIpCount = localPosts.filter(postQualifiesForNativeIpHub).length;
  const residentialIpCount = localPosts.filter(
    postQualifiesForResidentialIpHub,
  ).length;
  const premiumNetworkCount = localPosts.filter(
    postQualifiesForChinaRoutesHub,
  ).length;
  const storageVpsCount = localPosts.filter(
    postQualifiesForStorageVpsHub,
  ).length;
  const port25OpenCount = localPosts.filter(
    postQualifiesForPort25VpsHub,
  ).length;
  const bgpVpsCount = localPosts.filter(postQualifiesForBgpVpsHub).length;
  const leasedLineVpsCount = localPosts.filter(
    postQualifiesForLeasedLineHub,
  ).length;

  return {
    path: localePath('/methodology/', locale),
    title: isEn ? 'Testing Methodology' : '测评方法',
    seoTitle: isEn
      ? 'How LowEndAFF Tests VPS & Dedicated Servers (lowendaff-bench) · LowEndAFF'
      : 'LowEndAFF 服务器测评方法与测试标准（lowendaff-bench） · LowEndAFF',
    heading: isEn
      ? 'How LowEndAFF Tests VPS and Dedicated Servers'
      : 'LowEndAFF 服务器测评方法与测试标准',
    description: isEn
      ? `How LowEndAFF tests VPS & dedicated servers with lowendaff-bench (${latestBenchVersion}): sysbench CPU, %st steal, fio 4K IOPS, RIR IP & China routes.`
      : `详解 LowEndAFF 基于开源 lowendaff-bench（${latestBenchVersion}）的测试规范：sysbench 算力、%st 抢占、fio 4K IOPS、裸机 SMART 验机、RIR 原生 IP 与三网回程判定。`,
    lead: isEn
      ? `Every review on LowEndAFF is generated from a real delivered server using lowendaff-bench (${latestBenchVersion}), our open-source static Rust test suite—keeping measured hardware, RIR IP provenance, and return routes strictly separate from affiliate links.`
      : `LowEndAFF 的每篇测评均在真实交付机器上运行开源静态 Rust 测试套件 lowendaff-bench（${latestBenchVersion}）采样生成，将硬件算力、RIR 顶层 IP 归属核验及全国三网回程数据与商业推广链接严格分离。`,
    lastmod,
    latestBenchVersion,
    totalCount: localPosts.length,
    vpsCount,
    dedicatedCount,
    providerCount: providers.size,
    cityCount: cities.size,
    countryCount: countries.size,
    nativeIpCount,
    residentialIpCount,
    premiumNetworkCount,
    storageVpsCount,
    port25OpenCount,
    bgpVpsCount,
    leasedLineVpsCount,
  };
}
