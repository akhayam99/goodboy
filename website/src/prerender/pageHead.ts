import { AUTHOR } from '../lib/AUTHOR';
import { captureSources } from '../lib/captureSources';
import { APP_VIEWS } from '../lib/APP_VIEWS';
import { HERO_VIEW_PX } from '../lib/HERO_VIEW_PX';
import { SITE } from '../lib/site';
import { escapeHtml } from './escapeHtml';
import { jsonLd } from './jsonLd';
import type { PageMeta } from './PageMeta';
import { pageType } from './pageType';
import { pageTypeScript } from './pageTypeScript';

const OG_IMAGE = `${SITE.origin}/og-image.png?v=5`;
const OG_IMAGE_ALT =
  'The Goodboy card, a free desktop ADE built in public, says Stop re-explaining yourself above the coding agents and tools it works with';
const HERO_SOURCES = captureSources({ capture: APP_VIEWS[0].capture, maxPx: HERO_VIEW_PX });
const X_HANDLE = '@GoodboyWorks';

type Params = {
  readonly page: PageMeta;
};

type TagParams = {
  readonly key: string;
  readonly value: string;
};

const named = ({ key, value }: TagParams) =>
  `<meta name="${key}" content="${escapeHtml(value)}" />`;

const property = ({ key, value }: TagParams) =>
  `<meta property="${key}" content="${escapeHtml(value)}" />`;

export const pageHead = ({ page }: Params) => {
  const url = `${SITE.origin}${page.path}`;
  return [
    pageTypeScript({ value: pageType({ kind: page.kind }) }),
    page.kind === 'home'
      ? `<link rel="preload" as="image" type="image/avif" imagesrcset="${HERO_SOURCES.avifSrcSet}" imagesizes="${HERO_SOURCES.sizes}" fetchpriority="high" />`
      : null,
    `<title>${escapeHtml(page.title)}</title>`,
    named({ key: 'description', value: page.description }),
    named({ key: 'author', value: AUTHOR.name }),
    page.isIndexed
      ? `<link rel="canonical" href="${escapeHtml(url)}" />`
      : named({ key: 'robots', value: 'noindex' }),
    `<link rel="alternate" type="application/atom+xml" title="Goodboy changelog" href="${SITE.changelogFeed}" />`,
    property({ key: 'og:type', value: page.ogType }),
    property({ key: 'og:site_name', value: 'Goodboy' }),
    property({ key: 'og:url', value: url }),
    property({ key: 'og:title', value: page.title }),
    property({ key: 'og:description', value: page.description }),
    property({ key: 'og:image', value: OG_IMAGE }),
    property({ key: 'og:image:width', value: '1200' }),
    property({ key: 'og:image:height', value: '630' }),
    property({ key: 'og:image:alt', value: OG_IMAGE_ALT }),
    property({ key: 'og:locale', value: 'en_US' }),
    named({ key: 'twitter:card', value: 'summary_large_image' }),
    named({ key: 'twitter:site', value: X_HANDLE }),
    named({ key: 'twitter:creator', value: X_HANDLE }),
    named({ key: 'twitter:title', value: page.title }),
    named({ key: 'twitter:description', value: page.description }),
    named({ key: 'twitter:image', value: OG_IMAGE }),
    named({ key: 'twitter:image:alt', value: OG_IMAGE_ALT }),
    jsonLd({ page }),
  ]
    .filter((tag) => tag !== null)
    .join('\n    ');
};
