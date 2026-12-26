import { Analytics } from '@vercel/analytics/react';
import { Nav } from './sections/Nav';
import { Hero } from './sections/Hero';
import { Rings } from './sections/Rings';
import { HowItWorks } from './sections/HowItWorks';
import { Team } from './sections/Team';
import { Levels } from './sections/Levels';
import { Models } from './sections/Models';
import { AppStage } from './sections/AppStage';
import { Local } from './sections/Local';
import { More } from './sections/More';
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
      <main id="main">
        <Hero />
        <Rings />
        <HowItWorks />
        <Team />
        <Levels />
        <Models />
        <AppStage />
        <Local />
        <More />
        <AdeIntro />
        <Faq />
        <Install />
      </main>
      <Footer />
      <Analytics />
    </>
  );
};
