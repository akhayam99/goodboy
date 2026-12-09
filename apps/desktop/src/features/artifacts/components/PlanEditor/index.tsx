import { Button, Notice, Textarea, useEscapeLayer } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import type { PlanEditorModel } from './usePlanEditor';

type Props = {
  readonly editor: PlanEditorModel;
  readonly title: string;
};

export const PlanEditor = ({ editor, title }: Props) => {
  useEscapeLayer(editor.escape, editor.isEditing);
  if (!editor.isEditing) {
    return null;
  }
  const { conflict, error } = editor;

  return (
    <div data-testid="plan-editor" className="flex min-w-0 flex-col gap-default">
      {conflict === null ? null : (
        <Notice
          tone="warning"
          placement="inline"
          role="alert"
          title={`The planner wrote v${conflict.revision} meanwhile`}
          body="Your text is still in the editor."
          actions={
            <span className="flex items-center gap-2">
              <Button variant="secondary" size="xs" onClick={() => void editor.copyDraft()}>
                Copy your text
              </Button>
              <Button
                {...actionButtonLookOf({ verb: 'discard', variant: 'ghost' })}
                size="xs"
                onClick={editor.discard}
              >
                Discard
              </Button>
            </span>
          }
        />
      )}
      {error === null ? null : (
        <span role="alert" className="text-meta text-danger">
          {error}
        </span>
      )}
      <Textarea
        autoFocus
        aria-label={`Edit ${title}`}
        value={editor.draft}
        onChange={(event) => editor.change({ text: event.target.value })}
        className="w-full font-mono text-body"
        autoGrow
        minRows={12}
        maxRows={80}
      />
      <p className="text-meta text-faint-foreground">Markdown. The first line is the plan title.</p>
    </div>
  );
};
