import { ICON_SIZE, IconButton, cn } from '@goodboy/ui';
import { CircleHelp, ShieldCheck, TriangleAlert, X } from '@goodboy/ui/icons';
import { currentPlatform } from '../../../../shared/platform';
import type { SenderCheckReport } from '../../view/senderCheckOf';
import { MailCheckRow } from './MailCheckRow';

const VERDICTS = {
  ok: { Icon: ShieldCheck, color: 'text-success' },
  bad: { Icon: TriangleAlert, color: 'text-danger' },
  unknown: { Icon: CircleHelp, color: 'text-muted-foreground' },
} as const;

type Props = {
  readonly report: SenderCheckReport;
  readonly shownRows: number;
  readonly onClose: () => void;
};

export const MailSenderPanel = ({ report, shownRows, onClose }: Props) => {
  const { Icon, color } = VERDICTS[report.tone];
  const computer = currentPlatform() === 'darwin' ? 'Mac' : 'computer';
  return (
    <section
      aria-label="Sender check"
      className="flex min-w-0 flex-col gap-tight rounded-lg bg-subtle p-default"
    >
      <div className="flex min-w-0 items-center gap-tight">
        <Icon size={ICON_SIZE.hero} aria-hidden className={cn('shrink-0', color)} />
        <h3 className="min-w-0 flex-1 truncate text-heading text-foreground">{report.title}</h3>
        <IconButton icon={X} label="Close the check" onClick={onClose} />
      </div>
      <ul className="flex min-w-0 flex-col">
        {report.rows.slice(0, shownRows).map((row) => (
          <MailCheckRow key={row.label} row={row} />
        ))}
      </ul>
      <p className="text-meta text-faint-foreground">
        {`Goodboy asked the public registry about the domain. Nothing from the mail left this ${computer}.`}
      </p>
    </section>
  );
};
