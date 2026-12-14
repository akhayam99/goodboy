import type { SessionId, WorkspaceId } from '@goodboy/types';
import { browserHost } from '../browserHost';
import { isTabGone } from '../isTabGone';
import type { BrowserPageText } from '../types';
import { figmaFramePictureOf } from './figmaFramePictureOf';
import { figmaPageStateOf } from './figmaPageStateOf';
import { FIGMA_READ_BUDGETS } from './figmaReadBudgets';
import { pauseFigmaRead } from './pauseFigmaRead';
import type { FigmaFrameReading, FigmaPageState } from './types';

type Params = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
  readonly url: string;
  readonly isCurrent: () => boolean;
};

type TabParams = {
  readonly sessionId: SessionId;
  readonly tabId: string;
};

type WatchParams = TabParams & {
  readonly isCurrent: () => boolean;
};

type Watched =
  | { readonly kind: 'page'; readonly page: BrowserPageText }
  | { readonly kind: 'blocked'; readonly state: Exclude<FigmaPageState, 'ready' | 'loading'> }
  | { readonly kind: 'stale' }
  | { readonly kind: 'timeout' };

type PageParams = TabParams;

const figmaPageOf = async ({ sessionId, tabId }: PageParams): Promise<BrowserPageText | null> => {
  try {
    return await browserHost.pageText({ tabId, sessionId, host: FIGMA_READ_BUDGETS.host });
  } catch {
    return null;
  }
};

const watchPage = async ({ sessionId, tabId, isCurrent }: WatchParams): Promise<Watched> => {
  const startedAt = Date.now();
  for (let poll = 0; poll < FIGMA_READ_BUDGETS.maxPolls; poll += 1) {
    if (Date.now() - startedAt > FIGMA_READ_BUDGETS.deadlineMs) {
      return { kind: 'timeout' };
    }
    if (!isCurrent()) {
      return { kind: 'stale' };
    }
    const page = await figmaPageOf({ sessionId, tabId });
    const state = page === null ? 'loading' : figmaPageStateOf({ page });
    if (page !== null && state === 'ready') {
      return { kind: 'page', page };
    }
    if (state === 'login' || state === 'no_access') {
      return { kind: 'blocked', state };
    }
    await pauseFigmaRead({ ms: FIGMA_READ_BUDGETS.pollMs });
  }
  return { kind: 'timeout' };
};

type CloseParams = {
  readonly tabId: string;
};

const closeTab = async ({ tabId }: CloseParams): Promise<void> => {
  try {
    await browserHost.close({ tabId });
  } catch (error) {
    if (!isTabGone({ error })) {
      console.warn('closing the Figma read tab failed', error);
    }
  }
};

type ReadingParams = TabParams & {
  readonly watched: Watched;
};

const readingOf = async ({
  sessionId,
  tabId,
  watched,
}: ReadingParams): Promise<FigmaFrameReading> => {
  if (watched.kind === 'stale') {
    return { kind: 'stale' };
  }
  if (watched.kind === 'timeout') {
    return { kind: 'failed', reason: 'network' };
  }
  if (watched.kind === 'blocked') {
    return {
      kind: 'failed',
      reason: watched.state === 'login' ? 'not_signed_in' : 'no_access',
    };
  }
  await pauseFigmaRead({ ms: FIGMA_READ_BUDGETS.settleMs });
  const settled = await figmaPageOf({ sessionId, tabId });
  if (settled === null) {
    return { kind: 'failed', reason: 'unreadable' };
  }
  const settledState = figmaPageStateOf({ page: settled });
  if (settledState === 'login') {
    return { kind: 'failed', reason: 'not_signed_in' };
  }
  if (settledState === 'no_access') {
    return { kind: 'failed', reason: 'no_access' };
  }
  if (settledState !== 'ready') {
    return { kind: 'failed', reason: 'unreadable' };
  }
  const imageBase64 = await figmaFramePictureOf({ sessionId, tabId });
  const text = settled.text.trim().slice(0, FIGMA_READ_BUDGETS.maxTextChars);
  if (text === '' && imageBase64 === null) {
    return { kind: 'failed', reason: 'unreadable' };
  }
  return {
    kind: 'read',
    text,
    isCut: settled.isCut || settled.text.trim().length > FIGMA_READ_BUDGETS.maxTextChars,
    imageBase64,
  };
};

export const readFigmaFrameInBrowser = async ({
  sessionId,
  workspaceId,
  url,
  isCurrent,
}: Params): Promise<FigmaFrameReading> => {
  let tabId: string;
  try {
    const facts = await browserHost.open({
      sessionId,
      workspaceId,
      url,
      bounds: FIGMA_READ_BUDGETS.bounds,
      isShown: false,
    });
    tabId = facts.id;
  } catch {
    return { kind: 'failed', reason: 'unreadable' };
  }
  try {
    const watched = await watchPage({ sessionId, tabId, isCurrent });
    return await readingOf({ sessionId, tabId, watched });
  } catch {
    return { kind: 'failed', reason: 'unreadable' };
  } finally {
    await closeTab({ tabId });
  }
};
