import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { reduceTranscript } from '../../utils/transcript-items';
import { anchorKeyOf } from './anchorKeyOf';

const RUN = brandId<ProviderRunId>({ value: 'run-auto-1' });
const AT = brandId<IsoDateTime>({ value: '2026-10-30T12:00:00.000Z' });

describe('anchorKeyOf', () => {
  it('anchors a message sent to the Auto agent, stored as operator text', () => {
    const items = reduceTranscript([
      { kind: 'operator_text', runId: RUN, text: 'Also cover refunds.', at: AT },
      {
        kind: 'user_text',
        runId: RUN,
        text: 'MESSAGES FROM THE USER, OLDEST FIRST',
        deliveredBy: 'auto',
        at: AT,
      },
    ]);

    expect(anchorKeyOf({ items })).toBe(AT);
  });

  it('keeps the same key when the transcript is read again with an older page in front', () => {
    const sent = brandId<IsoDateTime>({ value: '2026-10-30T12:05:00.000Z' });
    const latest = [{ kind: 'user_text' as const, runId: RUN, text: 'Is it pushed?', at: sent }];
    const older = [
      { kind: 'user_text' as const, runId: RUN, text: 'Rebase payments-api', at: AT },
      { kind: 'assistant_text' as const, runId: RUN, delta: 'Rebased.', at: AT },
      { kind: 'done' as const, runId: RUN, at: AT },
    ];

    const first = anchorKeyOf({ items: reduceTranscript(latest) });
    const reread = anchorKeyOf({ items: reduceTranscript([...older, ...latest]) });

    expect(reread).toBe(first);
  });
});
