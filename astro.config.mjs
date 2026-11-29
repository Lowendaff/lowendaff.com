import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';
import { siteFontSubsets } from './scripts/site-font-subsets.mjs';

function remarkDisableImplicitMailto() {
  return (tree, vfile) => {
    const source = String(vfile?.value ?? '');
    if (!source) return;
    const walk = (parent) => {
      if (!Array.isArray(parent?.children)) return;
      const next = [];
      for (const child of parent.children) {
        const startOffset = child?.position?.start?.offset;
        const endOffset = child?.position?.end?.offset;
        const rawSlice =
          typeof startOffset === 'number' && typeof endOffset === 'number'
            ? source.slice(startOffset, endOffset)
            : '';
        if (
          child?.type === 'link' &&
          typeof child.url === 'string' &&
          child.url.startsWith('mailto:') &&
          rawSlice &&
          !rawSlice.startsWith('[') &&
          !rawSlice.startsWith('<')
        ) {
          const prev = next.at(-1);
          if (prev?.type === 'text') {
            prev.value += rawSlice;
          } else {
            next.push({
              type: 'text',
              value: rawSlice,
              position: child.position,
            });
          }
          continue;
        }
        walk(child);
        const prev = next.at(-1);
        if (child?.type === 'text' && prev?.type === 'text') {
          prev.value += child.value;
        } else {
          next.push(child);
        }
      }
      parent.children = next;
    };
    walk(tree);
  };
}

export default defineConfig({
  devToolbar: { enabled: false },
  site: 'https://lowendaff.com',
  output: 'static',
  trailingSlash: 'always',
  prefetch: { defaultStrategy: 'hover' },
  integrations: [mdx({ remarkPlugins: [remarkDisableImplicitMailto] })],
  vite: {
    plugins: [siteFontSubsets(), tailwindcss()],
    build: {
      assetsInlineLimit: (filePath) =>
        filePath.endsWith('.woff2') ? false : undefined,
    },
  },
});
