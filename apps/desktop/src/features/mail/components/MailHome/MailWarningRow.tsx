import { Button, ICON_SIZE, Notice } from '@goodboy/ui';
import { ChevronRight, TriangleAlert } from '@goodboy/ui/icons';
import type { MailEntry } from '../../view/mailEntryTypes';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly entry: MailEntry;
  readonly onOpen: MailOpen;
};

export const MailWarningRow = ({ entry, onOpen }: Props) => (
  <Notice
    tone="danger"
    icon={TriangleAlert}
    placement="inline"
    title={`A mail says it is from ${entry.imitation?.of ?? entry.title}, and it isn't`}
    actions={
      <Button variant="quiet" onClick={() => onOpen({ entry })}>
        See why
        <ChevronRight size={ICON_SIZE.mark} aria-hidden />
      </Button>
    }
  />
);
