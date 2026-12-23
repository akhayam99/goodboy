import type { PullRequestStateKind, SessionStage, VoiceFocusRef } from '@goodboy/types';
import type { Tone } from '@goodboy/ui';
import type { AppStore } from '../../store/store';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { cachedStageInfoOf } from '../../store/slices/session-view/cachedStageInfoOf';
import { NAMES } from '../../shared/utils/names';
import { formatAge } from '../../shared/utils/time/formatAge';
import { pullRequestReadAt } from '../commands/answers/pullRequestReadAt';
import { trackerItemsOf } from '../commands/answers/trackerItemsOf';
import { trackerPrValueOf } from '../commands/answers/trackerPrValueOf';
import { activityOf } from '../commands/resolve/activityOf';
import { valueKeyOf } from '../commands/resolve/valueKeyOf';
import { STAGE_TONE } from '../session/session-stage';
import { pullRequestHolderOf } from './pullRequestHolderOf';
import { pullRequestRefOfId } from './watch/pullRequestRefOfId';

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

const STAGE_WORD: Readonly<Record<SessionStage, string>> = {
  attention: NAMES.needsYou,
  running: NAMES.running,
  review: NAMES.inReview,
  building: NAMES.building,
  done: NAMES.done,
};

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

type TrackedParams = {
  readonly ref: VoiceFocusRef;
  readonly state: AppStore;
};

const trackedAtOf = ({ ref, state }: TrackedParams): number | null => {
  const tracked = trackerItemsOf({ state }).find(({ record }) => {
    const value = trackerPrValueOf({ record });
    return value !== null && valueKeyOf({ value }) === ref.id;
  });
  return tracked === undefined ? null : activityOf({ iso: tracked.record.updatedAt });
};

export const refRowOf = ({ ref, state, now }: Params): RefRow => {
  if (ref.kind === 'session') {
    const session = sessionById(state.sessions, ref.id);
    if (session === undefined || session.deletedAt != null) {
      return NONE;
    }
    const { stage } = cachedStageInfoOf({ state, session });
    return {
      tone: STAGE_TONE[stage],
      word: STAGE_WORD[stage],
      age: ageOf({ at: session.updatedAt, now }),
    };
  }
  if (ref.kind === 'pullRequest') {
    const pullRequest = pullRequestRefOfId({ id: ref.id });
    const holder = pullRequest === null ? null : pullRequestHolderOf({ state, pullRequest });
    if (pullRequest === null || holder === null) {
      return { ...NONE, age: ageOf({ at: trackedAtOf({ ref, state }), now }) };
    }
    const kind = holder.isOneRepository
      ? pullRequestReadAt({
          state,
          sessionId: holder.sessionId,
          mountId: holder.mountId,
          number: pullRequest.number,
        })?.read.state
      : undefined;
    return {
      tone: kind === undefined ? null : PR_TONE[kind],
      word: kind === undefined ? '' : PR_WORD[kind],
      age: ageOf({ at: activityOf({ iso: holder.updatedAt }), now }),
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
