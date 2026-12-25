import { inject } from '@vercel/analytics';
import { isVisitCounted } from '../../lib/isVisitCounted';
import { mountRoot } from '../../lib/mountRoot';
import type { NavSection } from '../../lib/NavSection';
import { Nav } from '../home/sections/Nav';
import '../../styles/base.css';
import '../../styles/consent.css';
import '../../components/Capture.css';
import '../../components/Statement.css';
import '../../components/StarButton.css';
import '../home/sections/Footer.css';
import './SubPage.css';
import './ContentPage.css';
import './GuidePage.css';
import './AdePage.css';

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

if (isVisitCounted()) {
  inject();
}
