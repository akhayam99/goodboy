import { Button, ICON_SIZE, Notice } from '@goodboy/ui';
import { ChevronRight, TriangleAlert } from '@goodboy/ui/icons';
import type { MailEntry } from '../../view/mailEntryTypes';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly entry: MailEntry;
  readonly onOpen: MailOpen;
};

export const MailWarningRow = ({ entry, onOpen }: Props) => {
  const of = entry.imitation?.of ?? entry.title;
  const title =
    entry.imitation?.reason === 'unsigned'
      ? `A mail says it is from ${of}, and it isn't signed by their host`
      : `A mail says it is from ${of}, and it isn't`;
  return (
    <Notice
      tone="danger"
      icon={TriangleAlert}
      placement="inline"
      title={title}
      actions={
        <Button variant="quiet" onClick={() => onOpen({ entry })}>
          See why
          <ChevronRight size={ICON_SIZE.mark} aria-hidden />
        </Button>
      }
    />
  );
};
