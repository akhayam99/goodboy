import type { SessionId } from '@goodboy/types';
import { openInBrowser } from '../openInBrowser';

const FIGMA_SIGN_IN_URL = 'https://www.figma.com/login';

type Params = {
  readonly sessionId: SessionId;
};

export const openFigmaSignIn = ({ sessionId }: Params): Promise<void> =>
  openInBrowser({ sessionId, url: FIGMA_SIGN_IN_URL });
