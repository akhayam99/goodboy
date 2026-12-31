import { useAppStore } from '../../../store';
import { INBOX_SOURCE_NAME } from '../../inbox/inboxSourceName';
import type { InboxProvider } from '../../inbox/types';
import { knownRecordOf } from '../../inbox/knownRecordOf';
import { taskAskKeyOf } from '../../voice/tasks/taskAskKeyOf';
import { taskAskOf } from '../../voice/tasks/taskAskOf';
import type { TaskAsk, TrackerRead } from '../../voice/tasks/types';
import { lookTask } from '../../voice/tools/look/untrusted/lookTask';
import { lookTasks } from '../../voice/tools/look/untrusted/lookTasks';
import { lookResultOf } from './lookResultOf';
import type { LookContext, LookNeed, LookResult, LookSource } from './threadLookTypes';

type TaskNeed = Extract<LookNeed, { readonly from: 'tasks' | 'task' }>;

type Params = {
  readonly need: TaskNeed;
  readonly context: LookContext;
};

type SourceParams = {
  readonly provider: InboxProvider;
  readonly read: LookSource['read'];
};

type TrackerParams = {
  readonly tracker: TrackerRead;
  readonly isHeldOnly: boolean;
  readonly isHeld: boolean;
};

const HELD_ONLY = 'Only what this computer already held was read. The trackers were not asked.';
const TASKS: LookSource = {
  key: 'tasks',
  label: 'your tasks',
  read: 'none',
  place: null,
  replaces: [],
};

const trackerSourceOf = ({ provider, read }: SourceParams): LookSource => ({
  key: `tracker:${provider}`,
  label: INBOX_SOURCE_NAME[provider],
  read,
  place: null,
  replaces: [],
});

const trackerReadOf = ({
  tracker: { failure, heldCount, hostCount },
  isHeldOnly,
  isHeld,
}: TrackerParams): LookSource['read'] => {
  if (isHeldOnly) {
    return isHeld ? 'part' : 'none';
  }
  if (failure !== null) {
    return heldCount > 0 || hostCount !== null ? 'part' : 'none';
  }
  return 'whole';
};

export const readTaskNeed = async ({
  need,
  context: { workspaceId, handles, labels, isClosed },
}: Params): Promise<LookResult> => {
  const { loadTaskFind, loadTaskRead } = useAppStore.getState();
  if (need.from === 'task') {
    const recordKey = String(handles.entryOf({ handle: need.id })?.value);
    if (!isClosed) {
      await loadTaskRead({ workspaceId, recordKey });
    }
    const state = useAppStore.getState();
    const record = knownRecordOf({ state, workspaceId, recordKey });
    const opened = lookTask({ state, workspaceId, recordKey, now: Date.now() });
    const { notRead, ...held } = opened;
    const isWhole = !isClosed && notRead === undefined;
    return lookResultOf({
      source: 'a task or an error of a tracker',
      read: isClosed ? held : opened,
      ...(isClosed && { note: HELD_ONLY }),
      sources: [
        {
          key: `task:${need.id}`,
          label: labels.get(need.id) ?? record?.identifier ?? 'a task',
          read: isWhole ? 'whole' : 'part',
          place: record === null ? null : { kind: 'task', recordKey, url: record.url },
          replaces: record === null ? [] : [`tracker:${record.provider}`],
        },
      ],
    });
  }
  const ask: TaskAsk = {
    ...taskAskOf({ args: { query: need.words, state: 'all' } }),
    ...(isClosed && { isHeldOnly: true }),
  };
  await loadTaskFind({ workspaceId, ask });
  const state = useAppStore.getState();
  const read = lookTasks({ state, workspaceId, handles, ask, now: Date.now() });
  [...(read.tasks ?? []), ...(read.nearest ?? [])].forEach(({ task, id }) => labels.set(task, id));
  const find = state.taskFinds[workspaceId]?.finds[taskAskKeyOf({ ask })];
  const asked = (find?.trackers ?? []).map((tracker) =>
    trackerSourceOf({
      provider: tracker.provider,
      read: trackerReadOf({
        tracker,
        isHeldOnly: isClosed,
        isHeld: state.trackerSources[workspaceId]?.[tracker.provider] !== undefined,
      }),
    }),
  );
  const holders = new Set((find?.rows ?? []).map(({ provider }) => provider));
  const held = [...holders].map((provider) =>
    trackerSourceOf({ provider, read: isClosed ? 'part' : 'whole' }),
  );
  const sources = asked.length > 0 ? asked : held;
  return lookResultOf({
    source: 'the task trackers',
    read,
    ...(isClosed && { note: HELD_ONLY }),
    sources: sources.length > 0 ? sources : [TASKS],
  });
};
