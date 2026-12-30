import type { HandleTable } from '@goodboy/core/voice';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { selectDisplayedMount } from '../../../store/slices/project-mounts/selectors';
import type { AppStore } from '../../../store/store';
import { pullRequestAtOf } from '../../commands/answers/pullRequestAtOf';
import type { RawArgs } from '../../commands/rawArgs';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { taskAskOf } from '../tasks/taskAskOf';
import { agentHandleOf } from './agentHandleOf';
import { handleValueOf } from './handleValueOf';
import { loadPrivateLook } from './look/untrusted/loadPrivateLook';
import { PRIVATE_LOOKS } from './look/untrusted/PRIVATE_LOOKS';
import { diffKeyOf } from './look/untrusted/diffKeyOf';
import { MAIL_ARG_KIND } from './look/untrusted/mailArgKind';
import { untrustedCache } from './look/untrusted/untrustedCache';
import { warmDiff } from './look/untrusted/warmDiff';

type Params = {
  readonly tool: string;
  readonly args: RawArgs;
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
  readonly handles: HandleTable<ResolvedValue>;
  readonly now: number;
};

type NamedParams = Omit<Params, 'tool'>;

const pullRequestReadFor = ({ args, state, handles }: NamedParams): Promise<unknown> | null => {
  const value = handleValueOf({ args, name: 'pullRequest', handles, kind: 'pullRequest' });
  const found =
    typeof value === 'object' && value !== null
      ? pullRequestAtOf({ state, pullRequest: value })
      : null;
  return found === null
    ? null
    : state.loadPullRequestView({
        sessionId: found.sessionId,
        ...(found.mountId === null ? {} : { mountId: found.mountId }),
      });
};

const transcriptReadFor = ({ args, state, handles }: NamedParams): Promise<unknown> | null => {
  const value = agentHandleOf({ args, handles });
  const agent = Object.values(state.sessionPhaseRuns)
    .flatMap((agents) => agents ?? [])
    .find((candidate) => candidate.id === value);
  return agent === undefined || state.transcripts[agent.id] !== undefined
    ? null
    : state.loadAgentTranscript(agent.sessionId, agent.id, {
        isSelecting: false,
        isMarkingViewed: false,
      });
};

const diffReadFor = ({ args, state, handles, now }: NamedParams): Promise<unknown> | null => {
  const value = handleValueOf({ args, name: 'session', handles, kind: 'session' });
  const sessionId =
    typeof value === 'string' ? brandId<SessionId>({ value }) : state.currentSessionId;
  const mount = sessionId === null ? null : selectDisplayedMount({ state, sessionId });
  if (sessionId === null || mount === null) {
    return null;
  }
  const file = typeof args.file === 'string' ? args.file.trim() : '';
  const key = diffKeyOf({ sessionId, file });
  const isKnown =
    untrustedCache.get({ key, stamp: mount.worktreePath, now }) !== null ||
    untrustedCache.isLoading({ key });
  return isKnown
    ? null
    : warmDiff({
        key,
        worktreePath: mount.worktreePath,
        baseBranch: mount.baseBranch ?? null,
        file: file === '' ? null : file,
        now,
      });
};

const mailReadFor = ({
  args,
  state,
  workspaceId,
  handles,
}: NamedParams): Promise<unknown> | null => {
  const rowHash = handleValueOf({ args, name: 'mail', handles, kind: MAIL_ARG_KIND });
  return workspaceId === null || typeof rowHash !== 'string'
    ? null
    : state.loadMailLook({ workspaceId, rowHash });
};

const taskReadFor = ({
  args,
  state,
  workspaceId,
  handles,
}: NamedParams): Promise<unknown> | null => {
  const recordKey = handleValueOf({ args, name: 'task', handles, kind: 'record' });
  return workspaceId === null || typeof recordKey !== 'string'
    ? null
    : state.loadTaskRead({ workspaceId, recordKey });
};

export const warmNamedLook = ({ tool, ...params }: Params): Promise<unknown> | null => {
  if (tool === 'look.pullRequest') {
    return pullRequestReadFor(params);
  }
  if (tool === 'look.transcript') {
    return transcriptReadFor(params);
  }
  if (PRIVATE_LOOKS.has(tool)) {
    return loadPrivateLook({ tool, ...params });
  }
  if (tool === 'look.mail') {
    return mailReadFor(params);
  }
  if (tool === 'look.task') {
    return taskReadFor(params);
  }
  if (tool === 'look.tasks') {
    return params.workspaceId === null
      ? null
      : params.state.loadTaskFind({
          workspaceId: params.workspaceId,
          ask: taskAskOf({ args: params.args }),
        });
  }
  return tool === 'look.diff' ? diffReadFor(params) : null;
};
