import { useCallback, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { openFigmaSignIn } from '../../../../../browser/figmaRead/openFigmaSignIn';
import { figmaReadFailureText } from '../../../../../session/figmaLink/figmaReadFailureText';
import { useSessionFigmaFrame } from '../useSessionFigmaFrame';

type Params = {
  readonly sessionId: SessionId;
};

export type FigmaReadNoticeAction = {
  readonly label: string;
  readonly run: () => void;
};

export type FigmaReadNotice =
  | { readonly kind: 'none' }
  | { readonly kind: 'reading' }
  | {
      readonly kind: 'blocked';
      readonly text: string;
      readonly action: FigmaReadNoticeAction;
    };

const NONE: FigmaReadNotice = { kind: 'none' };
const SIGN_IN_TEXT = 'Sign in to Figma in the browser, then read the frame again.';

export const useFigmaReadNotice = ({ sessionId }: Params): FigmaReadNotice => {
  const url = useSessionFigmaFrame({ sessionId });
  const read = useAppStore((state) => state.figmaReads[sessionId]);
  const [hasOpenedSignIn, setHasOpenedSignIn] = useState(false);

  const readAgain = useCallback(() => {
    if (url === null) {
      return;
    }
    void useAppStore.getState().readFigmaFrame({ sessionId, url, isRetry: true });
  }, [sessionId, url]);

  const signIn = useCallback(() => {
    void openFigmaSignIn({ sessionId }).then((outcome) => {
      if (outcome === 'opened') {
        setHasOpenedSignIn(true);
      }
    });
  }, [sessionId]);

  if (url === null || read === undefined || read.url !== url || read.phase === 'ready') {
    return NONE;
  }
  if (read.phase === 'reading') {
    return { kind: 'reading' };
  }
  if (read.reason === 'not_signed_in') {
    return hasOpenedSignIn
      ? {
          kind: 'blocked',
          text: SIGN_IN_TEXT,
          action: { label: 'Read the frame', run: readAgain },
        }
      : {
          kind: 'blocked',
          text: figmaReadFailureText({ reason: read.reason }),
          action: { label: 'Sign in to Figma', run: signIn },
        };
  }
  return {
    kind: 'blocked',
    text: figmaReadFailureText({ reason: read.reason }),
    action: { label: 'Retry', run: readAgain },
  };
};
