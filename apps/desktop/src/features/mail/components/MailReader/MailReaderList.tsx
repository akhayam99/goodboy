import { DrawerBackLink, InteractiveRow, ScrollFade, appScrollIntoView } from '@goodboy/ui';
import { useLayoutEffect, useRef } from 'react';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import { MailUnreadDot } from '../MailUnreadDot';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly label: string;
  readonly entries: ReadonlyArray<MailEntry>;
  readonly openKey: string;
  readonly onOpen: MailOpen;
  readonly onBack: () => void;
};

export const MailReaderList = ({ label, entries, openKey, onOpen, onBack }: Props) => {
  const openRef = useRef<HTMLLIElement>(null);

  useLayoutEffect(() => {
    appScrollIntoView({ element: openRef.current, block: 'nearest' });
  }, [openKey]);

  return (
    <div className="flex min-h-0 w-78 shrink-0 flex-col gap-tight border-r border-border-soft px-3 @max-[720px]:hidden">
      <div className="flex h-12 min-w-0 items-center justify-between gap-default pr-3">
        <DrawerBackLink back={{ label: 'Mail', onBack }} />
        <span className="truncate pt-tight text-meta tabular-nums text-faint-foreground">
          {label}
        </span>
      </div>
      <ScrollFade className="min-h-0 flex-1">
        <ul className="flex min-w-0 flex-col gap-0.5">
          {entries.map((entry) => {
            const isOpen = entry.key === openKey;
            return (
              <li key={entry.key} ref={isOpen ? openRef : null} className="flex min-w-0 flex-col">
                <InteractiveRow
                  label={`Open ${entry.title}: ${entry.subject}`}
                  isSelected={isOpen}
                  onOpen={() => onOpen({ entry })}
                  className="flex h-14 min-w-0 items-center gap-tight px-3"
                >
                  <MailUnreadDot isUnread={entry.row.isUnread} />
                  <MailAvatar face={entry.face} size="xl" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-ui text-foreground">{entry.title}</span>
                    <span className="truncate text-meta text-muted-foreground">
                      {entry.row.turn === 'yours'
                        ? entry.subject
                        : (entry.fact?.big ?? entry.subject)}
                    </span>
                  </span>
                  <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
                    {entry.age}
                  </span>
                </InteractiveRow>
              </li>
            );
          })}
        </ul>
      </ScrollFade>
    </div>
  );
};
