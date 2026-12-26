import type { ReactElement } from 'react';
import type { Crumb } from '../lib/Crumb';
import { AdePage } from '../pages/content/AdePage';
import { ChangelogIndex } from '../pages/content/ChangelogIndex';
import { DocArticle } from '../pages/content/DocArticle';
import { DocsIndex } from '../pages/content/DocsIndex';
import { GuidePage } from '../pages/content/GuidePage';
import { GuidesIndex } from '../pages/content/GuidesIndex';
import { GUIDES } from '../pages/content/guides/GUIDES';
import { COOKIE_SECTIONS } from '../pages/content/legal/COOKIE_SECTIONS';
import { LegalPage } from '../pages/content/legal/LegalPage';
import { PRIVACY_SECTIONS } from '../pages/content/legal/PRIVACY_SECTIONS';
import { NotFound } from '../pages/content/NotFound';
import { ReleaseNotes } from '../pages/content/ReleaseNotes';
import featuresData from '../pages/features/features.data.json';
import type { NavSection } from '../lib/NavSection';
import { SITE } from '../lib/site';
import { clipText } from './clipText';
import { docDescription } from './docDescription';
import { docTitle } from './docTitle';
import { FEATURE_DOCS } from './FEATURE_DOCS';
import { fitTitle } from './fitTitle';
import { guideTitle } from './guideTitle';
import { isPatchRelease } from './isPatchRelease';
import { LATEST_DATE } from './LATEST_DATE';
import type { PageMeta } from './PageMeta';
import { RELEASES } from './RELEASES';
import { releaseDescription } from './releaseDescription';
import { releaseTitle } from './releaseTitle';
import { renderMarkdown } from './renderMarkdown';
import { STATIC_PAGES } from './STATIC_PAGES';
import { stripComments } from './stripComments';

export type ContentPageEntry = {
  readonly file: string;
  readonly meta: PageMeta;
  readonly nav: NavSection;
  readonly element: ReactElement;
};

const HOME: Crumb = { name: 'Home', path: '/' };
const CHANGELOG: Crumb = { name: 'Changelog', path: SITE.changelog };
const DOCS: Crumb = { name: 'Docs', path: SITE.docs };
const GUIDES_CRUMB: Crumb = { name: 'Guides', path: SITE.guidesIndex };

const CLUSTER_OF_AREA = new Map(
  featuresData.clusters.flatMap((cluster) =>
    cluster.guides.map((guide) => [guide.area, cluster.id] as const),
  ),
);

const changelogIndex = (): ContentPageEntry => {
  const crumbs = [HOME, CHANGELOG];
  return {
    file: 'changelog.html',
    meta: {
      path: SITE.changelog,
      title: 'Goodboy changelog: what changed in each release',
      description:
        'Every Goodboy release, newest first: what it adds, improves and fixes when you run Claude Code, Codex and Cursor agents on your tasks.',
      ogType: 'website',
      kind: 'changelog-index',
      crumbs,
      lastmod: LATEST_DATE,
      isIndexed: true,
    },
    nav: 'changelog',
    element: <ChangelogIndex crumbs={crumbs} releases={RELEASES} />,
  };
};

const releasePages = (): readonly ContentPageEntry[] =>
  RELEASES.map((release, index) => {
    const path = SITE.release(release.version);
    const crumbs = [HOME, CHANGELOG, { name: `Goodboy ${release.version}`, path }];
    return {
      file: `changelog/${release.version}.html`,
      meta: {
        path,
        title: fitTitle({
          title: releaseTitle({ version: release.version, summary: release.summary }),
        }),
        description: clipText({
          text: releaseDescription({
            version: release.version,
            date: release.date,
            summary: release.summary,
            notes: stripComments({ source: release.notes }),
          }),
        }),
        ogType: 'article',
        kind: 'release',
        crumbs,
        lastmod: release.date,
        isIndexed: !isPatchRelease({ version: release.version }),
      },
      nav: 'changelog',
      element: (
        <ReleaseNotes
          crumbs={crumbs}
          release={release}
          notesHtml={renderMarkdown({ source: release.notes, directory: '' })}
          newer={RELEASES[index - 1] ?? null}
          older={RELEASES[index + 1] ?? null}
        />
      ),
    };
  });

