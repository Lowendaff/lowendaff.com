/** Shared by the content schema, authoring commands and CI. */
export function normalizeReviewTitle(title: string): string {
  return title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[#*0-9]\uFE0F?\u20E3/gu, '-')
    .replace(/[^a-z0-9\p{Script=Han}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeEnglishReviewTitle(title: string): string {
  return title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[#*0-9]\uFE0F?\u20E3/gu, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function validDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000'))
    return false;
  const value = new Date(`${date}T00:00:00Z`);
  return (
    !Number.isNaN(value.valueOf()) && value.toISOString().slice(0, 10) === date
  );
}

export function reviewTestDate(testedAt: unknown): string {
  const date =
    typeof testedAt === 'string'
      ? testedAt.match(/^(\d{4}-\d{2}-\d{2})(?:$|[ T])/)?.[1]
      : undefined;
  if (!date || !validDate(date))
    throw new Error(
      'testedAt must start with a valid YYYY-MM-DD test date; publication/build dates are not substitutes',
    );
  return date;
}

export function generateReviewPermalink(
  title: unknown,
  testedAt: unknown,
): string {
  if (typeof title !== 'string')
    throw new Error('A title is required to generate the URL');
  const name = normalizeReviewTitle(title);
  if (!name)
    throw new Error(
      'The title must contain Chinese characters, Latin letters or digits',
    );
  return `/reviews/${name}-${reviewTestDate(testedAt).replaceAll('-', '')}/`;
}

export function generateEnglishReviewPermalink(
  title: unknown,
  testedAt: unknown,
): string {
  if (typeof title !== 'string')
    throw new Error('An English title is required to generate the English URL');
  if (/[\p{Script=Han}]/u.test(title))
    throw new Error('English review title must not contain Chinese characters');
  const name = normalizeEnglishReviewTitle(title);
  if (!name)
    throw new Error(
      'The English title must contain ASCII Latin letters or digits',
    );
  return `/en/reviews/${name}-${reviewTestDate(testedAt).replaceAll('-', '')}/`;
}

export function isReviewPermalink(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = value.match(
    /^\/reviews\/([a-z0-9\p{Script=Han}]+(?:-[a-z0-9\p{Script=Han}]+)*)-(\d{4})(\d{2})(\d{2})\/$/u,
  );
  return Boolean(
    match &&
    normalizeReviewTitle(match[1]) === match[1] &&
    validDate(`${match[2]}-${match[3]}-${match[4]}`),
  );
}

export function isEnglishReviewPermalink(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = value.match(
    /^\/en\/reviews\/([a-z0-9]+(?:-[a-z0-9]+)*)-(\d{4})(\d{2})(\d{2})\/$/,
  );
  return Boolean(
    match &&
    normalizeEnglishReviewTitle(match[1]) === match[1] &&
    validDate(`${match[2]}-${match[3]}-${match[4]}`),
  );
}

export type ReviewAddress = {
  kind?: string;
  permalink?: string;
  en?: {
    permalink?: string;
  };
};

export function assertUniqueReviewUrls(
  entries: { id: string; data: ReviewAddress }[],
): void {
  const owners = new Map<string, string>();
  const enOwners = new Map<string, string>();
  for (const { id, data } of entries) {
    if (
      Object.hasOwn(data, 'redirectFrom') ||
      Object.hasOwn(data, 'originalUrl')
    )
      throw new Error(`${id}: legacy URL fields are not supported`);
    if (data.kind === 'archive-reference') continue;
    if (!isReviewPermalink(data.permalink))
      throw new Error(
        `${id}: missing or invalid permalink; run npm run urls:fill`,
      );
    const previous = owners.get(data.permalink);
    if (previous)
      throw new Error(
        `Duplicate review URL ${data.permalink}: ${previous} and ${id}`,
      );
    owners.set(data.permalink, id);

    if (data.en !== undefined) {
      if (!isEnglishReviewPermalink(data.en.permalink))
        throw new Error(
          `${id}: missing or invalid en.permalink; run npm run urls:fill`,
        );
      const prevEn = enOwners.get(data.en.permalink);
      if (prevEn)
        throw new Error(
          `Duplicate English review URL ${data.en.permalink}: ${prevEn} and ${id}`,
        );
      enOwners.set(data.en.permalink, id);
    }
  }
}
