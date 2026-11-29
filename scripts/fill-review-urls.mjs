import { readFile, writeFile, rename, stat, rm } from 'node:fs/promises';
import path from 'node:path';
import {
  generateReviewPermalink,
  generateEnglishReviewPermalink,
  assertUniqueReviewUrls,
} from '../src/lib/review-url.ts';
import {
  readPosts,
  insertPermalink,
  insertEnglishPermalink,
} from './review-url-files.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const selected = new Set(
  args
    .filter((arg) => arg !== '--dry-run')
    .map((arg) => path.relative(process.cwd(), path.resolve(arg))),
);
const posts = await readPosts();
for (const file of selected)
  if (!posts.some((post) => post.file === file))
    throw new Error(`Not a review source file: ${file}`);
const plans = [];
for (const post of posts) {
  if (
    post.data.kind === 'archive-reference' ||
    (selected.size && !selected.has(post.file))
  )
    continue;

  const missingZh = !Object.hasOwn(post.data, 'permalink');
  const hasEnBlock =
    post.data.en !== undefined &&
    post.data.en !== null &&
    typeof post.data.en === 'object';
  const missingEn = hasEnBlock && !Object.hasOwn(post.data.en, 'permalink');

  if (!missingZh && !missingEn) continue;

  let next = post.source;
  const filledLabels = [];

  if (missingZh) {
    try {
      post.data.permalink = generateReviewPermalink(
        post.data.title,
        post.data.testedAt,
      );
    } catch (error) {
      throw new Error(`${post.file}: ${error.message}`);
    }
    next = insertPermalink(next, post.data.permalink);
    filledLabels.push(post.data.permalink);
  }

  if (missingEn) {
    try {
      post.data.en.permalink = generateEnglishReviewPermalink(
        post.data.en.title,
        post.data.testedAt,
      );
    } catch (error) {
      throw new Error(`${post.file}: ${error.message}`);
    }
    next = insertEnglishPermalink(next, post.data.en.permalink);
    filledLabels.push(post.data.en.permalink);
  }

  plans.push({
    ...post,
    next,
    filledLabels,
  });
}
// Check all reserved addresses before writing any file, including drafts.
assertUniqueReviewUrls(
  posts.filter((post) => post.data.permalink !== undefined),
);
for (const plan of plans) {
  if ((await readFile(plan.file, 'utf8')) !== plan.source)
    throw new Error(`${plan.file}: source changed during URL generation`);
}
for (const plan of plans) {
  if (!dryRun) {
    const temp = `${plan.file}.url-${process.pid}.tmp`;
    try {
      await writeFile(temp, plan.next, {
        flag: 'wx',
        mode: (await stat(plan.file)).mode,
      });
      await rename(temp, plan.file);
    } finally {
      await rm(temp, { force: true });
    }
  }
  console.log(
    `${dryRun ? 'Would fill' : 'Filled'} ${plan.file}: ${plan.filledLabels.join(', ')}`,
  );
}
console.log(
  `${plans.length} URL(s) ${dryRun ? 'planned' : 'filled'}; existing permalinks left unchanged.`,
);
