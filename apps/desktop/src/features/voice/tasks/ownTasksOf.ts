import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { isOpenTrackerTask } from '../../commands/answers/isOpenTrackerTask';
import { attachInboxProjects } from '../../inbox/attachInboxProjects';
import { attachLinkedSession } from '../../inbox/attachLinkedSession';
import { isAssignedRecord } from '../../inbox/isForMeRecord';
import type { InboxProvider, InboxRecord } from '../../inbox/types';
import { askHost } from './hosts/askHost';
import { isDefaultList } from './isDefaultList';
import { isRecordInState } from './isRecordInState';
import { isRecordOfProject } from './isRecordOfProject';
import { KNOWS_MINE } from './KNOWS_MINE';
import { taskFitOf } from './taskFitOf';
import type { TaskAsk, TaskScope, TrackerRead } from './types';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly ask: TaskAsk;
  readonly scope: TaskScope;
  readonly provider: InboxProvider;
};

type OwnTasks = {
  readonly rows: ReadonlyArray<InboxRecord>;
  readonly pool: ReadonlyArray<InboxRecord>;
  readonly tracker: TrackerRead;
};

type RecordParams = {
  readonly record: InboxRecord;
};

type RecordsParams = {
  readonly records: ReadonlyArray<InboxRecord>;
};

const HOLDS_NO_PROJECT: ReadonlySet<InboxProvider> = new Set<InboxProvider>(['linear', 'jira']);
const PAGE: Readonly<Record<InboxProvider, number>> = {
  github: 50,
  gitlab: 50,
  linear: 50,
  jira: 50,
  sentry: 25,
  bitbucket: 50,
};

export const ownTasksOf = async ({
  state,
  workspaceId,
  ask,
  scope,
  provider,
}: Params): Promise<OwnTasks> => {
  const held = state.trackerSources[workspaceId]?.[provider];
  const isPlain = ask.phrases.length === 0 && ask.project.length === 0;
  const isMine = (ask.whose ?? (isPlain && KNOWS_MINE.has(provider) ? 'mine' : 'all')) === 'mine';
  const canTellProject =
    ask.project.length === 0 || (scope.hasNamedProject && !HOLDS_NO_PROJECT.has(provider));
  const isInProject = ({ record }: RecordParams): boolean =>
    isRecordOfProject({ record, stems: ask.project, projects: scope.allProjects });
  const inProjectOf = ({ records }: RecordsParams): ReadonlyArray<InboxRecord> => {
    const own = records.filter((record) => isInProject({ record }));
    return own.length > 0 || canTellProject ? own : records;
  };
  const pool = inProjectOf({
    records: (held?.records ?? []).filter((record) =>
      isRecordInState({ record, state: ask.state }),
    ),
  });
  const own = pool.filter((record) => !isMine || isAssignedRecord({ record }));
  const fits =
    ask.phrases.length === 0
      ? own.filter((record) => !isDefaultList({ ask }) || isOpenTrackerTask({ record }))
      : own.filter((record) => taskFitOf({ record, phrases: ask.phrases }).place !== null);
  const isWholeFeed = provider !== 'bitbucket' || scope.projects.length <= 1;
  const isScopeHeld =
    held !== undefined &&
    ask.state === 'open' &&
    isWholeFeed &&
    (isMine ? provider !== 'sentry' : !KNOWS_MINE.has(provider));
  const isAnswered =
    ask.phrases.length === 0
      ? isScopeHeld
      : fits.length > 0 && ask.state === 'open' && (ask.whose !== 'all' || isScopeHeld);
  const tracker: TrackerRead = {
    provider,
    heldCount: own.length,
    isHeldPartial: (held?.records.length ?? 0) >= PAGE[provider],
    isHeldMineOnly: !isMine && KNOWS_MINE.has(provider),
    isProjectUnread: !canTellProject && !fits.some((record) => isInProject({ record })),
    hostCount: null,
    isHostPartial: false,
    failure: null,
  };
  if (isMine && provider === 'bitbucket' && scope.bitbucket?.accountId == null) {
    return { rows: [], pool, tracker: { ...tracker, failure: 'no-person' } };
  }
  if (isAnswered || !scope.connected.includes(provider)) {
    return { rows: fits, pool, tracker };
  }
  const answer = await askHost({ scope, ask, isMine, provider });
  if (!answer.isOk) {
    return { rows: fits, pool, tracker: { ...tracker, failure: answer.failure } };
  }
  const heldByUrl = new Map((held?.records ?? []).map((record) => [record.url, record]));
  const fresh = attachInboxProjects({
    records: answer.read.records,
    projects: scope.allProjects,
    links: scope.links,
    gitlabHosts: scope.gitlabHost === null ? [] : [scope.gitlabHost],
  }).map((record) => {
    const known = record.url === '' ? undefined : heldByUrl.get(record.url);
    return attachLinkedSession({
      record:
        known === undefined
          ? record
          : { ...record, key: known.key, identifier: known.identifier, context: known.context },
      linked: scope.linked,
    });
  });
  const found = inProjectOf({ records: fresh });
  const freshKeys = new Set(fresh.map(({ key }) => key));
  const rows = [...fits.filter(({ key }) => !freshKeys.has(key)), ...found];
  return {
    rows,
    pool,
    tracker: {
      ...tracker,
      isProjectUnread: !canTellProject && !rows.some((record) => isInProject({ record })),
      hostCount: found.length,
      isHostPartial: answer.read.isPartial,
      failure: answer.read.unread,
    },
  };
};
