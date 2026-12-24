import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { SessionId } from '@goodboy/types';
import { nextStepOf } from '../../../commands/answers/nextStepOf';
import { pullRequestReadOf } from '../../../commands/answers/pullRequestReadOf';
import { spendOf } from '../../../commands/answers/spendOf';
import { workLinksOf } from '../../../commands/answers/workLinksOf';
import { cachedStageInfoOf } from '../../../../store/slices/session-view/cachedStageInfoOf';
import { leadEntries } from '../../../commands/resolve/entries/leadEntries';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { sessionMountViews } from '../../../../store/slices/project-mounts/mountRowModel';
import type { LookParams } from './lookParams';
import { pullRequestRefOf } from './pullRequestRefOf';
import { sessionRefOf } from './sessionRefOf';

type Params = LookParams & {
  readonly sessionId: SessionId | null;
};

export const lookSession = ({ state, handles, now, sessionId }: Params) => {
  const id = sessionId ?? state.currentSessionId;
  const session = id === null ? undefined : sessionById(state.sessions, id);
  if (session === undefined || session.deletedAt != null) {
    return { session: null };
  }
  const info = cachedStageInfoOf({ state, session });
  const read = pullRequestReadOf({ state, sessionId: session.id });
  const ref = pullRequestRefOf({ state, handles, sessionId: session.id });
  const task = workLinksOf({ state }).find((link) => link.session?.id === session.id)?.task ?? null;
  const spend = spendOf({ state, sessionId: session.id });
  return {
    session: sessionRefOf({ session, handles }),
    stage: info.stage,
    stageReason: info.reason,
    agents: (state.sessionPhaseRuns[session.id] ?? [])
      .filter((agent) => agent.deletedAt == null)
      .map((agent) => ({
        handle: handles.handleOf({ kind: 'agent', value: agent.id }),
        name: agent.name,
        role: state.agentKindOverride[agent.id] ?? agent.kind ?? 'agent',
        state: state.agentTurnState[agent.id]?.kind ?? 'idle',
      })),
    leads: leadEntries({ state, now })
      .filter((entry) => entry.sessionId === session.id)
      .map((entry) => ({
        handle: handles.handleOf({ kind: 'lead', value: entry.value }),
        state: entry.isLive === true ? 'working' : 'finished',
      })),
    branches: sessionMountViews({ state, sessionId: session.id }).map((view) => ({
      project: projectById(state.projects, view.projectId)?.name ?? view.mountName,
      branch: view.branch,
    })),
    scripts: Object.values(state.scriptRuns[session.id] ?? {})
      .filter((run) => run.status !== 'idle')
      .map((run) => ({
        name: run.name ?? 'script',
        state: run.status === 'pending' ? 'running' : run.status,
      })),
    cost: { spentUsd: spend.spent, limitUsd: spend.limit },
    task:
      task === null
        ? null
        : {
            title: untrustedBlock({ source: 'a task title', text: task.record.title }),
            identifier: task.record.identifier,
            state: task.record.stateLabel,
          },
    pullRequest:
      read === null
        ? null
        : {
            handle: ref?.handle ?? null,
            number: read.number,
            title: untrustedBlock({ source: 'a pull request title', text: read.title }),
            state: read.state,
            checks: read.checksState,
            checksLine: read.checksLine,
            review: read.reviewDecision ?? 'none',
          },
    nextStep: nextStepOf({
      read,
      isTaskOpen: task === null ? null : task.record.state !== 'done',
      hasSession: true,
    }),
  };
};
