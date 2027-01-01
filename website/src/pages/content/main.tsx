import { inject } from '@vercel/analytics';
import { mountRoot } from '../../lib/mountRoot';
import { startTocSpy } from './startTocSpy';
import type { NavSection } from '../../lib/NavSection';
import { Nav } from '../home/sections/Nav';
import '../../styles/base.css';
import '../../components/Landscape.css';
import '../../components/Shot.css';
import '../../components/Statement.css';
import '../../components/StarButton.css';
import '../home/sections/Footer.css';
import './SubPage.css';
import './ContentPage.css';
import './GuidePage.css';
import './GuideTable.css';

const SECTIONS: readonly NavSection[] = ['home', 'features', 'guides', 'docs', 'changelog', 'none'];

const isSection = (value: string | undefined): value is NavSection =>
  SECTIONS.some((section) => section === value);

const navRoot = document.getElementById('nav-root');

if (navRoot !== null) {
  const section = navRoot.dataset.nav;
  mountRoot({
    container: navRoot,
    children: <Nav current={isSection(section) ? section : 'none'} />,
  });
}

startTocSpy();
inject();
