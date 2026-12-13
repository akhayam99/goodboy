import { useCallback } from 'react';
import { ActivityRunScene } from '../ActivityRunScene';
import { HeroDeskSitePortal } from './HeroDeskSitePortal';
import { seedHeroDesk } from './heroDeskSeed';

export const HeroDeskScene = () => {
  const seed = useCallback(() => seedHeroDesk(), []);
  return (
    <>
      <ActivityRunScene onSeeded={seed} isFinished />
      <HeroDeskSitePortal />
    </>
  );
};
