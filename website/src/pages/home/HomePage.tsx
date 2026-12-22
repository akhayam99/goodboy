import { Analytics } from '@vercel/analytics/react';
import { Nav } from './sections/Nav';
import { Hero } from './sections/Hero';
import { Rings } from './sections/Rings';
import { Tour } from './sections/Tour';
import { More } from './sections/More';
import { Install } from './sections/Install';
import { Faq } from './sections/Faq';
import { Footer } from './sections/Footer';
import { useReveal } from '../../hooks/useReveal';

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
        <Install />
        <Faq />
      </main>
      <Footer />
      <Analytics />
    </>
  );
};
