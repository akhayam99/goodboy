import type { SliceDeps } from '../../slice-types';
import { keepStep } from './keepStep';
import type { NoteOpenedParams } from './types';

export const noteOpened = ({ set, get }: SliceDeps) => {
  return ({ sessionId, agentId, tabId, generation, site, at }: NoteOpenedParams): Promise<void> =>
    keepStep({ set, get })({
      sessionId,
      agentId,
      step: {
        stepId: `open-${tabId}-${generation}`,
        runId: null,
        site,
        what: 'open',
        label: null,
        option: null,
        characters: null,
        lines: null,
        files: [],
        isSave: false,
        isAsAsked: false,
        outcome: 'done',
        reason: null,
        startedAt: at,
        at,
      },
    });
};
