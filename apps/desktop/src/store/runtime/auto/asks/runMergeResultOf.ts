import type { ResultMergeAsk } from '@goodboy/core/auto';
import { listAutoDelegations, type AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import type { AgentVerbContext } from '../verbContext';
import { latestMergeOf } from './latestMergeOf';
import { MERGE_ASKED, mergeMessageOf } from './mergeHold/mergeMessageOf';
import { placeOfDelegation } from './mergeHold/placeOfDelegation';
import { withMergeHeld } from './mergeHold/withMergeHeld';
import { runAutoMergeNoteOf } from './runAutoMergeNoteOf';
import type { RunMerge } from './runMergeOf';

const MERGE_SAID_YES = 'The user already said yes to the merge of this commit.';

const IS_DRAFT = 'It does not merge by itself: it is a draft.';

const NO_HEAD =
  'It does not merge by itself: the host did not report the head of this pull request.';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly merge: RunMerge;
  readonly delegation: AutoDelegation;
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly number: number;
  readonly sha: string | null;
  readonly isDraft: boolean;
};

export type RunMergeResult = Readonly<{
  note: string | null;
  ask: ResultMergeAsk | null;
}>;

export const runMergeResultOf = async ({
  ctx,
  merge,
  delegation,
  sessionId,
  mountId,
  number,
  sha,
  isDraft,
}: Params): Promise<RunMergeResult> => {
  if (merge.kind === 'off') {
    return { note: merge.note, ask: null };
  }
  if (sha === null) {
    return { note: NO_HEAD, ask: null };
  }
  const { method } = merge;
  if (merge.kind === 'on') {
    const note = await runAutoMergeNoteOf({ ctx, method, sessionId, mountId, number, sha });
    return { note, ask: null };
  }
  const { rule } = merge;
  const heldBack = await withMergeHeld<string | null>({
    ctx,
    place: placeOfDelegation({ delegation, sessionId, mountId }),
    sha,
    push: async () => null,
    isOnline: () => true,
    refused: ({ reason }) => reason,
  });
  if (heldBack !== null) {
    return { note: heldBack, ask: null };
  }
  const delegations = await listAutoDelegations({ db: ctx.db, treeId: delegation.treeId });
  const before = latestMergeOf({
    delegations: delegations.filter((candidate) => candidate.id !== delegation.id),
    mountId,
    number,
  })?.merge;
  if (before?.state === 'declined' || before?.state === 'off' || before?.state === 'turning_off') {
    return { note: mergeMessageOf({ state: before.state }), ask: { ...before, sha } };
  }
  if (before?.state === 'on' || before?.state === 'turning_on') {
    return { note: MERGE_SAID_YES, ask: before };
  }
  if (isDraft) {
    return { note: IS_DRAFT, ask: null };
  }
  const refusal = ctx.ports.autoMergeRefusalOf({ sessionId, mountId });
  if (refusal !== null) {
    return { note: `It does not merge by itself: ${refusal}`, ask: null };
  }
  return {
    note: MERGE_ASKED,
    ask: { state: 'asked', method, sha, ...(rule !== null && { rule }) },
  };
};
