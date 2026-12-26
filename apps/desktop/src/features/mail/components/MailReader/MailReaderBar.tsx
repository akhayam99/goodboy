import { IconButton } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { Check, Clock } from '@goodboy/ui/icons';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailRowMore } from '../MailHome/MailRowMore';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly entry: MailEntry;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
};

export const MailReaderBar = ({ entry, actions, onOpen }: Props) => {
  const { pressedKey, press } = usePressed();
  return (
    <div className="flex h-12 shrink-0 items-center justify-end gap-0.5 px-default">
      <IconButton
        icon={Check}
        label="Done"
        busy={pressedKey === 'done'}
        onClick={() => void press({ key: 'done', task: () => actions.done({ entry }) })}
      />
      <IconButton
        icon={Clock}
        label="Later"
        busy={pressedKey === 'later'}
        onClick={() => void press({ key: 'later', task: () => actions.later({ entry }) })}
      />
      <MailRowMore entry={entry} actions={actions} onOpen={onOpen} isLaterShown />
    </div>
  );
};
