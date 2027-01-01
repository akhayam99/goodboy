import { Button } from '@goodboy/ui';
import type { useWorkflowEditor } from '../../WorkflowsPanel/useWorkflowEditor';
import { EditorMenu } from './EditorMenu';

type Props = {
  readonly editor: ReturnType<typeof useWorkflowEditor>;
  readonly onStartRun: () => void;
};

type ReasonParams = Pick<Props, 'editor'>;

const startReasonOf = ({ editor }: ReasonParams): string | undefined => {
  if (editor.isGenerating) {
    return 'Wait for the steps to be drafted';
  }
  return editor.saveStatus === 'saved' ? undefined : 'Wait until the workflow is saved';
};

export const EditorActions = ({ editor, onStartRun }: Props) => {
  const startReason = startReasonOf({ editor });
  return (
    <>
      <Button
        size="sm"
        disabled={startReason !== undefined}
        title={startReason}
        onClick={onStartRun}
      >
        Start a run
      </Button>
      <EditorMenu
        isDirty={editor.isDirty}
        isDisabled={editor.isGenerating}
        onDuplicate={() => editor.duplicate({})}
        onUndo={editor.undoSinceOpened}
        onDelete={editor.remove}
      />
    </>
  );
};
