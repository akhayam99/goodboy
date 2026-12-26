import { Analytics } from '@vercel/analytics/react';
import { Nav } from './sections/Nav';
import { Hero } from './sections/Hero';
import { Problem } from './sections/Problem';
import { Story } from './sections/Story';
import { Models } from './sections/Models';
import { Levels } from './sections/Levels';
import { Rings } from './sections/Rings';
import { Day } from './sections/Day';
import { Local } from './sections/Local';
import { AdeIntro } from './sections/AdeIntro';
import { Faq } from './sections/Faq';
import { Install } from './sections/Install';
import { Footer } from './sections/Footer';
import { useReveal } from '../../hooks/useReveal';

export const HomePage = () => {
  useReveal();
  return (
    <>
      <Nav current="home" />
      <main id="main" className="railed">
        <Hero />
        <Problem />
        <Rings />
        <Story />
        <Models />
        <Levels />
        <Day />
        <Local />
        <AdeIntro />
        <Faq />
        <Install />
      </main>
      <Footer />
      <Analytics />
    </>
  );
};
