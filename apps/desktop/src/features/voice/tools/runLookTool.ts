import type { HandleTable } from '@goodboy/core/voice';
import { argTextOf } from './argTextOf';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { useThemeStore } from '../../../shared/lib/theme';
import type { AppStore } from '../../../store/store';
import type { PullRequestRef, ResolvedValue } from '../../commands/resolvedArgs';
import type { RawArgs } from '../../commands/rawArgs';
import { focusedFieldOf } from './focusedFieldOf';
import { agentHandleOf } from './agentHandleOf';
import { handleValueOf } from './handleValueOf';
import type { CalendarLookRange } from './look/calendarRangeOf';
import { lookBoard } from './look/lookBoard';
import { lookCalendar } from './look/lookCalendar';
import { lookGuide } from './look/lookGuide';
import { lookPullRequest } from './look/lookPullRequest';
import { lookScreen } from './look/lookScreen';
import { lookSession } from './look/lookSession';
import { lookSessions, type SessionsFilter } from './look/lookSessions';
import { lookPorts } from './look/lookPorts';
import { lookProjects } from './look/lookProjects';
import { lookSettings } from './look/lookSettings';
import { lookStorage } from './look/lookStorage';
import { lookTerminals } from './look/lookTerminals';
import { lookUsage } from './look/lookUsage';
import { lookWatches } from './look/lookWatches';
import { lookWorkflows } from './look/lookWorkflows';
import { lookCheckLog } from './look/untrusted/lookCheckLog';
import { lookDiff } from './look/untrusted/lookDiff';
import { lookMail } from './look/untrusted/lookMail';
import { lookMails } from './look/untrusted/lookMails';
import { MAIL_ARG_KIND } from './look/untrusted/mailArgKind';
import { lookPage } from './look/untrusted/lookPage';
import { lookTask } from './look/untrusted/lookTask';
import { lookTasks } from './look/untrusted/lookTasks';
import { lookTerminal } from './look/untrusted/lookTerminal';
import { lookTranscript } from './look/untrusted/lookTranscript';
import { lookKeyOf } from './look/untrusted/lookKeyOf';
import { phraseReadsOf } from './look/untrusted/phraseReadsOf';
import { PRIVATE_LOOKS } from './look/untrusted/PRIVATE_LOOKS';
import { taskAskOf } from '../tasks/taskAskOf';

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

const NOT_YET = "That read isn't available yet.";
const NOT_READ = "That can't be read right now. Say so, and ask to try again.";
const GUIDE_UNREAD = "The guide can't be read right now. Say so, and make nothing up.";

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
    return {
      isOk: true,
      data: lookTasks({ ...base, workspaceId, ask: taskAskOf({ args }), now }),
    };
  }
  if (tool === 'look.task') {
    const value = handleValueOf({ args, name: 'task', handles, kind: 'record' });
    return typeof value === 'string'
      ? { isOk: true, data: lookTask({ state, workspaceId, recordKey: value, now }) }
      : { isOk: false, reason: "That handle isn't a task." };
  }
  if (tool === 'look.watches') {
    return { isOk: true, data: lookWatches({ state, now, workspaceId }) };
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
  if (tool === 'look.checkLog') {
    const value = handleValueOf({ args, name: 'pullRequest', handles, kind: 'pullRequest' });
    const pullRequest = pullRequestArgOf({ value });
    if (pullRequest === null) {
      return { isOk: false, reason: "That handle isn't a pull request." };
    }
    const check = argTextOf({ args, name: 'check' });
    return {
      isOk: true,
      data: lookCheckLog({ state, pullRequest, ...(check === undefined ? {} : { check }) }),
    };
  }
  if (tool === 'look.terminal') {
    const value = handleValueOf({ args, name: 'terminalTab', handles, kind: 'terminalTab' });
    if (args.terminalTab !== undefined && typeof value !== 'string') {
      return { isOk: false, reason: "That handle isn't a terminal tab." };
    }
    return {
      isOk: true,
      data: lookTerminal({
        state,
        terminalId: typeof value === 'string' ? value : null,
        workspaceId,
      }),
    };
  }
  if (tool === 'look.terminals') {
    return { isOk: true, data: lookTerminals({ ...base, workspaceId }) };
  }
  if (tool === 'look.guide') {
    const data = lookGuide({ handles, query: argTextOf({ args, name: 'query' }) ?? '' });
    return data === null ? { isOk: false, reason: GUIDE_UNREAD } : { isOk: true, data };
  }
  if (tool === 'look.workflows') {
    return { isOk: true, data: lookWorkflows({ state, workspaceId }) };
  }
  if (tool === 'look.usage') {
    return { isOk: true, data: lookUsage({ state, now }) };
  }
  if (tool === 'look.storage') {
    return { isOk: true, data: lookStorage({ state, now }) };
  }
  if (tool === 'look.ports') {
    return { isOk: true, data: lookPorts(base) };
  }
  if (tool === 'look.projects') {
    return { isOk: true, data: lookProjects({ ...base, workspaceId }) };
  }
  if (tool === 'look.transcript') {
    const value = agentHandleOf({ args, handles });
    return {
      isOk: true,
      data: lookTranscript({ state, agentId: typeof value === 'string' ? value : null }),
    };
  }
  if (tool === 'look.mails') {
    const query = argTextOf({ args, name: 'query' }) ?? '';
    return { isOk: true, data: lookMails({ state, workspaceId, handles, query, now }) };
  }
  if (tool === 'look.mail') {
    const value = handleValueOf({ args, name: 'mail', handles, kind: MAIL_ARG_KIND });
    return typeof value === 'string'
      ? { isOk: true, data: lookMail({ state, workspaceId, rowHash: value }) }
      : { isOk: false, reason: "That handle isn't a mail." };
  }
  if (tool === 'look.page') {
    return { isOk: true, data: lookPage({ state, sessionId: state.currentSessionId, now }) };
  }
  if (tool === 'look.diff') {
    const value = handleValueOf({ args, name: 'session', handles, kind: 'session' });
    if (args.session !== undefined && typeof value !== 'string') {
      return { isOk: false, reason: "That handle isn't a session." };
    }
    const file = argTextOf({ args, name: 'file' });
    return {
      isOk: true,
      data: lookDiff({
        state,
        now,
        sessionId:
          typeof value === 'string' ? brandId<SessionId>({ value }) : state.currentSessionId,
        ...(file === undefined ? {} : { file }),
      }),
    };
  }
  if (PRIVATE_LOOKS.has(tool)) {
    const data = phraseReadsOf({ handles }).results.get(lookKeyOf({ tool, args }));
    return data === undefined ? { isOk: false, reason: NOT_READ } : { isOk: true, data };
  }
  return { isOk: false, reason: NOT_YET };
};
