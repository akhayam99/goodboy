import './Nav.css';
import { BrandMark } from '../../../components/BrandIcons';
import { Logo } from '../../../components/Logo';
import { NavDownload } from '../../../components/NavDownload';
import { NavMenu, type NavMenuLink } from '../../../components/NavMenu';
import { NavVeil } from '../../../components/NavVeil';
import { useIsPast } from '../../../hooks/useIsPast';
import { useScrolled } from '../../../hooks/useScrolled';
import { SITE } from '../../../lib/site';
import type { NavSection } from '../../../lib/NavSection';

const HERO_BUTTONS_PX = 420;

type NavLink = {
  readonly label: string;
  readonly href: string;
  readonly section: NavSection;
};

type Props = {
  readonly current: NavSection;
};

const NAV_LINKS: readonly NavLink[] = [
  { label: 'How it works', href: SITE.howItWorks, section: 'none' },
  { label: 'Features', href: SITE.features, section: 'features' },
  { label: 'Guides', href: SITE.guidesIndex, section: 'guides' },
  { label: 'Docs', href: SITE.docs, section: 'docs' },
  { label: 'Changelog', href: SITE.changelog, section: 'changelog' },
];

export const Nav = ({ current }: Props) => {
  const isScrolled = useScrolled();
  const isPastHero = useIsPast({ px: HERO_BUTTONS_PX });
  const menuLinks: readonly NavMenuLink[] = NAV_LINKS.map((link) => ({
    label: link.label,
    href: link.href,
    isCurrent: link.section !== 'none' && link.section === current,
  }));

  return (
    <>
      <NavVeil isShown={isScrolled} />
      <header className={isScrolled ? 'nav scrolled' : 'nav'} id="top">
        <div className="shell navInner">
          <div className="navPill navBrand">
            <Logo />
          </div>
          <nav className="navPill navLinks" aria-label="Primary">
            {menuLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                aria-current={link.isCurrent === true ? 'page' : undefined}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="navPill navActions">
            <a className="iconButton navGithub" href={SITE.repo} aria-label="Goodboy on GitHub">
              <BrandMark brand="github" size={18} />
            </a>
            <NavDownload isHidden={current === 'home' && !isPastHero} />
          </div>
          <NavMenu links={menuLinks} />
        </div>
      </header>
    </>
  );
};
