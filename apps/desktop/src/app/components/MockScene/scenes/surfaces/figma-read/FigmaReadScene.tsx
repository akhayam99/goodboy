import { useEffect } from 'react';
import { brandId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import type { FigmaRead } from '../../../../../../store/slices/figma-reads/state';
import { sessionById } from '../../../../../../store/slices/sessions/sessionIndex';
import { BrandSlackScene } from '../../brand/SlackScene';

type Props = {
  readonly variant: 'sign-in' | 'failed';
};

const FIGMA_LINK = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';
const SESSION_ID = brandId<SessionId>({ value: 'mock-brand-slack-session' });
const POLL_MS = 400;

const READS = {
  'sign-in': { phase: 'blocked', url: FIGMA_LINK, reason: 'not_signed_in' },
  failed: { phase: 'blocked', url: FIGMA_LINK, reason: 'no_access' },
} as const satisfies Record<Props['variant'], FigmaRead>;

export const FigmaReadScene = ({ variant }: Props) => {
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
        figmaReads: { ...state.figmaReads, [SESSION_ID]: READS[variant] },
      });
      window.clearInterval(interval);
    }, POLL_MS);
    return () => window.clearInterval(interval);
  }, [variant]);
  return <BrandSlackScene />;
};
