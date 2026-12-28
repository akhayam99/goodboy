import { Button, ICON_SIZE } from '@goodboy/ui';
import { ShieldCheck, TriangleAlert } from '@goodboy/ui/icons';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';

type Props = {
  readonly entry: MailEntry;
  readonly isChecking: boolean;
  readonly isOtherAddress: boolean;
  readonly signedBy: string | null;
  readonly onCheck: () => void;
};

export const MailFrom = ({ entry, isChecking, isOtherAddress, signedBy, onCheck }: Props) => {
  const { sender } = entry.row;
  const isBad = entry.imitation !== null;
  const Icon = isBad ? TriangleAlert : ShieldCheck;
  const refusal =
    entry.imitation?.reason === 'unsigned' ? 'Not signed' : `Not ${entry.imitation?.of ?? ''}`;
  const idle = isBad ? refusal : 'Check sender';
  return (
    <div className="flex min-w-0 items-center gap-default">
      <MailAvatar face={entry.face} size="3xl" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-heading text-foreground">
          {sender.name === '' ? sender.address : sender.name}
        </span>
        <span className="flex min-w-0 flex-wrap gap-x-1 text-meta text-muted-foreground">
          <span className="min-w-0 truncate">{`${sender.address},`}</span>
          <span className="shrink-0">{entry.ago}</span>
        </span>
        {isOtherAddress ? (
          <span className="text-meta text-danger">Not the address you write to</span>
        ) : null}
        {signedBy === null ? null : (
          <span className="truncate text-meta text-faint-foreground">{`Signed by ${signedBy}`}</span>
        )}
      </div>
      <Button
        variant="secondary"
        {...(isBad && { intent: 'destructive' })}
        isBusy={isChecking}
        busyLabel="Checking"
        onClick={onCheck}
      >
        <Icon size={ICON_SIZE.control} aria-hidden />
        {idle}
      </Button>
    </div>
  );
};
