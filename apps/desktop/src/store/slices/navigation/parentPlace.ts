import { resolveRootAgent } from '../../../features/session/agent-kind';
import type { AppState } from '../../types';
import { agentHomeFor } from './agentHomeFor';
import { sessionPlace } from './place';
import { placeBeforeDraft } from './placeBeforeDraft';
import { SESSION_TAB_LENSES } from './sessionTabLenses';
import type { Place } from './types';

type Params = {
  readonly state: AppState;
  readonly place: Place;
};

export const parentPlace = ({ state, place }: Params): Place | null => {
  if (place.at === 'home' || place.at === 'board') {
    return null;
  }
  if (place.at === 'session-draft') {
    return placeBeforeDraft({ state });
  }
  const { sessionId, view } = place;
  if (view.target?.kind === 'branch') {
    const { target } = view;
    if (target.tab === 'files' && target.focus?.path != null) {
      const isPlainFile = target.focus.kind === 'branch' && target.focus.threadId == null;
      return {
        ...place,
        view: {
          ...view,
          target: {
            ...target,
            focus: isPlainFile ? null : { ...target.focus, path: null },
          },
        },
      };
    }
    if (target.tab === 'files' && target.focus?.kind === 'commit') {
      return { ...place, view: { ...view, target: { ...target, tab: 'commits', focus: null } } };
    }
    return sessionPlace({ sessionId });
  }
  if (view.target?.kind === 'artifact') {
    return sessionPlace({ sessionId, lens: view.lens });
  }
  if (view.agentId !== null && view.target?.kind === 'thread' && view.lens === 'review') {
    return sessionPlace({ sessionId, lens: 'review' });
  }
  if (view.agentId !== null) {
    const agents = state.sessionPhaseRuns[sessionId] ?? [];
    const agent = agents.find((candidate) => candidate.id === view.agentId);
    const parentAgentId = agent?.parentAgentId ?? null;
    const isStep = agent?.workflowRunId != null && agent.stepId != null;
    const parent = agents.find((candidate) => candidate.id === parentAgentId);
    const isParentStepOfRun =
      parent?.workflowRunId != null &&
      parent.stepId != null &&
      parent.workflowRunId === agent?.workflowRunId;
    const home = agentHomeFor({ state, sessionId, agentId: view.agentId }) ?? view.lens;
    if (
      (!isStep || isParentStepOfRun) &&
      parentAgentId !== null &&
      parentAgentId !== view.agentId &&
      parent !== undefined
    ) {
      return sessionPlace({ sessionId, lens: home, agentId: parentAgentId });
    }
    const root = resolveRootAgent({ agents, agentId: view.agentId });
    const isRunHome = root?.workflowRunId != null && root.stepId != null;
    if (isRunHome || home === 'workflows') {
      return sessionPlace({ sessionId });
    }
    return sessionPlace({ sessionId, lens: home });
  }
  if (view.target?.kind === 'github-issue' || view.target?.kind === 'external-task') {
    return sessionPlace({ sessionId });
  }
  if (view.target !== null && view.target.kind !== 'diff' && view.target.kind !== 'thread') {
    return view.lens === 'workflows'
      ? sessionPlace({ sessionId })
      : { ...place, view: { ...view, target: null } };
  }
  if (view.target?.kind === 'diff' && view.target.focus !== null) {
    return { ...place, view: { ...view, target: { ...view.target, focus: null } } };
  }
  if (view.lens !== null && !SESSION_TAB_LENSES.has(view.lens)) {
    return sessionPlace({ sessionId });
  }
  return null;
};
