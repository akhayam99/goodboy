import { Button, Notice } from '@goodboy/ui';
import type { PullRequestHost } from '@goodboy/types';
import type { PullRequestTitleEdit } from '../../../hooks/usePullRequestTitleEdit';
import { requestNounLabel } from '../../../requestNounLabel';
import { PullRequestTitle } from '../PullRequestTitle';

type Props = {
  readonly title: string;
  readonly host: PullRequestHost;
  readonly edit: PullRequestTitleEdit;
};

export const PullRequestHeading = ({ title, host, edit }: Props) => (
  <div data-pr-heading="" className="flex min-w-0 flex-col gap-tight">
    <h2 className="flex min-w-0 text-title text-foreground">
      <PullRequestTitle title={title} edit={edit} noun={requestNounLabel({ host })} />
    </h2>
    {edit.isEditing ? (
      <span className="text-meta text-muted-foreground">Enter saves, Esc cancels</span>
    ) : null}
    {edit.error === null ? null : (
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
    )}
  </div>
);
