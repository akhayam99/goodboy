import { Analytics } from '@vercel/analytics/react';
import { Nav } from './sections/Nav';
import { Hero } from './sections/Hero';
import { Rings } from './sections/Rings';
import { Tour } from './sections/Tour';
import { More } from './sections/More';
import { AdeIntro } from './sections/AdeIntro';
import { Faq } from './sections/Faq';
import { Install } from './sections/Install';
import { Footer } from './sections/Footer';
import { useReveal } from '../../hooks/useReveal';
import { isVisitCounted } from '../../lib/isVisitCounted';

export const HomePage = () => {
  useReveal();
  return (
    <>
      <Nav current="home" />
      <main id="main">
        <Hero />
        <Rings />
        <Tour />
        <More />
        <AdeIntro />
        <Faq />
        <Install />
      </main>
      <Footer />
      <Analytics beforeSend={(event) => (isVisitCounted() ? event : null)} />
    </>
  );
};
