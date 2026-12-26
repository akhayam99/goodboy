import { useCallback } from 'react';
import type { SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { useToast } from '../../../../shared/components/Toast';
import type { AgentKind } from '../../../session/agent-kind';
import type { DiffLineTarget } from '../../components/DiffView/types';
import { askAgentPrompt } from './askAgentPrompt';
import { askTargetOf } from './askTargetOf';

type Params = {
  readonly sessionId: SessionId;
  readonly preferKind?: AgentKind;
};

export const useAskAgent = ({ sessionId, preferKind }: Params) => {
  const phaseRuns = useAppStore((s) => s.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY);
  const treeViews = useAppStore((s) => s.autoTreeViews[sessionId] ?? EMPTY_ARRAY);
  const selectedAgentId = useAppStore((s) => s.selectedAgentId[sessionId] ?? null);
  const setAgentDraft = useAppStore((s) => s.setAgentDraft);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const { showToast } = useToast();

  return useCallback(
    (target: DiffLineTarget): boolean => {
      const agent = askTargetOf({
        agents: phaseRuns,
        rootAgentIds: treeViews.map((view) => view.tree.rootAgentId),
        selectedAgentId,
        ...(preferKind !== undefined && { preferKind }),
      });
      if (agent === null) {
        showToast({
          kind: 'warning',
          message: 'No agent here yet. Press Start a run, then ask again.',
        });
        return false;
      }
      const prompt = askAgentPrompt(target);
      const existing = useAppStore.getState().agentDraft[agent.id] ?? '';
      setAgentDraft(agent.id, existing === '' ? prompt : `${existing}\n${prompt}`);
      openDrawer({ kind: 'transcript', sessionId, payload: { agentId: agent.id } });
      return true;
    },
    [
      phaseRuns,
      treeViews,
      preferKind,
      openDrawer,
      selectedAgentId,
      sessionId,
      setAgentDraft,
      showToast,
    ],
  );
};
