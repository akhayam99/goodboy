import { AUTHOR } from '../lib/AUTHOR';
import INTEGRATED_PROVIDERS from '../lib/integratedProviders.json';
import { BUILD_ASSET_URLS } from '../lib/downloads';
import { SITE } from '../lib/site';
import type { GuideFaq } from '../pages/content/Guide';
import { guideFaqOf } from '../pages/content/guides/guideFaqOf';
import { HOME_FAQ } from '../pages/home/sections/HOME_FAQ';
import type { PageKind, PageMeta } from './PageMeta';
import { OG_IMAGE } from './OG_IMAGE';
import { RELEASES } from './RELEASES';
import { STATIC_PAGES } from './STATIC_PAGES';

type Params = {
  readonly page: PageMeta;
};

const ROOT_URL = `${SITE.origin}/`;
const ORGANIZATION_ID = `${SITE.origin}/#organization`;
const WEBSITE_ID = `${SITE.origin}/#website`;
const SOFTWARE_ID = `${SITE.origin}/#software`;

const PERSON = { '@type': 'Person', name: AUTHOR.name, url: AUTHOR.url, sameAs: [AUTHOR.github] };

const SCHEMA_TYPE = {
  home: 'WebPage',
  features: 'WebPage',
  guide: 'TechArticle',
  'guides-index': 'CollectionPage',
  'docs-index': 'CollectionPage',
  doc: 'TechArticle',
  'changelog-index': 'CollectionPage',
  release: 'WebPage',
  legal: 'WebPage',
  'not-found': 'WebPage',
} as const satisfies Record<PageKind, string>;

const FEATURE_LIST = [
  'A briefing per task: goal, decisions and summary, read by every agent on it',
  'Workflows that run a goal as steps, each a fresh agent with a short brief',
  `${INTEGRATED_PROVIDERS.length} providers in one session: ${INTEGRATED_PROVIDERS.map((provider) => provider.name).join(', ')}`,
  'A git worktree for each branch of a task, across several repos',
  'A board that shows which tasks are building, running, in review or need you',
  'A timeline of what ran, what it cost and what was decided',
  'Ten agents for the Lead to pick from, each with one job',
  'Plans, reports and wireframes kept next to the task',
  'GitHub, GitLab, Bitbucket, Linear, Jira and Sentry in one Tasks list',
  'A Team page with the Slack threads that wait for your answer',
  'Review comments resolved as commits, with replies you approve',
  'Your tasks, decisions and settings stored on your computer, no account',
];

const organization = () => ({
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: 'Goodboy',
  url: ROOT_URL,
  logo: { '@type': 'ImageObject', url: `${SITE.origin}/favicon-192.png` },
  sameAs: [SITE.repo, SITE.x, SITE.linkedin],
});

const website = () => ({
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  name: 'Goodboy',
  url: ROOT_URL,
  inLanguage: 'en',
  publisher: { '@id': ORGANIZATION_ID },
});

const software = () => {
  const latest = RELEASES[0];
  return {
    '@type': 'SoftwareApplication',
    '@id': SOFTWARE_ID,
    name: 'Goodboy',
    description: STATIC_PAGES.home.description,
    url: ROOT_URL,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'macOS, Linux',
    softwareVersion: latest?.version,
    dateModified: latest?.date,
    releaseNotes:
      latest === undefined ? undefined : `${SITE.origin}${SITE.release(latest.version)}`,
    downloadUrl: Object.values(BUILD_ASSET_URLS),
    installUrl: `${SITE.origin}/#install`,
    image: `${SITE.origin}/og-image.jpg`,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    author: PERSON,
    publisher: { '@id': ORGANIZATION_ID },
    sameAs: [SITE.repo],
    featureList: FEATURE_LIST,
  };
};

const breadcrumbList = ({ page }: Params) => ({
  '@type': 'BreadcrumbList',
  '@id': `${SITE.origin}${page.path}#breadcrumb`,
  itemListElement: page.crumbs.map((crumb, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: crumb.name,
    item: `${SITE.origin}${crumb.path}`,
  })),
});

type FaqParams = Params & {
  readonly faq: GuideFaq;
};

const faqPage = ({ page, faq }: FaqParams) => ({
  '@type': 'FAQPage',
  '@id': `${SITE.origin}${page.path}#faq`,
  isPartOf: { '@id': `${SITE.origin}${page.path}#webpage` },
  mainEntity: faq.items.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: { '@type': 'Answer', text: item.answer },
  })),
});

const webPage = ({ page }: Params) => {
  const url = `${SITE.origin}${page.path}`;
  const isRelease = page.kind === 'release';
  const isArticle = page.kind === 'doc' || page.kind === 'guide';
  return {
    '@type': SCHEMA_TYPE[page.kind],
    '@id': `${url}#webpage`,
    url,
    name: page.title,
    headline: isArticle ? page.title : undefined,
    mainEntityOfPage: isArticle ? url : undefined,
    image: isArticle ? OG_IMAGE : undefined,
    description: page.description,
    inLanguage: 'en',
    datePublished: isRelease ? page.lastmod : page.published,
    dateModified: isRelease ? undefined : page.lastmod,
    author: isArticle ? PERSON : undefined,
    publisher: isArticle ? { '@id': ORGANIZATION_ID } : undefined,
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': SOFTWARE_ID },
    breadcrumb: page.crumbs.length > 1 ? { '@id': `${url}#breadcrumb` } : undefined,
  };
};

export const jsonLd = ({ page }: Params) => {
  const faq = page.kind === 'home' ? HOME_FAQ : guideFaqOf({ path: page.path });
  const graph = [
    organization(),
    website(),
    software(),
    ...(page.kind === 'not-found' ? [] : [webPage({ page })]),
    ...(page.kind !== 'not-found' && page.crumbs.length > 1 ? [breadcrumbList({ page })] : []),
    ...(page.isIndexed && faq !== undefined ? [faqPage({ page, faq })] : []),
  ];
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  return `<script type="application/ld+json">${json.replace(/</g, '\\u003c')}</script>`;
};
