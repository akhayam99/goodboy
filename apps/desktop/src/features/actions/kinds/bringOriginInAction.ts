import { ArrowDownToLine } from '@goodboy/ui/icons';
import { dirtyTreeSentence } from '../../../shared/lib/dirtyTreeCopy';
import type { ActionDefinition } from '../types';
import type { DiffFacts } from './diff';

export const BRING_ORIGIN_IN_ACTION: ActionDefinition<DiffFacts> = {
  id: 'diff.bringOriginIn',
  label: ({ facts }) =>
    (facts.onlyOnline?.length ?? 0) > 1 ? 'Add them under yours' : 'Add it under yours',
  icon: ArrowDownToLine,
  group: 'act',
  when: ({ facts }) =>
    facts.isDiverged &&
    (facts.onlyOnline?.length ?? 0) > 0 &&
    facts.pr !== 'merged' &&
    !facts.isRebasing &&
    facts.worktreePath !== null &&
    facts.isLeadPushing !== true,
  blockedReason: ({ facts }) =>
    facts.dirty > 0 ? dirtyTreeSentence({ count: facts.dirty }) : null,
  isBusy: ({ facts }) => facts.isRebaseRunning === true,
  slot: () => 'primary',
  pendingLabel: () => 'Adding their commits…',
  doneLabel: () => 'Their commits are under yours, and the branch is online.',
  run: async ({ facts, env }) => {
    const outcome = await env
      .getState()
      .bringOriginInAndPush({ sessionId: facts.sessionId, mountId: facts.mountId });
    return outcome === 'pushed' ? 'done' : 'unchanged';
  },
};
