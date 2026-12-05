import { Analytics } from '@vercel/analytics/react';
import { Nav } from './sections/Nav';
import { Hero } from './sections/Hero';
import { Film } from './sections/Film';
import { Install } from './sections/Install';
import { Footer } from './sections/Footer';
import { useReveal } from '../../hooks/useReveal';

export const HomePage = () => {
  useReveal();
  return (
    <>
      <Nav current="home" />
      <main id="main">
        <Hero />
        <Film />
        <Install />
      </main>
      <Footer />
      <Analytics />
    </>
  );
};
