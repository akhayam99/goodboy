import type { SessionId } from '@goodboy/types';
import { browserHost } from '../browserHost';
import { FIGMA_READ_BUDGETS } from './figmaReadBudgets';

type Params = {
  readonly sessionId: SessionId;
  readonly tabId: string;
};

export const figmaFramePictureOf = async ({ sessionId, tabId }: Params): Promise<string | null> => {
  try {
    const read = await browserHost.pick({ tabId, sessionId, op: 'read', round: 0 });
    if (read.doc === null) {
      return null;
    }
    const picture = await browserHost.elementSnapshot({
      tabId,
      sessionId,
      doc: read.doc,
      rect: FIGMA_READ_BUDGETS.bounds,
    });
    return picture === null || picture === '' ? null : picture;
  } catch {
    return null;
  }
};
