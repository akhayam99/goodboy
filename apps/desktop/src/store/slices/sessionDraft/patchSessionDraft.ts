import type { WorkspaceId } from '@goodboy/types';
import { mergeOutsideTexts } from '../../runtime/outsideText/mergeOutsideTexts';
import { outsideTextsOfIssues } from './outsideTextsOfIssues';
import { EMPTY_SESSION_DRAFT, type SessionDraft } from './state';
import { storedSessionDraftText } from './storedSessionDraftText';
import type { GetFn, SetFn } from './types';

export type PatchSessionDraftParams = {
  readonly workspaceId: WorkspaceId;
  readonly patch: Partial<SessionDraft>;
};

const TEXT_FIELDS: ReadonlyArray<'workflowGoal' | 'heldGoal' | 'agentPrompt' | 'autoGoal'> = [
  'workflowGoal',
  'heldGoal',
  'agentPrompt',
  'autoGoal',
];

type PatchedParams = {
  readonly draft: SessionDraft;
  readonly patch: Partial<SessionDraft>;
};

const patchedOf = ({ draft, patch }: PatchedParams): SessionDraft => {
  const next = { ...draft, ...patch };
  const hasText = TEXT_FIELDS.some((field) => next[field].trim() !== '');
  return {
    ...next,
    outsideTexts: hasText
      ? mergeOutsideTexts({
          texts: [
            ...draft.outsideTexts,
            ...(patch.outsideTexts ?? []),
            ...outsideTextsOfIssues({ issues: patch.pickedIssues ?? [] }),
          ],
        })
      : [],
  };
};

export const patchSessionDraft = (set: SetFn, get: GetFn) => {
  return ({ workspaceId, patch }: PatchSessionDraftParams): void => {
    set((state) => ({
      sessionDrafts: {
        ...state.sessionDrafts,
        [workspaceId]: patchedOf({
          draft: state.sessionDrafts[workspaceId] ?? EMPTY_SESSION_DRAFT,
          patch,
        }),
      },
    }));
    const written = get().sessionDrafts[workspaceId];
    if (
      written === undefined ||
      ![...TEXT_FIELDS, 'pickedIssues'].some((field) => field in patch)
    ) {
      return;
    }
    storedSessionDraftText.write({ workspaceId, text: written });
  };
};
