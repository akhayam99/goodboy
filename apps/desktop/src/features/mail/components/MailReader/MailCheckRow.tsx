import { ICON_SIZE, cn } from '@goodboy/ui';
import { Check, CircleHelp, X } from '@goodboy/ui/icons';
import type { SenderCheckRow } from '../../view/senderCheckOf';

type Props = {
  readonly row: SenderCheckRow;
};

const ICONS = { ok: Check, bad: X, unknown: CircleHelp } as const;

const TONES = {
  ok: 'text-success',
  bad: 'text-danger',
  unknown: 'text-faint-foreground',
} as const;

const WORDS = { ok: 'Fine', bad: 'Wrong', unknown: 'Unknown' } as const;

export const MailCheckRow = ({ row }: Props) => {
  const Icon = ICONS[row.tone];
  return (
    <li data-tone={row.tone} className="flex min-h-8 min-w-0 items-center gap-tight py-1 text-ui">
      <span className="flex w-5 shrink-0">
        <Icon
          size={ICON_SIZE.row}
          role="img"
          aria-label={WORDS[row.tone]}
          className={TONES[row.tone]}
        />
      </span>
      <span className="w-32 shrink-0 text-faint-foreground">{row.label}</span>
      <span
        className={cn(
          'min-w-0 flex-1 break-words',
          row.tone === 'unknown' ? 'text-faint-foreground' : 'text-foreground',
        )}
      >
        {row.answer}
      </span>
    </li>
  );
};
