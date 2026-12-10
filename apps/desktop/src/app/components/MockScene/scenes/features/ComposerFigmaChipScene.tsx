import { useEffect } from 'react';
import { BrandSlackScene } from '../brand/SlackScene';
import { useAppStore } from '../../../../../store';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';

const FIGMA_LINK = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';
const SESSION_ID = 'mock-brand-slack-session';
const POLL_MS = 400;

export const FeaturesComposerFigmaChipScene = () => {
  useEffect(() => {
    const interval = window.setInterval(() => {
      const state = useAppStore.getState();
      if (sessionById(state.sessions, SESSION_ID) === undefined) {
        return;
      }
      useAppStore.setState({
        sessionSlots: {
          ...state.sessionSlots,
          [SESSION_ID]: [{ key: 'figma_frame', value: FIGMA_LINK, enabled: true }],
        },
      });
      window.clearInterval(interval);
    }, POLL_MS);
    return () => window.clearInterval(interval);
  }, []);
  return <BrandSlackScene />;
};
