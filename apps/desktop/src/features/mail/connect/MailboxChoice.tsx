import { Button } from '@goodboy/ui';
import type { MailboxKind } from './mailboxKind';
import { MAILBOXES } from './mailboxes';

type PickParams = { readonly mailbox: MailboxKind };

type Props = {
  readonly isBesideMac: boolean;
  readonly onPick: (params: PickParams) => void;
};

const CHOICES: ReadonlyArray<Readonly<{ mailbox: MailboxKind; name: string }>> = [
  { mailbox: 'gmail', name: MAILBOXES.gmail.name },
  { mailbox: 'icloud', name: MAILBOXES.icloud.name },
  { mailbox: 'fastmail', name: MAILBOXES.fastmail.name },
  { mailbox: 'yahoo', name: MAILBOXES.yahoo.name },
  { mailbox: 'other', name: 'Other' },
];

export const MailboxChoice = ({ isBesideMac, onPick }: Props) => (
  <section aria-label="Connect one mailbox" className="flex min-w-0 flex-col gap-tight">
    <div className="flex min-w-0 flex-col gap-1">
      <h3 className="text-ui text-foreground">Connect one mailbox</h3>
      {isBesideMac ? (
        <p className="text-meta text-muted-foreground">Works with the Mail app closed.</p>
      ) : null}
    </div>
    <div className="flex min-w-0 flex-wrap gap-tight">
      {CHOICES.map(({ mailbox, name }) => (
        <Button key={mailbox} variant="secondary" onClick={() => onPick({ mailbox })}>
          {name}
        </Button>
      ))}
    </div>
  </section>
);
