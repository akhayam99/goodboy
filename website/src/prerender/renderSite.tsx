import { StrictMode } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { ADE_GUIDE } from '../pages/content/adeGuide';
import { GUIDES } from '../pages/content/guides/GUIDES';
import { HomePage } from '../pages/home/HomePage';
import { FeaturesPage } from '../pages/features/FeaturesPage';
import { SITE } from '../lib/site';
import { Footer } from '../pages/home/sections/Footer';
import { Nav } from '../pages/home/sections/Nav';
import { changelogFeed } from './changelogFeed';
import { CONTENT_PAGES, type ContentPageEntry } from './CONTENT_PAGES';
import { injectPage } from './injectPage';
import { FEATURE_DOCS } from './FEATURE_DOCS';
import { llmsFullTxt } from './llmsFullTxt';
import { llmsTxt } from './llmsTxt';
import { PAGE_REGISTRY } from './PAGE_REGISTRY';
import { pageHead } from './pageHead';
import { RELEASES } from './RELEASES';
import { siteHref } from './siteHref';
import { sitemap } from './sitemap';
import { STATIC_PAGES } from './STATIC_PAGES';

export type SiteTemplates = {
  readonly home: string;
  readonly features: string;
  readonly content: string;
};

export type SiteFile = {
  readonly path: string;
  readonly content: string;
};

type DocHrefParams = {
  readonly href: string;
};

const absoluteDocHref = ({ href }: DocHrefParams) => {
  const resolved = siteHref({ href, directory: 'docs/features' });
  return resolved.startsWith('/') ? `${SITE.origin}${resolved}` : resolved;
};

type Params = {
  readonly templates: SiteTemplates;
};

type ContentParams = {
  readonly template: string;
  readonly entry: ContentPageEntry;
};

const renderContentPage = ({ template, entry }: ContentParams): SiteFile => {
  const nav = renderToString(
    <StrictMode>
      <Nav current={entry.nav} />
    </StrictMode>,
  );
  const body = renderToStaticMarkup(
    <>
      {entry.element}
      <Footer />
    </>,
  );
  return {
    path: entry.file,
    content: injectPage({
      template,
      head: pageHead({ page: entry.meta }),
      html: `<div id="nav-root" class="navRoot" data-nav="${entry.nav}">${nav}</div>${body}`,
    }),
  };
};

export const renderSite = ({ templates }: Params): readonly SiteFile[] => [
  {
    path: 'index.html',
    content: injectPage({
      template: templates.home,
      head: pageHead({ page: STATIC_PAGES.home }),
      html: renderToString(
        <StrictMode>
          <HomePage />
        </StrictMode>,
      ),
    }),
  },
  {
    path: 'features.html',
    content: injectPage({
      template: templates.features,
      head: pageHead({ page: STATIC_PAGES.features }),
      html: renderToString(
        <StrictMode>
          <FeaturesPage />
        </StrictMode>,
      ),
    }),
  },
  ...CONTENT_PAGES.map((entry) => renderContentPage({ template: templates.content, entry })),
  { path: 'changelog.xml', content: changelogFeed({ releases: RELEASES }) },
  { path: 'sitemap.xml', content: sitemap({ pages: PAGE_REGISTRY }) },
  { path: 'llms.txt', content: llmsTxt({ pages: PAGE_REGISTRY }) },
  {
    path: 'llms-full.txt',
    content: llmsFullTxt({
      origin: SITE.origin,
      adePath: SITE.ade,
      docPath: SITE.doc,
      docHref: absoluteDocHref,
      guides: GUIDES,
      ade: ADE_GUIDE,
      docs: FEATURE_DOCS,
    }),
  },
];
