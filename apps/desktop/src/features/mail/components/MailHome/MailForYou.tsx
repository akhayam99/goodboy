import { EmptyState, ICON_SIZE } from '@goodboy/ui';
import { CircleCheck } from '@goodboy/ui/icons';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailEntry } from '../../view/mailEntryTypes';
import { ZoneHead } from '../../../../shared/components/ZoneHead';
import type { MailOpen } from '../mailOpenTypes';
import { MailWarningRow } from './MailWarningRow';
import { MailYouRow } from './MailYouRow';

type Props = {
  readonly entries: ReadonlyArray<MailEntry>;
  readonly warnings: ReadonlyArray<MailEntry>;
  readonly isReadWhole: boolean;
  readonly hasMail: boolean;
  readonly cursor: string | null;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
};

export const MailForYou = ({
  entries,
  warnings,
  isReadWhole,
  hasMail,
  cursor,
  actions,
  onOpen,
}: Props) => (
  <section aria-label="For you" className="flex min-w-0 flex-col gap-tight">
    <ZoneHead title="For you" count={entries.length} />
    {entries.length === 0 && !isReadWhole ? null : (
      <div className="flex min-w-0 flex-col rounded-lg bg-subtle p-tight">
        {entries.length === 0 ? (
          <EmptyState
            size="page"
            illustration={
              <CircleCheck size={ICON_SIZE.hero} aria-hidden className="text-success" />
            }
            title={hasMail ? 'Nothing needs you' : 'No mail in the last 30 days'}
            className="h-36 items-center justify-center"
          />
        ) : (
          <ul className="flex min-w-0 flex-col">
            {entries.map((entry) => (
              <MailYouRow
                key={entry.key}
                entry={entry}
                isCursor={entry.key === cursor}
                actions={actions}
                onOpen={onOpen}
              />
            ))}
          </ul>
        )}
      </div>
    )}
    {warnings.map((entry) => (
      <MailWarningRow key={entry.key} entry={entry} onOpen={onOpen} />
    ))}
  </section>
);
