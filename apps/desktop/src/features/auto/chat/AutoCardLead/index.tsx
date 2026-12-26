import { withoutReasonCodesOf } from '../../withoutReasonCodesOf';
import type { InsertionLeadLine } from '../../../../shared/types/transcriptInsertion';

type Props = {
  readonly lines: ReadonlyArray<InsertionLeadLine>;
};

export const AutoCardLead = ({ lines }: Props) => (
  <ul
    aria-label="What the Lead said"
    data-testid="card-lead"
    className="flex min-w-0 flex-col gap-1 text-ui text-muted-foreground"
  >
    {lines.map((line) => (
      <li key={line.key} className="min-w-0 whitespace-pre-wrap wrap-anywhere">
        {withoutReasonCodesOf({ text: line.text })}
      </li>
    ))}
  </ul>
);
