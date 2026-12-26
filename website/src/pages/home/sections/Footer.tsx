import './Footer.css';
import { BrandMark } from '../../../components/BrandIcons';
import { Logo } from '../../../components/Logo';
import { LATEST_VERSION } from '../../../data/latestVersion';
import { AUTHOR } from '../../../lib/AUTHOR';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { TrackAttributes } from '../../../lib/trackAttributes';

type FooterLink = {
  readonly label: string;
  readonly href: string;
  readonly dataCc?: string;
  readonly track?: TrackAttributes;
};

type Column = {
  readonly title: string;
  readonly links: readonly FooterLink[];
};

const COLUMNS: readonly Column[] = [
  {
    title: 'Product',
    links: [
      { label: 'All features', href: SITE.features },
      { label: 'How it works', href: SITE.howItWorks },
      { label: 'Workflows', href: `${SITE.features}#workflows` },
      { label: 'Changelog', href: SITE.changelog },
    ],
  },
  {
    title: 'Guides',
    links: [
      { label: 'All guides', href: SITE.guidesIndex },
      { label: GUIDE_NAV.parallel, href: SITE.guides.parallel },
      { label: GUIDE_NAV.worktrees, href: SITE.guides.worktrees },
      { label: GUIDE_NAV.orchestrator, href: SITE.guides.orchestrator },
      { label: GUIDE_NAV.local, href: SITE.guides.local },
      { label: GUIDE_NAV.review, href: SITE.guides.review },
      { label: GUIDE_NAV.costs, href: SITE.guides.costs },
    ],
  },
  {
    title: 'Docs',
    links: [
      { label: 'Getting started', href: SITE.doc('setup') },
      { label: 'All docs', href: SITE.docs },
      { label: 'Providers', href: SITE.doc('providers') },
      { label: 'Workflows guide', href: SITE.doc('workflows') },
      { label: 'Docs on GitHub', href: SITE.featureGuide },
    ],
  },
  {
    title: 'Community',
    links: [
      { label: 'GitHub', href: SITE.repo },
      { label: 'Follow on X', href: SITE.x },
      { label: 'Releases', href: SITE.releases },
      { label: 'Your data and security', href: `${SITE.security}#your-data` },
      { label: 'Report a bug', href: SITE.newIssue },
    ],
  },
];

const LEGAL_LINKS: readonly FooterLink[] = [
  { label: 'Privacy policy', href: SITE.privacy },
  { label: 'Cookie policy', href: SITE.cookies },
  { label: 'Cookie settings', href: SITE.cookies, dataCc: 'show-preferencesModal' },
];

export const Footer = () => (
  <footer className="footer" aria-label="Footer">
    <div className="shell">
      <div className="footerInner">
        <div className="footerGrid">
          <div className="footerBrand">
            <Logo />
            <p>
              <a href={SITE.ade}>An agentic development environment for macOS and Linux.</a>
            </p>
            <div className="footerSocial">
              <a href={SITE.repo} aria-label="Goodboy on GitHub">
                <BrandMark brand="github" size={20} />
              </a>
              <a href={SITE.x} aria-label="Goodboy on X">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a href={SITE.linkedin} aria-label="Goodboy on LinkedIn">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.128 2.062 2.062 0 0 1 0 4.128zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z" />
                </svg>
              </a>
            </div>
            <code>v{LATEST_VERSION}</code>
          </div>
          <div className="footerColumns">
            {COLUMNS.map((column) => (
              <nav key={column.title} className="footerColumn" aria-label={column.title}>
                <p className="footerTitle">{column.title}</p>
                {column.links.map((link) => (
                  <a key={link.label} href={link.href} data-cc={link.dataCc} {...link.track}>
                    {link.label}
                  </a>
                ))}
              </nav>
            ))}
          </div>
        </div>
        <div className="footerLegal">
          <div className="footerCopy">
            <span>
              © {new Date().getFullYear()} Goodboy · Made by <a href={AUTHOR.url}>{AUTHOR.name}</a>{' '}
              · <a href={SITE.license}>Open source</a>
            </span>
          </div>
          <nav className="footerLegalLinks" aria-label="Legal">
            {LEGAL_LINKS.map((link) => (
              <a key={link.label} href={link.href} data-cc={link.dataCc}>
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </div>
    </div>
  </footer>
);
