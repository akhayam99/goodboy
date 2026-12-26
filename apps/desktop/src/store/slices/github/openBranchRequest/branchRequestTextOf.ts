import { pullRequestOfResult } from '@goodboy/core/auto';
import type { MountId, SessionId } from '@goodboy/types';
import { leadAsksOf } from '../../../runtime/auto/asks/leadAsksOf';
import type { AppState } from '../../../types';
import { scribeKeyOf } from '../../scribe/scribeKeyOf';

export type BranchRequestText = {
  readonly source: 'lead' | 'scribe' | 'given';
  readonly askId: string | null;
  readonly title: string;
  readonly body: string;
  readonly isDraft: boolean;
  readonly base: string | null;
};

type Params = {
  readonly state: Pick<AppState, 'autoTreeViews' | 'scribeWork'>;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

const leadTextOf = ({ state, sessionId, mountId }: Params): BranchRequestText | null => {
  for (const view of state.autoTreeViews[sessionId] ?? []) {
    const ask = leadAsksOf({ view }).find(
      (candidate) => candidate.kind === 'pull_request' && candidate.subject === mountId,
    );
    const delegation = view.delegations.find((candidate) => candidate.id === ask?.delegationId);
    const record =
      delegation === undefined ? null : pullRequestOfResult({ result: delegation.result });
    if (ask === undefined || record === null || record.title === null) {
      continue;
    }
    return {
      source: 'lead',
      askId: ask.id,
      title: record.title,
      body: record.body ?? '',
      isDraft: false,
      base: null,
    };
  }
  return null;
};

const scribeTextOf = ({ state, mountId }: Params): BranchRequestText | null => {
  const work = state.scribeWork[scribeKeyOf({ mountId, kind: 'pr' })];
  if (work === undefined || work.task.kind !== 'pr' || work.status !== 'ready') {
    return null;
  }
  const title = work.output?.prTitle ?? null;
  if (title === null || title.trim() === '') {
    return null;
  }
  return {
    source: 'scribe',
    askId: null,
    title,
    body: work.output?.prBody ?? '',
    isDraft: work.task.isDraft,
    base: work.task.base,
  };
};

export const branchRequestTextOf = ({
  state,
  sessionId,
  mountId,
}: Params): BranchRequestText | null =>
  leadTextOf({ state, sessionId, mountId }) ?? scribeTextOf({ state, sessionId, mountId });
