import type { HandleTable } from '@goodboy/core/voice';
import type { WorkspaceId } from '@goodboy/types';
import { countNoun } from '../../../../../shared/utils/countNoun';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import type { AppStore } from '../../../../../store/store';
import { SLACK_IS_IN_TEAM } from '../../../../commands/map/SLACK_IS_IN_TEAM';
import type { ResolvedValue } from '../../../../commands/resolvedArgs';
import { INBOX_SOURCE_NAME } from '../../../../inbox/inboxSourceName';
import type { InboxRecord } from '../../../../inbox/types';
import { taskAskKeyOf } from '../../../tasks/taskAskKeyOf';
import { TRACKER_FAILURE_TEXT } from '../../../tasks/TRACKER_FAILURE_TEXT';
import type { TaskAsk } from '../../../tasks/types';
import { heldCountTextOf } from '../../../tasks/heldCountTextOf';
import { trackerLineOf } from '../../../tasks/trackerLineOf';
import { notAvailableOf } from './notAvailableOf';
import { taskLineOf, type TaskLine } from './taskLineOf';
import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
  readonly handles: HandleTable<ResolvedValue>;
  readonly ask: TaskAsk;
  readonly now: number;
};

type LinesParams = {
  readonly records: ReadonlyArray<InboxRecord>;
};

export type TasksRead = UntrustedRead & {
  readonly tasks?: ReadonlyArray<TaskLine>;
  readonly total?: number;
  readonly nearest?: ReadonlyArray<TaskLine>;
  readonly searched?: ReadonlyArray<string>;
  readonly notSearched?: ReadonlyArray<string>;
  readonly alsoOpen?: ReadonlyArray<string>;
  readonly dataAge?: string;
};

const SOURCE = 'the task trackers';
const FRESH_MS = 30_000;
const NOT_READ = "The tasks aren't read yet. Ask again in a moment.";
const NO_TRACKER = 'No tracker is connected. Settings connects one.';
const SLACK = 'slack';

export const lookTasks = ({ state, workspaceId, handles, ask, now }: Params): TasksRead => {
  const find =
    workspaceId === null ? undefined : state.taskFinds[workspaceId]?.finds[taskAskKeyOf({ ask })];
  if (find === undefined || now - find.foundAt > FRESH_MS) {
    return notAvailableOf({ source: SOURCE, reason: NOT_READ });
  }
  if (!find.isTrackerThere && ask.tracker.toLowerCase().includes(SLACK)) {
    return notAvailableOf({ source: SOURCE, reason: SLACK_IS_IN_TEAM });
  }
  if (find.connected.length === 0) {
    return notAvailableOf({ source: SOURCE, reason: NO_TRACKER });
  }
  if (!find.isTrackerThere) {
    const names = find.connected.map((provider) => INBOX_SOURCE_NAME[provider]).join(', ');
    return notAvailableOf({
      source: SOURCE,
      reason: `${ask.tracker} isn't a tracker connected here. These are: ${names}.`,
    });
  }
  const linesOf = ({ records }: LinesParams): ReadonlyArray<TaskLine> =>
    records.map((record) => taskLineOf({ record, handles, now }));
  const { rows, total } = find;
  const searched = find.trackers
    .filter(
      ({ failure, heldCount, hostCount }) =>
        failure === null || heldCount > 0 || hostCount !== null,
    )
    .map((tracker) => trackerLineOf({ tracker, state: ask.state }));
  const notSearched = find.trackers.flatMap(({ provider, failure, hostCount }) =>
    failure === null
      ? []
      : [
          `${hostCount === null ? '' : 'A part of '}${INBOX_SOURCE_NAME[provider]}${hostCount === null ? ' itself' : ''}: ${TRACKER_FAILURE_TEXT[failure]}`,
        ],
  );
  const nothing =
    notSearched.length > 0 || find.trackers.some(({ isHostPartial }) => isHostPartial)
      ? 'Nothing fits in the part that was read.'
      : 'Nothing fits in what was searched.';
  const isSlackAsked = ask.phrases.some(({ said }) => said.includes(SLACK));
  const noRows = isSlackAsked ? `${nothing} ${SLACK_IS_IN_TEAM}` : nothing;
  return {
    text: rows.length === 0 ? noRows : '',
    source: SOURCE,
    isTruncated: total > rows.length,
    concluded: rows.length === 0 ? 'No task fits' : countNoun({ count: total, one: 'task' }),
    total,
    tasks: linesOf({ records: rows }),
    ...(find.nearest.length > 0 && { nearest: linesOf({ records: find.nearest }) }),
    ...(searched.length > 0 && { searched }),
    ...(notSearched.length > 0 && { notSearched }),
    ...(find.aside.length > 0 && {
      alsoOpen: find.aside.map(({ provider, count }) =>
        heldCountTextOf({ provider, count, state: 'open' }),
      ),
    }),
    ...(find.readAt !== null && { dataAge: formatAge({ from: find.readAt, now }) }),
  };
};
