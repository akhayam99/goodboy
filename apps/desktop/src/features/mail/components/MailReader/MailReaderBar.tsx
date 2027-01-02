import { useContext } from 'react';
import { DrawerBackLink, IconButton } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { StageCellCloseContext } from '../../../../shared/navigation/StageCellCloseContext';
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
  readonly onBack: () => void;
};

export const MailReaderBar = ({ entry, actions, onOpen, onBack }: Props) => {
  const closeCell = useContext(StageCellCloseContext);
  const { pressedKey, press } = usePressed();
  return (
    <div className="flex h-12 shrink-0 items-center gap-0.5 pr-default">
      <div className="hidden min-w-0 @max-[720px]:flex">
        <DrawerBackLink back={{ label: NAMES.mail, onBack }} />
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-0.5">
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
        {closeCell}
      </div>
    </div>
  );
};
