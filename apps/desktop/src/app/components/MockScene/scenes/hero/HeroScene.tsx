import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../store';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { ShellFrame } from '../shellChrome';
import { SceneMainRegion } from '../surfaces/stage-split/SceneMainRegion';
import { HERO_SESSION_ID, seedHero } from './heroSeed';

export const HeroScene = () => {
  const [isReady, setIsReady] = useState(false);
  const session = useAppStore((state) => sessionById(state.sessions, HERO_SESSION_ID) ?? null);
  useEffect(() => {
    seedHero();
    setIsReady(true);
  }, []);
  if (!isReady || session === null) {
    return null;
  }
  return <ShellFrame session={session} hasOwnFrame main={<SceneMainRegion />} />;
};