const docsIndex = (): ContentPageEntry => {
  const crumbs = [HOME, DOCS];
  return {
    file: 'docs.html',
    meta: {
      path: SITE.docs,
      title: 'Goodboy docs: a guide to running coding agents with Goodboy',
      description:
        'How each part of Goodboy works: setup, providers, workflows, git worktrees, review, the board, storage and security, one area per page.',
      ogType: 'website',
      kind: 'docs-index',
      crumbs,
      lastmod: FEATURE_DOCS.flatMap((doc) => (doc.updated === undefined ? [] : [doc.updated]))
        .sort()
        .at(-1),
      isIndexed: true,
    },
    nav: 'docs',
    element: <DocsIndex crumbs={crumbs} docs={FEATURE_DOCS} />,
  };
};

const docPages = (): readonly ContentPageEntry[] =>
  FEATURE_DOCS.map((doc, index) => {
    const path = SITE.doc(doc.area);
    const crumbs = [HOME, DOCS, { name: doc.title, path }];
    return {
      file: `docs/${doc.area}.html`,
      meta: {
        path,
        title: docTitle({ doc }),
        description: docDescription({ doc }),
        ogType: 'article',
        kind: 'doc',
        crumbs,
        lastmod: doc.updated,
        isIndexed: true,
      },
      nav: 'docs',
      element: (
        <DocArticle
          crumbs={crumbs}
          doc={doc}
          docs={FEATURE_DOCS}
          bodyHtml={renderMarkdown({ source: doc.body, directory: 'docs/features' })}
          clusterId={CLUSTER_OF_AREA.get(doc.area) ?? null}
          previous={FEATURE_DOCS[index - 1] ?? null}
          next={FEATURE_DOCS[index + 1] ?? null}
        />
      ),
    };
  });

const adeGuide = (): ContentPageEntry => ({
  file: 'agentic-development-environment.html',
  meta: STATIC_PAGES.ade,
  nav: 'guides',
  element: <AdePage crumbs={STATIC_PAGES.ade.crumbs} />,
});

const privacyPolicy = (): ContentPageEntry => ({
  file: 'privacy.html',
  meta: STATIC_PAGES.privacy,
  nav: 'none',
  element: (
    <LegalPage
      crumbs={STATIC_PAGES.privacy.crumbs}
      title="Privacy policy"
      lead="What getgoodboy.dev collects, why, who processes it and what you can ask for."
      updated={STATIC_PAGES.privacy.lastmod}
      sections={PRIVACY_SECTIONS}
    />
  ),
});

const cookiePolicy = (): ContentPageEntry => ({
  file: 'cookies.html',
  meta: STATIC_PAGES.cookies,
  nav: 'none',
  element: (
    <LegalPage
      crumbs={STATIC_PAGES.cookies.crumbs}
      title="Cookie policy"
      lead="The trackers this site uses, and how to change your choice at any time."
      updated={STATIC_PAGES.cookies.lastmod}
      sections={COOKIE_SECTIONS}
    />
  ),
});

const guidesIndex = (): ContentPageEntry => {
  const crumbs = [HOME, GUIDES_CRUMB];
  const dates = [STATIC_PAGES.ade.lastmod, ...GUIDES.map((guide) => guide.updated)];
  return {
    file: 'guides.html',
    meta: {
      path: SITE.guidesIndex,
      title: 'Coding agent guides: parallel agents, worktrees and review',
      description:
        'Practical guides to running Claude Code, Codex, Cursor and Gemini agents: parallel sessions, git worktrees, handoff, review, costs and local models.',
      ogType: 'website',
      kind: 'guides-index',
      crumbs,
      lastmod: [...dates].sort().at(-1),
      isIndexed: true,
    },
    nav: 'guides',
    element: <GuidesIndex crumbs={crumbs} guides={GUIDES} />,
  };
};

const guidePages = (): readonly ContentPageEntry[] =>
  GUIDES.map((guide) => {
    const crumbs = [HOME, GUIDES_CRUMB, { name: guide.navLabel, path: guide.path }];
    return {
      file: `${guide.path.slice(1)}.html`,
      meta: {
        path: guide.path,
        title: guideTitle({ title: guide.title }),
        description: guide.description,
        ogType: 'article',
        kind: 'guide',
        crumbs,
        published: guide.published,
        lastmod: guide.updated,
        isIndexed: true,
      },
      nav: 'guides',
      element: <GuidePage guide={guide} crumbs={crumbs} />,
    };
  });

const notFound = (): ContentPageEntry => ({
  file: '404.html',
  meta: STATIC_PAGES.notFound,
  nav: 'none',
  element: <NotFound />,
});

export const CONTENT_PAGES: readonly ContentPageEntry[] = [
  adeGuide(),
  guidesIndex(),
  ...guidePages(),
  changelogIndex(),
  ...releasePages(),
  docsIndex(),
  ...docPages(),
  privacyPolicy(),
  cookiePolicy(),
  notFound(),
];
