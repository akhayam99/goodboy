import { OverflowMenu, type MenuEntry } from '@goodboy/ui';
import { Check, Clock, EyeOff, ShieldCheck } from '@goodboy/ui/icons';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailEntry } from '../../view/mailEntryTypes';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly entry: MailEntry;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
};

export const MailRowMore = ({ entry, actions, onOpen }: Props) => {
  const { address } = entry.row.sender;
  const entries: ReadonlyArray<MenuEntry> = [
    {
      kind: 'item',
      key: 'done',
      label: 'Done',
      icon: Check,
      hint: 'E',
      onSelect: () => actions.done({ entry }),
    },
    {
      kind: 'item',
      key: 'later',
      label: 'Tomorrow at 9:00',
      icon: Clock,
      onSelect: () => actions.later({ entry }),
    },
    { kind: 'separator', key: 'rule' },
    {
      kind: 'item',
      key: 'check',
      label: 'Check sender',
      icon: ShieldCheck,
      onSelect: () => onOpen({ entry, isChecking: true }),
    },
    {
      kind: 'item',
      key: 'hide',
      label: `Hide ${entry.row.sender.name === '' ? address : entry.row.sender.name}`,
      icon: EyeOff,
      onSelect: () => actions.hideSender({ address }),
    },
  ];
  return <OverflowMenu label={`More for ${entry.title}`} entries={entries} />;
};
