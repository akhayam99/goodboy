import { IconButton, InteractiveRow } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { Check } from '@goodboy/ui/icons';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import type { MailOpen } from '../mailOpenTypes';
import { MailTrack } from './MailTrack';

type Props = {
  readonly entry: MailEntry;
  readonly isCursor: boolean;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
};

export const MailKnowCard = ({ entry, isCursor, actions, onOpen }: Props) => {
  const big = entry.fact?.big ?? entry.subject;
  const host = entry.row.sender.name === '' ? entry.row.sender.address : entry.row.sender.name;
  const said = entry.fact === null ? entry.line : entry.fact.small;
  const small = said === entry.title ? `Invite from ${host}` : said;
  const step = entry.fact?.step ?? null;
  const { pressedKey, press } = usePressed();
  return (
    <li data-mail-row={entry.key} className="flex min-w-0 flex-col">
      <InteractiveRow
        label={`Open ${entry.title}: ${big}`}
        isSelected={isCursor}
        onOpen={() => onOpen({ entry })}
        radius="lg"
        frameClassName="bg-subtle"
        className="flex h-32 min-w-0 flex-col justify-between p-default"
      >
        <span className="flex min-w-0 items-center gap-tight">
          <MailAvatar face={entry.face} size="lg" />
          <span className="min-w-0 flex-1 truncate text-ui text-foreground">{entry.title}</span>
          <IconButton
            icon={Check}
            label="Done"
            busy={pressedKey === 'done'}
            onClick={() => void press({ key: 'done', task: () => actions.done({ entry }) })}
          />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-title tabular-nums text-foreground">{big}</span>
          <span className="truncate text-meta text-muted-foreground">{small}</span>
          {step === null ? null : (
            <span className="flex flex-col pt-tight">
              <MailTrack step={step} />
            </span>
          )}
        </span>
      </InteractiveRow>
    </li>
  );
};
