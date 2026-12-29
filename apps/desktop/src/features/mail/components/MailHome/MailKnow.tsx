import { Button } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailEntry } from '../../view/mailEntryTypes';
import { ZoneHead } from '../../../../shared/components/ZoneHead';
import type { MailOpen } from '../mailOpenTypes';
import { MailKnowCard } from './MailKnowCard';

type Props = {
  readonly entries: ReadonlyArray<MailEntry>;
  readonly isFolded: boolean;
  readonly cursor: string | null;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
  readonly onToggle: () => void;
};

export const MailKnow = ({ entries, isFolded, cursor, actions, onOpen, onToggle }: Props) => {
  const { pressedKey, press } = usePressed();
  return (
    <section aria-label="Good to know" className="flex min-w-0 flex-col gap-tight">
      <ZoneHead
        title="Good to know"
        count={entries.length}
        isFolded={isFolded}
        onToggle={onToggle}
        trailing={
          isFolded ? (
            <span className="min-w-0 truncate text-meta text-muted-foreground">
              {entries.map((entry) => entry.title).join(', ')}
            </span>
          ) : (
            <Button
              variant="quiet"
              isFlush
              isBusy={pressedKey === 'clear'}
              onClick={() => void press({ key: 'clear', task: () => actions.clear({ entries }) })}
            >
              Clear all
            </Button>
          )
        }
      />
      {isFolded ? null : (
        <ul className="grid grid-cols-4 gap-tight @max-[800px]:grid-cols-2 @max-[420px]:grid-cols-1">
          {entries.map((entry) => (
            <MailKnowCard
              key={entry.key}
              entry={entry}
              isCursor={entry.key === cursor}
              actions={actions}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
    </section>
  );
};
