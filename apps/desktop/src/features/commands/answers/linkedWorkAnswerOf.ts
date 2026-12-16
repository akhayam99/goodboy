import { describeSessionStage } from '../../session/session-stage';
import { INBOX_SOURCE_NAME } from '../../inbox/inboxSourceName';
import { recordSessionId } from '../../inbox/recordSessionId';
import type { InboxRecord } from '../../inbox/types';
import { cachedStageInfoOf } from '../../../store/slices/session-view/cachedStageInfoOf';
import type { AppStore } from '../../../store/store';
import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { formatAge } from '../../../shared/utils/time/formatAge';
import type { Answer, AnswerFact, AnswerTarget } from '../answer';
import { answerOf } from './answerOf';
import { nextStepOf } from './nextStepOf';
import { prReadOf, type PullRequestRead } from './prReadOf';
import { pullRequestReadOf } from './pullRequestReadOf';
import { trackerRefreshOf } from './trackerRefreshOf';
import type { WorkLink } from './workLinksOf';

type Params = {
  readonly state: AppStore;
  readonly link: WorkLink;
  readonly now: number;
};

type RecordParams = {
  readonly record: InboxRecord;
};

type TargetParams = {
  readonly link: WorkLink;
};

const trackerPrReadOf = ({ record }: RecordParams): PullRequestRead | null =>
  record.payload.provider === 'github' && record.payload.kind === 'pr'
    ? prReadOf({ pr: record.payload.pr, runs: null, fetchedAt: null })
    : null;

const linkTargetOf = ({ link }: TargetParams): AnswerTarget => {
  if (link.session !== null) {
    return { kind: 'session', sessionId: link.session.id };
  }
  const linked =
    link.pullRequest === null ? null : recordSessionId({ record: link.pullRequest.record });
  return linked === null
    ? { kind: 'place', place: 'inbox' }
    : { kind: 'pullRequest', sessionId: linked };
};

export const linkedWorkAnswerOf = ({ state, link, now }: Params): Answer => {
  const { session, task, pullRequest } = link;
  const sessionRead = session === null ? null : pullRequestReadOf({ state, sessionId: session.id });
  const read =
    sessionRead ?? (pullRequest === null ? null : trackerPrReadOf({ record: pullRequest.record }));
  const stage =
    session === null ? null : describeSessionStage(cachedStageInfoOf({ state, session }));
  const stageLine =
    stage === null
      ? null
      : `${sentenceCase({ text: stage.label })}${stage.reason === '' ? '' : `: ${stage.reason}`}`;
  const title = task?.record.title ?? pullRequest?.record.title ?? session?.goal ?? '';
  const isTaskOpen = task === null ? null : task.record.state !== 'done';
  const prValue =
    read === null
      ? (pullRequest?.record.stateLabel ?? null)
      : `${read.facts[0]?.value ?? ''}, ${read.checksLine.toLowerCase()}`;
  const facts: ReadonlyArray<AnswerFact> = [
    ...(task === null
      ? []
      : [
          {
            label: INBOX_SOURCE_NAME[task.record.provider],
            value: `${task.record.identifier} · ${task.record.stateLabel}`,
          },
        ]),
    ...(prValue === null ? [] : [{ label: 'Pull request', value: prValue }]),
    { label: 'Next', value: nextStepOf({ read, isTaskOpen, hasSession: session !== null }) },
    ...(session === null ? [] : [{ label: 'Session', value: session.goal }]),
    {
      label: 'Last activity',
      value: formatAge({
        from: session?.updatedAt ?? task?.record.updatedAt ?? pullRequest?.record.updatedAt ?? '',
        now,
      }),
    },
  ];
  const fetched = [task?.fetchedAt, pullRequest?.fetchedAt, sessionRead?.fetchedAt ?? undefined];
  const times = fetched.flatMap((at) => (at === undefined ? [] : [at]));
  return answerOf({
    headline:
      stageLine ??
      `${title}: ${read === null ? (task?.record.stateLabel ?? '') : (read.facts[0]?.value ?? '')}`,
    now,
    facts,
    target: linkTargetOf({ link }),
    asOf: times.length === 0 ? null : Math.min(...times),
    refresh: trackerRefreshOf({
      state,
      sessionId: sessionRead === null || session === null ? null : session.id,
    }),
  });
};
