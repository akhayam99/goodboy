import type { SessionId } from '@goodboy/types';
import { figmaFrameInputsOf } from '../../../features/browser/figmaRead/figmaFrameInputsOf';
import { readFigmaFrameInBrowser } from '../../../features/browser/figmaRead/readFigmaFrameInBrowser';
import type { FigmaFrameReading } from '../../../features/browser/figmaRead/types';
import type { FigmaReadFailure } from '../../../features/session/figmaLink/figmaReadFailure';
import { FIGMA_FRAME_SLOT_KEY } from '../../../features/session/figmaLink/figmaFrameSlotKey';
import type { SliceDeps } from '../../slice-types';
import { scopeWorkspaceOf } from '../browser/scopeWorkspaceOf';
import { sessionById } from '../sessions/sessionIndex';
import { deliverFigmaFrameToLead } from './deliverFigmaFrameToLead';
import { dropFigmaFrameFiles } from './dropFigmaFrameFiles';
import { figmaReadRequests } from './figmaReadRequests';
import { setFigmaRead } from './setFigmaRead';
import type { FigmaRead } from './state';

type Params = {
  readonly sessionId: SessionId;
  readonly url: string;
  readonly isRetry?: boolean;
};

type RunParams = SliceDeps & {
  readonly sessionId: SessionId;
  readonly url: string;
  readonly isCurrent: () => boolean;
};

type BlockedParams = {
  readonly url: string;
  readonly reason: FigmaReadFailure;
};

type CommitParams = RunParams & {
  readonly reading: FigmaFrameReading;
};

const blockedReadOf = ({ url, reason }: BlockedParams): FigmaRead => ({
  phase: 'blocked',
  url,
  reason,
});

const linkedUrlOf = ({ get, sessionId }: Pick<RunParams, 'get' | 'sessionId'>): string | null =>
  get().sessionSlots[sessionId]?.find((slot) => slot.key === FIGMA_FRAME_SLOT_KEY)?.value ?? null;

const commit = async ({
  set,
  get,
  sessionId,
  url,
  isCurrent,
  reading,
}: CommitParams): Promise<FigmaRead | null> => {
  if (reading.kind === 'stale' || !isCurrent() || linkedUrlOf({ get, sessionId }) !== url) {
    return null;
  }
  if (reading.kind === 'failed') {
    const next = blockedReadOf({ url, reason: reading.reason });
    setFigmaRead({ set, sessionId, read: next });
    return next;
  }
  try {
    await get().addGoalAttachments(
      { type: 'session', id: sessionId },
      figmaFrameInputsOf({
        url,
        text: reading.text,
        isCut: reading.isCut,
        imageBase64: reading.imageBase64,
      }),
    );
  } catch (error) {
    console.warn('saving the Figma frame to the session failed', error);
    await dropFigmaFrameFiles({ get, sessionId, keepUrl: null });
    if (!isCurrent()) {
      return null;
    }
    const next = blockedReadOf({ url, reason: 'not_saved' });
    setFigmaRead({ set, sessionId, read: next });
    return next;
  }
  if (!isCurrent()) {
    await dropFigmaFrameFiles({ get, sessionId, keepUrl: linkedUrlOf({ get, sessionId }) });
    return null;
  }
  const next: FigmaRead = { phase: 'ready', url };
  setFigmaRead({ set, sessionId, read: next });
  return next;
};

const run = async ({
  set,
  get,
  sessionId,
  url,
  isCurrent,
}: RunParams): Promise<FigmaRead | null> => {
  const workspaceId =
    scopeWorkspaceOf({ sessionId }) ?? sessionById(get().sessions, sessionId)?.workspaceId ?? null;
  if (workspaceId === null) {
    return commit({
      set,
      get,
      sessionId,
      url,
      isCurrent,
      reading: { kind: 'failed', reason: 'unreadable' },
    });
  }
  const reading = await readFigmaFrameInBrowser({ sessionId, workspaceId, url, isCurrent });
  return commit({ set, get, sessionId, url, isCurrent, reading });
};

export const readFigmaFrame = ({ set, get }: SliceDeps) => {
  return async ({ sessionId, url, isRetry = false }: Params): Promise<FigmaRead | null> => {
    const current = get().figmaReads[sessionId];
    if (current?.url === url) {
      if (current.phase === 'reading') {
        return figmaReadRequests.inflight.get(sessionId) ?? current;
      }
      if (!isRetry) {
        return current;
      }
    }
    const claimed = figmaReadRequests.latest.claim({ key: sessionId });
    setFigmaRead({ set, sessionId, read: { phase: 'reading', url } });
    const pending = run({ set, get, sessionId, url, isCurrent: claimed.isCurrent });
    figmaReadRequests.inflight.set(sessionId, pending);
    try {
      const result = await pending;
      if (
        isRetry &&
        result?.phase === 'ready' &&
        current?.url === url &&
        current.phase === 'blocked'
      ) {
        await deliverFigmaFrameToLead({ get, sessionId, url });
      }
      return result;
    } finally {
      if (figmaReadRequests.inflight.get(sessionId) === pending) {
        figmaReadRequests.inflight.delete(sessionId);
      }
    }
  };
};
