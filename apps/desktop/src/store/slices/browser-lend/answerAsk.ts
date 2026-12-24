import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import type { AnswerAskParams, LendOutcome } from './types';
import { withLend } from './withLend';

export const answerAsk = ({ set, get }: SliceDeps) => {
  return async ({ tabId, sessionId, askId, isAllowed }: AnswerAskParams): Promise<LendOutcome> => {
    const pressKey = browserLendWrites.askKey({ askId });
    if (get().browserLends[sessionId]?.[tabId]?.ask?.id !== askId) {
      return { kind: 'stale' };
    }
    if (!browserLendWrites.beginPress({ key: pressKey })) {
      return { kind: 'stale' };
    }
    try {
      await invokeCommand<null>('browser_act_answer', {
        args: { tabId, sessionId, askId, isAllowed },
      });
      const before = get().browserLends[sessionId]?.[tabId];
      if (before === undefined || before.ask?.id !== askId) {
        return { kind: 'stale' };
      }
      set((state) => {
        const current = state.browserLends[sessionId]?.[tabId];
        if (current === undefined || current.ask?.id !== askId) {
          return state;
        }
        return {
          browserLends: withLend({ lends: state.browserLends, lend: { ...current, ask: null } }),
        };
      });
      return { kind: 'done' };
    } catch (error) {
      return get().browserLends[sessionId]?.[tabId]?.ask?.id === askId
        ? { kind: 'refused', error }
        : { kind: 'stale' };
    } finally {
      browserLendWrites.endPress({ key: pressKey });
    }
  };
};
