import type { PullRequestStateKind, VoiceFocusRef } from '@goodboy/types';
import type { Tone } from '@goodboy/ui';
import type { AppStore } from '../../store/store';
import { cachedStageInfoOf } from '../../store/slices/session-view/cachedStageInfoOf';
import { formatAge } from '../../shared/utils/time/formatAge';
import { pullRequestReadOf } from '../commands/answers/pullRequestReadOf';
import { trackerItemsOf } from '../commands/answers/trackerItemsOf';
import { entriesOf } from '../commands/resolve/entriesOf';
import { valueKeyOf } from '../commands/resolve/valueKeyOf';
import { STAGE_TONE } from '../session/session-stage';
import { stageWord } from '../workspace/components/SessionHoverCard/stageWord';

type Params = {
  readonly ref: VoiceFocusRef;
  readonly state: AppStore;
  readonly now: number;
};

export type RefRow = {
  readonly tone: Tone | null;
  readonly word: string;
  readonly age: string;
};

const NONE: RefRow = { tone: null, word: '', age: '' };

const PR_WORD: Readonly<Record<PullRequestStateKind, string>> = {
  draft: 'Draft',
  open: 'Open',
  approved: 'Approved',
  queued: 'Queued',
  merged: 'Merged',
  closed: 'Closed',
};

const PR_TONE: Readonly<Record<PullRequestStateKind, Tone>> = {
  draft: 'draft',
  open: 'info',
  approved: 'success',
  queued: 'info',
  merged: 'merged',
  closed: 'neutral',
};

type AgeParams = {
  readonly at: string | number | null;
  readonly now: number;
};

const ageOf = ({ at, now }: AgeParams): string =>
  at === null || at === 0 ? '' : formatAge({ from: at, now });

export const refRowOf = ({ ref, state, now }: Params): RefRow => {
  if (ref.kind === 'session') {
    const session = state.sessions.find(
      (candidate) => candidate.id === ref.id && candidate.deletedAt == null,
    );
    if (session === undefined) {
      return NONE;
    }
    const { stage } = cachedStageInfoOf({ state, session });
    return {
      tone: STAGE_TONE[stage],
      word: stageWord({ stage }),
      age: ageOf({ at: session.updatedAt, now }),
    };
  }
  if (ref.kind === 'pullRequest') {
    const entry = entriesOf({ kind: 'pullRequest', state, now, choices: [], agentId: null }).find(
      (candidate) => valueKeyOf({ value: candidate.value }) === ref.id,
    );
    if (entry === undefined) {
      return NONE;
    }
    const read =
      entry.sessionId === null ? null : pullRequestReadOf({ state, sessionId: entry.sessionId });
    const isSame = read !== null && ref.id.endsWith(`#${read.number}`);
    return {
      tone: isSame ? PR_TONE[read.state] : null,
      word: isSame ? PR_WORD[read.state] : '',
      age: ageOf({ at: entry.activityAt, now }),
    };
  }
  if (ref.kind === 'task') {
    const record = trackerItemsOf({ state }).find((item) => item.record.key === ref.id)?.record;
    if (record === undefined) {
      return NONE;
    }
    return { tone: null, word: record.stateLabel, age: ageOf({ at: record.updatedAt, now }) };
  }
  return NONE;
};
