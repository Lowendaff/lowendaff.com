import type { APIRoute } from 'astro';
import { renderPostAiMarkdown } from '../../lib/ai-markdown';
import { getPublishedPosts } from '../../lib/posts';
import { siteIdentity } from '../../lib/seo';
import { siteIndexable } from '../../lib/site';

export const GET: APIRoute = async ({ site }) => {
  if (!siteIndexable) {
    return new Response(
      `# ${siteIdentity.name} (English)\n\nIndexing is disabled for this build.\n`,
      {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      },
    );
  }
  const posts = await getPublishedPosts();
  const sections = posts.map((post) => renderPostAiMarkdown(post, site!, 'en'));
  const header = [
    `# ${siteIdentity.name} — Full English Server Benchmark Corpus`,
    '',
    `> ${siteIdentity.descriptionEn}`,
    '> License: Except for third-party trademarks and raw benchmark outputs, original content is licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Please retain canonical URLs and test dates when citing.',
    '',
  ].join('\n');

  const content = posts.length
    ? `${header}\n${sections.join('\n\n---\n\n')}`
    : `${header}\nNo published benchmark records yet.\n`;

  return new Response(content, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
