import { Notice } from '@goodboy/ui';

type Props = {
  readonly hasConflicts: boolean;
  readonly error: string | null;
};

export const MrNotices = ({ hasConflicts, error }: Props) => (
  <>
    {hasConflicts ? (
      <Notice
        tone="warning"
        placement="inline"
        title="This merge request has conflicts"
        body="Resolve them before merging."
      />
    ) : null}
    {error === null ? null : (
      <Notice
        tone="warning"
        placement="inline"
        title="Couldn't refresh this merge request"
        body={error}
      />
    )}
  </>
);
