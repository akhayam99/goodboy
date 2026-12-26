import type { ResultMergeAsk } from '@goodboy/core/auto';
import { listAutoDelegations, type AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { AgentVerbContext } from '../verbContext';
import { latestMergeOf } from './latestMergeOf';
import { runAutoMergeNoteOf } from './runAutoMergeNoteOf';
import type { RunMerge } from './runMergeOf';

export const MERGE_ASKED =
  'The user is asked once in the chat whether it merges when its checks pass. Wait for the answer.';

export const MERGE_SAID_NO = 'It does not merge by itself: the user said no for this pull request.';

const MERGE_SAID_YES = 'The user already said yes to the merge of this commit.';

export const MERGE_WAS_OFF =
  'It does not merge by itself: its auto-merge was turned off after the user said yes.';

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
  const delegations = await listAutoDelegations({ db: ctx.db, treeId: delegation.treeId });
  const before = latestMergeOf({
    delegations: delegations.filter((candidate) => candidate.id !== delegation.id),
    mountId,
    number,
  });
  if (before?.merge.state === 'declined') {
    return { note: MERGE_SAID_NO, ask: { state: 'declined', method, sha } };
  }
  if (before?.merge.state === 'off') {
    return { note: MERGE_WAS_OFF, ask: { state: 'off', method, sha } };
  }
  if (before?.merge.state === 'on' && before.merge.sha === sha) {
    return { note: MERGE_SAID_YES, ask: { state: 'on', method, sha } };
  }
  if (before?.merge.state === 'on') {
    try {
      if ((await ctx.ports.turnOffAutoMerge({ sessionId, mountId, number })) === 'was_off') {
        return { note: MERGE_WAS_OFF, ask: { state: 'off', method, sha } };
      }
    } catch (error) {
      return {
        note: `Its auto-merge for an older commit is still on: ${formatError(error)}`,
        ask: null,
      };
    }
  }
  if (isDraft) {
    return { note: IS_DRAFT, ask: null };
  }
  const refusal = ctx.ports.autoMergeRefusalOf({ sessionId, mountId });
  if (refusal !== null) {
    return { note: `It does not merge by itself: ${refusal}`, ask: null };
  }
  return { note: MERGE_ASKED, ask: { state: 'asked', method, sha } };
};
