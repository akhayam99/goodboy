import { Button, FOCUS_RING, ICON_SIZE, ScrollFade, cn } from '@goodboy/ui';
import { ArrowLeft } from '@goodboy/ui/icons';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly label: string;
  readonly entries: ReadonlyArray<MailEntry>;
  readonly openKey: string;
  readonly onOpen: MailOpen;
  readonly onBack: () => void;
};

export const MailReaderList = ({ label, entries, openKey, onOpen, onBack }: Props) => (
  <div className="flex min-h-0 w-78 shrink-0 flex-col gap-tight border-r border-border-soft px-3 pt-tight @max-[720px]:hidden">
    <div className="flex h-8 min-w-0 items-center justify-between gap-default px-3">
      <Button variant="quiet" size="xs" isFlush aria-label="Back to Mail" onClick={onBack}>
        <ArrowLeft size={ICON_SIZE.control} aria-hidden />
        Mail
      </Button>
      <span className="truncate text-meta tabular-nums text-faint-foreground">{label}</span>
    </div>
    <ScrollFade className="min-h-0 flex-1">
      <ul className="flex min-w-0 flex-col gap-0.5">
        {entries.map((entry) => {
          const isOpen = entry.key === openKey;
          return (
            <li key={entry.key} className="flex min-w-0">
              <button
                type="button"
                aria-current={isOpen ? 'true' : undefined}
                onClick={() => onOpen({ entry })}
                className={cn(
                  'flex h-14 w-full min-w-0 items-center gap-tight rounded-md px-3 text-left hover:bg-hover',
                  isOpen && 'bg-selected',
                  FOCUS_RING,
                )}
              >
                <MailAvatar face={entry.face} size="xl" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-ui text-foreground">{entry.title}</span>
                  <span className="truncate text-meta text-muted-foreground">
                    {entry.fact?.big ?? entry.subject}
                  </span>
                </span>
                <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
                  {entry.age}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </ScrollFade>
  </div>
);
