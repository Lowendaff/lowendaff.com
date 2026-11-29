import { getCollection } from 'astro:content';
import type { CollectionEntry } from 'astro:content';
import { rankPostsWithVendorPinCap } from './post-sort';
import { assertUniqueReviewUrls } from './review-url';

/** One publication filter for routes, directories and feeds. Drafts never ship. */
export async function getPublishedEntries(
  options: { honorPinned?: boolean } = {},
) {
  const entries = await getCollection('posts');
  assertUniqueReviewUrls(entries);
  const posts = entries.filter(({ data }) => !data.draft);
  for (const post of posts) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.id))
      throw new Error(`Post filenames must be flat kebab-case: ${post.id}`);
  }
  return rankPostsWithVendorPinCap(
    posts.map((post) => ({
      post,
      id: post.id,
      vendor: post.data.vendor,
      pinned: post.data.pinned,
      publishedAt: post.data.publishedAt,
      updatedAt: post.data.updatedAt,
      testedAt: post.data.testedAt,
    })),
    options,
  ).map(({ item }) => item.post);
}

export async function getPublishedPosts(
  options: { honorPinned?: boolean } = {},
) {
  return (await getPublishedEntries(options)).filter(
    ({ data }) => data.kind === 'review',
  );
}

export const postPath = ({ data }: Pick<CollectionEntry<'posts'>, 'data'>) =>
  encodeURI(data.permalink!);
