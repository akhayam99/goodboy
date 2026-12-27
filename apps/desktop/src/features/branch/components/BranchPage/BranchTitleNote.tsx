import { Button, Notice } from '@goodboy/ui';
import type { PullRequestTitleEdit } from '../../hooks/usePullRequestTitleEdit';

type Props = {
  readonly edit: PullRequestTitleEdit;
};

export const BranchTitleNote = ({ edit }: Props) => {
  if (edit.error !== null) {
    return (
      <Notice
        tone="danger"
        placement="inline"
        role="alert"
        title="Couldn't save the title"
        body={edit.error}
        actions={
          <Button size="sm" variant="secondary" onClick={edit.save} isBusy={edit.isBusy}>
            Retry
          </Button>
        }
      />
    );
  }
  return edit.isEditing ? (
    <span className="text-meta text-muted-foreground">Enter saves, Esc cancels</span>
  ) : null;
};
