import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { selectSessionDraft } from '../../../store/slices/sessionDraft/selectSessionDraft';
import type { SessionDraft } from '../../../store/slices/sessionDraft/state';
import { explainTaskOf } from '../FirstTask/explainTaskOf';

type Params = {
  readonly from: WorkspaceId | null;
  readonly to: WorkspaceId;
};

type BothParams = {
  readonly texts: ReadonlyArray<string>;
};

const bothOf = ({ texts }: BothParams): string =>
  [...new Set(texts.filter((text) => text.trim() !== ''))].join('\n\n');

export const carryTask = ({ from, to }: Params): void => {
  if (from === null || from === to) {
    return;
  }
  const { projects, hydrateSessionDraft, patchSessionDraft } = useAppStore.getState();
  hydrateSessionDraft({ workspaceId: to });
  const state = useAppStore.getState();
  const left = selectSessionDraft({ state, workspaceId: from });
  const here = selectSessionDraft({ state, workspaceId: to });
  const isExplain = projects.some(
    (project) => left.workflowGoal.trim() === explainTaskOf({ folderName: project.name }),
  );
  const own = isExplain ? left.heldGoal : left.workflowGoal;
  const heldLeft = isExplain ? '' : left.heldGoal;
  const hasOwnTask = here.workflowGoal.trim() !== '';
  const text: Partial<SessionDraft> = {
    workflowGoal: hasOwnTask ? here.workflowGoal : own,
    heldGoal: bothOf({ texts: [here.heldGoal, hasOwnTask ? own : '', heldLeft] }),
    agentPrompt: bothOf({ texts: [here.agentPrompt, left.agentPrompt] }),
    autoGoal: bothOf({ texts: [here.autoGoal, left.autoGoal] }),
  };
  if (Object.values(text).every((value) => value === '')) {
    return;
  }
  patchSessionDraft({
    workspaceId: to,
    patch: { ...text, outsideTexts: left.outsideTexts },
  });
};
