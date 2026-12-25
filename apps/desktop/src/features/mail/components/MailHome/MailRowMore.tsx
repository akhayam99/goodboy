import { ObjectOverflowMenu } from '../../../actions/components/ObjectOverflowMenu';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailEntry } from '../../view/mailEntryTypes';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly entry: MailEntry;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
  readonly isLaterShown?: boolean;
};

const LATER_ROWS: ReadonlyArray<string> = ['mail.later'];

const NO_ROWS: ReadonlyArray<string> = [];

export const MailRowMore = ({ entry, actions, onOpen, isLaterShown = false }: Props) => {
  const { address, name } = entry.row.sender;
  return (
    <ObjectOverflowMenu
      label={`More for ${entry.title}`}
      omit={isLaterShown ? LATER_ROWS : NO_ROWS}
      target={{
        kind: 'mail',
        facts: {
          senderName: name === '' ? address : name,
          onLater: () => actions.later({ entry }),
          onCheckSender: () => onOpen({ entry, isChecking: true }),
          onHideSender: () => actions.hideSender({ address }),
        },
      }}
    />
  );
};
