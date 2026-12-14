import type { BrowserPageText } from '../types';
import type { FigmaPageState } from './types';

type Params = {
  readonly page: BrowserPageText;
};

const LOGIN_PATH = /^\/(?:login|signup|sso|saml|oauth)(?:\/|$)/;
const FILE_PATH = /^\/(?:design|file|board|make|proto)\/./;
const NO_ACCESS_WORDS =
  /\b(?:you don.t have access|request access|you need access|file not found|can.t be found)\b/i;
const BARE_TITLE = 'figma';

const pagePathOf = ({ page }: Params): string => {
  try {
    return new URL(page.url).pathname;
  } catch {
    return '';
  }
};

export const figmaPageStateOf = ({ page }: Params): FigmaPageState => {
  const path = pagePathOf({ page });
  if (LOGIN_PATH.test(path)) {
    return 'login';
  }
  if (NO_ACCESS_WORDS.test(page.text)) {
    return 'no_access';
  }
  const title = page.title.trim().toLowerCase();
  if (FILE_PATH.test(path) && title !== '' && title !== BARE_TITLE && page.text.trim() !== '') {
    return 'ready';
  }
  return 'loading';
};
