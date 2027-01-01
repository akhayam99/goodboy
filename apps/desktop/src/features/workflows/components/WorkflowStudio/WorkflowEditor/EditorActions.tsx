import { Button, Tooltip } from '@goodboy/ui';
import type { useWorkflowEditor } from '../../WorkflowsPanel/useWorkflowEditor';
import { EditorMenu } from './EditorMenu';
import { startReasonOf } from './startReasonOf';

type Props = {
  readonly editor: ReturnType<typeof useWorkflowEditor>;
  readonly onStartRun: () => void;
};

const OFF_LOOK = 'cursor-default bg-fill text-disabled-foreground hover:bg-fill';

export const EditorActions = ({ editor, onStartRun }: Props) => {
  const startReason = startReasonOf({
    form: editor.form,
    isGenerating: editor.isGenerating,
    saveStatus: editor.saveStatus,
  });
  const isOff = startReason !== null;
  return (
    <>
      <Tooltip content={startReason}>
        <Button
          size="sm"
          aria-disabled={isOff ? true : undefined}
          className={isOff ? OFF_LOOK : undefined}
          onClick={isOff ? undefined : onStartRun}
        >
          Start a run
        </Button>
      </Tooltip>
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
