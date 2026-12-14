import type { SessionId } from '@goodboy/types';
import { openBeside } from '../openBeside';
import type { OpenOutcome } from '../types';

const FIGMA_SIGN_IN_URL = 'https://www.figma.com/login';

type Params = {
  readonly sessionId: SessionId;
};

export const openFigmaSignIn = ({ sessionId }: Params): Promise<OpenOutcome> =>
  openBeside({ sessionId, target: { kind: 'web', url: FIGMA_SIGN_IN_URL } });
