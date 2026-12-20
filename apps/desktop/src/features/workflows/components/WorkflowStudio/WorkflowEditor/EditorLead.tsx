import type { useWorkflowEditor } from '../../WorkflowsPanel/useWorkflowEditor';
import { EditorTrail } from './EditorTrail';

type Props = {
  readonly editor: ReturnType<typeof useWorkflowEditor>;
  readonly isDisabled: boolean;
  readonly workspaceName: string;
  readonly onOpenWorkspace: () => void;
};

export const EditorLead = ({ editor, isDisabled, workspaceName, onOpenWorkspace }: Props) => (
  <div className="relative flex flex-col gap-default">
    <EditorTrail
      name={editor.form.name}
      workspaceName={workspaceName}
      onOpenWorkspace={onOpenWorkspace}
      saveStatus={editor.saveStatus}
      isSavedWorkflow={editor.isSavedWorkflow}
      isDirty={editor.isDirty}
      disabled={isDisabled}
      onBack={editor.isSavedWorkflow ? editor.close : editor.discard}
      onDuplicate={() => editor.duplicate({})}
      onUndo={editor.undoSinceOpened}
      onDelete={() => void editor.remove()}
    />
  </div>
);
