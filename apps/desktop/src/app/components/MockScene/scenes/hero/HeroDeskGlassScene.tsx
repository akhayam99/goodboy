import { useEffect, useState } from 'react';
import { applyDocumentMaterial } from '../../../../../shared/lib/material';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { useAppStore } from '../../../../../store';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { ShellFrame } from '../shellChrome';
import { SceneMainRegion } from '../surfaces/stage-split/SceneMainRegion';
import { seedHeroDeskGlass } from './heroDeskGlassSeed';
import { HERO_SESSION_ID } from './heroSeed';

const RESET_MS = 300;
const RESET_FOR_MS = 6000;
const TITLEBAR_INSET = '72px';

export const HeroDeskGlassScene = () => {
  const [isReady, setIsReady] = useState(false);
  const session = useAppStore((state) => sessionById(state.sessions, HERO_SESSION_ID) ?? null);
  useEffect(() => {
    applyDocumentTheme({ theme: 'dark' });
    applyDocumentMaterial({ material: 'glass' });
    document.documentElement.style.setProperty('--titlebar-inset', TITLEBAR_INSET);
    document.documentElement.setAttribute('data-vibrancy', '');
    seedHeroDeskGlass();
    setIsReady(true);
    const reset = window.setInterval(() => {
      for (const node of document.querySelectorAll<HTMLElement>('*')) {
        if (node.scrollTop > 0 && node.textContent?.includes('src/ledger/postCredit.ts') === true) {
          node.scrollTop = 0;
        }
      }
    }, RESET_MS);
    window.setTimeout(() => window.clearInterval(reset), RESET_FOR_MS);
    return () => {
      window.clearInterval(reset);
      applyDocumentMaterial({ material: 'solid' });
      document.documentElement.removeAttribute('data-vibrancy');
    };
  }, []);
  if (!isReady || session === null) {
    return null;
  }
  return (
    <>
      <style>{`html, html[data-material='glass'], body, #root { background: transparent !important; }`}</style>
      <ShellFrame session={session} hasOwnFrame main={<SceneMainRegion />} />
    </>
  );
};
