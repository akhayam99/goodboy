import { keepLockedHeadings } from '@goodboy/core/context';
import type { ContextSlotDeltaUpsert } from '@goodboy/core/summarizer';
import type { LeadRun } from './leadRunOf';

type Params = Readonly<{
  upserts: ReadonlyArray<ContextSlotDeltaUpsert>;
  lead: LeadRun;
  newGoal: string | undefined;
  summaryNow: string;
}>;

export const leadUpsertsOf = ({
  upserts,
  lead,
  newGoal,
  summaryNow,
}: Params): ReadonlyArray<ContextSlotDeltaUpsert> =>
  upserts
    .filter(
      (upsert) =>
        upsert.key !== 'decisions' &&
        !lead.lockedKeys.includes(upsert.key) &&
        !(newGoal !== undefined && upsert.key === 'goal'),
    )
    .map((upsert) =>
      lead.isLead && upsert.key === 'last_output_summary' && lead.headings.length > 0
        ? {
            ...upsert,
            value: keepLockedHeadings({
              next: upsert.value,
              current: summaryNow,
              headings: lead.headings,
            }),
          }
        : upsert,
    );
