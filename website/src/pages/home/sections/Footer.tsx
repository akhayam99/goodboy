import './Footer.css';
import { BrandMark } from '../../../components/BrandIcons';
import { Logo } from '../../../components/Logo';
import { LATEST_VERSION } from '../../../data/latestVersion';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import { trackAttributes, type TrackAttributes } from '../../../lib/trackAttributes';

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
      {
        label: 'Live demo',
        href: SITE.demo,
        track: trackAttributes({ event: 'demo_click', params: { cta_location: 'footer' } }),
      },
      { label: 'How it works', href: SITE.howItWorks },
      { label: 'Workflows', href: `${SITE.features}#workflows` },
      { label: 'Changelog', href: SITE.changelog },
    ],
  },
  {
    title: 'Guides',
    links: [
      { label: GUIDE_NAV.parallel, href: SITE.guides.parallel },
      { label: GUIDE_NAV.worktrees, href: SITE.guides.worktrees },
      { label: GUIDE_NAV.handoff, href: SITE.guides.handoff },
      { label: GUIDE_NAV.workflow, href: SITE.guides.workflow },
      { label: 'Manage agent sessions', href: SITE.guides.sessions },
      { label: GUIDE_NAV.claudeSessions, href: SITE.guides.claudeSessions },
      { label: GUIDE_NAV.review, href: SITE.guides.review },
      { label: GUIDE_NAV.costs, href: SITE.guides.costs },
      { label: GUIDE_NAV.glossary, href: SITE.guides.glossary },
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
              © {new Date().getFullYear()} Goodboy · <a href={SITE.license}>Source available</a>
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
