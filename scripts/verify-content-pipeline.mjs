import assert from 'node:assert/strict';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  cloneIsolatedWorkspace,
  createIsolatedWorkspace,
  execFileAsync,
} from './isolated-workspace.mjs';

const content = (draft) => `---
permalink: '/reviews/pipeline-verification-${draft ? 'draft' : 'published'}-20261101/'
title: 'Pipeline verification ${draft ? 'draft' : 'published'}'
description: 'Temporary build fixture, removed after verification.'
vendor: 'Fixture'
country: 'US'
location: 'Fixture'
geo: { city: Fixture, latitude: 34.05, longitude: -118.24 }
publishedAt: '2026-11-01'
updatedAt: '2026-11-09'
testedAt: '2026-11-01'
draft: ${draft}
---
import BenchmarkTerminal from '../../components/mdx/BenchmarkTerminal.astro';

## Pipeline fixture heading

This paragraph must render through the MDX collection.

<BenchmarkTerminal title="Fixture CPU" output="1 vCPU" />
`;

const tempDirs = [];
try {
  const workDir = await createIsolatedWorkspace('lowendaff-pipeline-');
  tempDirs.push(workDir);
  const buildAsync = (cwd, indexable) =>
    execFileAsync(process.execPath, ['run', 'build'], {
      cwd,
      env: {
        ...process.env,
        ASTRO_TELEMETRY_DISABLED: '1',
        PUBLIC_SITE_INDEXABLE: String(indexable),
      },
      maxBuffer: 8 * 1024 * 1024,
    });

  for (const draft of [false, true]) {
    const file = join(
      workDir,
      `src/content/posts/pipeline-verification-${draft ? 'draft' : 'published'}.mdx`,
    );
    await writeFile(file, content(draft), { flag: 'wx' });
  }
  const previewDir = await cloneIsolatedWorkspace(
    workDir,
    'lowendaff-pipeline-preview-',
  );
  tempDirs.push(previewDir);

  await Promise.all([buildAsync(workDir, true), buildAsync(previewDir, false)]);
  const article = await readFile(
    join(
      workDir,
      'dist/reviews/pipeline-verification-published-20261101/index.html',
    ),
    'utf8',
  );
  assert(
    article.includes('This paragraph must render through the MDX collection.'),
  );
  assert(article.includes('data-component="BenchmarkTerminal"'));
  assert(article.includes('href="#pipeline-fixture-heading"'));
  for (const file of [
    'index.html',
    'tags/index.html',
    'map/index.html',
    'rss.xml',
    'sitemap.xml',
    'llms.txt',
    'api/search-zh.json',
    'en/index.html',
    'en/tags/index.html',
    'en/map/index.html',
    'en/rss.xml',
    'en/llms.txt',
    'api/search-en.json',
  ]) {
    const html = await readFile(join(workDir, `dist/${file}`), 'utf8');
    assert(
      html.includes('pipeline-verification-published'),
      `${file}: new post missing`,
    );
    assert(
      !html.includes('pipeline-verification-draft'),
      `${file}: draft leaked`,
    );
  }
  const enArticle = await readFile(
    join(
      workDir,
      'dist/en/reviews/pipeline-verification-published-20261101/index.html',
    ),
    'utf8',
  );
  assert(
    enArticle.includes(
      'This paragraph must render through the MDX collection.',
    ),
  );
  assert(enArticle.includes('Updated 2026-11-09'));
  await assert.rejects(
    readFile(
      join(
        workDir,
        'dist/en/reviews/pipeline-verification-draft-20261101/index.html',
      ),
    ),
    { code: 'ENOENT' },
  );
  await assert.rejects(
    readFile(
      join(
        workDir,
        'dist/reviews/pipeline-verification-draft-20261101/index.html',
      ),
    ),
    { code: 'ENOENT' },
  );
  const [indexableRelease, previewRelease, sitemap] = await Promise.all([
    execFileAsync(
      process.execPath,
      ['scripts/verify-release.mjs', '--indexable'],
      { cwd: workDir, encoding: 'utf8' },
    ),
    execFileAsync(process.execPath, ['scripts/verify-release.mjs'], {
      cwd: previewDir,
      encoding: 'utf8',
      env: { ...process.env, PUBLIC_SITE_INDEXABLE: 'false' },
    }),
    readFile(join(workDir, 'dist/sitemap.xml'), 'utf8'),
  ]);
  console.log(indexableRelease.stdout);
  assert(sitemap.includes('<lastmod>2026-11-09</lastmod>'));
  assert(article.includes('2026-11-09 更新'));
  console.log(previewRelease.stdout);
  console.log(
    'PASS: native MDX, component rendering, TOC, directory, RSS, sitemap and draft exclusion.',
  );
} finally {
  await Promise.all(
    tempDirs.map((dir) => rm(dir, { recursive: true, force: true })),
  );
}
