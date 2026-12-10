import { RotateCcw } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectSessionDraft } from '../../../../store/slices/sessionDraft/selectSessionDraft';
import { START_KIND_COPY } from '../../startKind/startKindCopy';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const ResetDraftButton = ({ workspaceId }: Props) => {
  const isShown = useAppStore((state) => {
    const draft = selectSessionDraft({ state, workspaceId });
    return (
      !draft.isStarting &&
      (draft.workflowGoal.trim() !== '' ||
        draft.pickedIssues.length > 0 ||
        draft.workflowId !== null ||
        draft.guidance !== null)
    );
  });
  const resetSessionDraft = useAppStore((state) => state.resetSessionDraft);
  if (!isShown) {
    return null;
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      className="gap-tight"
      onClick={() => resetSessionDraft({ workspaceId })}
    >
      <RotateCcw size={ICON_SIZE.row} aria-hidden />
      {START_KIND_COPY.reset}
    </Button>
  );
};
