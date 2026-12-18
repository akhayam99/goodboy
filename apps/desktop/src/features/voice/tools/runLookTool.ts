import type { HandleTable } from '@goodboy/core/voice';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { useThemeStore } from '../../../shared/lib/theme';
import type { AppStore } from '../../../store/store';
import type { PullRequestRef, ResolvedValue } from '../../commands/resolvedArgs';
import type { RawArgs } from '../../commands/rawArgs';
import { focusedFieldOf } from './focusedFieldOf';
import type { CalendarLookRange } from './look/calendarRangeOf';
import { lookBoard } from './look/lookBoard';
import { lookCalendar } from './look/lookCalendar';
import { lookPullRequest } from './look/lookPullRequest';
import { lookScreen } from './look/lookScreen';
import { lookSession } from './look/lookSession';
import { lookSessions, type SessionsFilter } from './look/lookSessions';
import { lookSettings } from './look/lookSettings';
import { lookTasks } from './look/lookTasks';

type Params = {
  readonly tool: string;
  readonly args: RawArgs;
  readonly state: AppStore;
  readonly handles: HandleTable<ResolvedValue>;
  readonly workspaceId: WorkspaceId | null;
  readonly now: number;
};

export type LookRun =
  | { readonly isOk: true; readonly data: unknown }
  | { readonly isOk: false; readonly reason: string };

type KindParams = {
  readonly args: RawArgs;
  readonly name: string;
  readonly handles: HandleTable<ResolvedValue>;
  readonly kind: string;
};

type TextParams = {
  readonly args: RawArgs;
  readonly name: string;
};

const NOT_YET = "That read isn't available yet.";

const handleValueOf = ({ args, name, handles, kind }: KindParams): ResolvedValue | null => {
  const raw = args[name];
  if (typeof raw !== 'object' || !('handle' in raw)) {
    return null;
  }
  const entry = handles.entryOf({ handle: raw.handle });
  return entry !== null && entry.kind === kind ? entry.value : null;
};

const argTextOf = ({ args, name }: TextParams): string | undefined => {
  const raw = args[name];
  return typeof raw === 'string' ? raw : undefined;
};

type ValueParams = {
  readonly value: ResolvedValue | null;
};

const pullRequestArgOf = ({ value }: ValueParams): PullRequestRef | null =>
  typeof value === 'object' && value !== null ? value : null;

const STAGES: ReadonlyArray<SessionsFilter> = ['needsYou', 'running', 'review', 'building', 'done'];
const RANGES: ReadonlyArray<CalendarLookRange> = ['today', 'tomorrow', 'week'];

export const runLookTool = ({ tool, args, state, handles, workspaceId, now }: Params): LookRun => {
  const base = { state, handles };
  if (tool === 'look.screen') {
    return { isOk: true, data: lookScreen({ ...base, focusedField: focusedFieldOf() }) };
  }
  if (tool === 'look.sessions') {
    const stage = STAGES.find((candidate) => candidate === argTextOf({ args, name: 'stage' }));
    const project = argTextOf({ args, name: 'project' });
    return {
      isOk: true,
      data: lookSessions({
        ...base,
        now,
        ...(stage === undefined ? {} : { stage }),
        ...(project === undefined ? {} : { project }),
      }),
    };
  }
  if (tool === 'look.session') {
    const raw = args.session;
    const value = handleValueOf({ args, name: 'session', handles, kind: 'session' });
    if (raw !== undefined && typeof value !== 'string') {
      return { isOk: false, reason: "That handle isn't a session." };
    }
    return {
      isOk: true,
      data: lookSession({
        ...base,
        now,
        sessionId: typeof value === 'string' ? brandId<SessionId>({ value }) : null,
      }),
    };
  }
  if (tool === 'look.pullRequest') {
    const value = handleValueOf({ args, name: 'pullRequest', handles, kind: 'pullRequest' });
    const pullRequest = pullRequestArgOf({ value });
    return pullRequest === null
      ? { isOk: false, reason: "That handle isn't a pull request." }
      : { isOk: true, data: lookPullRequest({ ...base, now, pullRequest }) };
  }
  if (tool === 'look.board') {
    return { isOk: true, data: lookBoard({ ...base, now }) };
  }
  if (tool === 'look.tasks') {
    return { isOk: true, data: lookTasks({ ...base, now }) };
  }
  if (tool === 'look.calendar') {
    const range = RANGES.find((candidate) => candidate === argTextOf({ args, name: 'range' }));
    return {
      isOk: true,
      data: lookCalendar({
        state,
        now,
        ...(range === undefined ? {} : { range }),
      }),
    };
  }
  if (tool === 'look.settings') {
    return {
      isOk: true,
      data: lookSettings({
        theme: useThemeStore.getState().preference,
        state,
        workspaceId,
      }),
    };
  }
  return { isOk: false, reason: NOT_YET };
};
