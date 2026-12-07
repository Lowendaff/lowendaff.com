/** Indexing is an explicit release setting, independent of build optimization. */
export const siteIndexable =
  import.meta.env.PROD && import.meta.env.PUBLIC_SITE_INDEXABLE === 'true';

/** Controls whether /ip/ and /en/ip/ serve the live dual-stack inspector or the Coming Soon notice. */
export const ipCheckLive = import.meta.env.PUBLIC_IP_CHECK_LIVE === 'true';

/** Controls whether /probe/ and /en/probe/ serve the live network probe or the Coming Soon notice. */
export const probeLive = import.meta.env.PUBLIC_PROBE_LIVE === 'true';

export function escapeXml(value: string) {
  return value.replace(
    /[<>&"']/g,
    (character) =>
      ({
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
        '"': '&quot;',
        "'": '&apos;',
      })[character]!,
  );
}
