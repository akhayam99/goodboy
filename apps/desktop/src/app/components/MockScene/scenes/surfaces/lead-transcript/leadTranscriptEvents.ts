import { brandId } from '@goodboy/types';
import type { IsoDateTime, MessageAttachment, ProviderRunId, TurnEvent } from '@goodboy/types';

type ValueParams = {
  readonly value: string;
};

type ImageParams = {
  readonly id: string;
  readonly fileName: string;
};

const at = ({ value }: ValueParams) => brandId<IsoDateTime>({ value });
const run = ({ value }: ValueParams) => brandId<ProviderRunId>({ value });

const image = ({ id, fileName }: ImageParams): MessageAttachment => ({
  id,
  kind: 'image',
  fileName,
  mimeType: 'image/png',
  relPath: `.goodboy/attachments/${fileName}`,
});

const R1 = run({ value: 'mock-lead-run-1' });
const R2 = run({ value: 'mock-lead-run-2' });
const R3 = run({ value: 'mock-lead-run-3' });
const R4 = run({ value: 'mock-lead-run-4' });
const R5 = run({ value: 'mock-lead-run-5' });

export const LEAD_TRANSCRIPT_EVENTS: ReadonlyArray<TurnEvent> = [
  {
    kind: 'user_text',
    runId: R1,
    text: 'Retry keys for notify-relay webhooks, then check the ledger-core rounding.',
    at: at({ value: '2026-10-12T09:30:00.000Z' }),
  },
  {
    kind: 'assistant_text',
    runId: R1,
    delta:
      'Splitting this in two steps: the retry keys first, then the rounding check in ledger-core.',
    at: at({ value: '2026-10-12T09:30:05.000Z' }),
  },
  {
    kind: 'user_text',
    runId: R2,
    text: 'The banner looks off on this screen.',
    attachments: [image({ id: 'a1', fileName: 'banner-wide.png' })],
    at: at({ value: '2026-10-12T09:32:00.000Z' }),
  },
  {
    kind: 'tool_call_start',
    runId: R2,
    toolUseId: 't1',
    toolName: 'Read',
    input: { file_path: 'packages/notify-relay/src/banner.ts' },
    at: at({ value: '2026-10-12T09:32:04.000Z' }),
  },
  {
    kind: 'tool_call_end',
    runId: R2,
    toolUseId: 't1',
    output: 'ok',
    isError: false,
    at: at({ value: '2026-10-12T09:32:05.000Z' }),
  },
  {
    kind: 'assistant_text',
    runId: R2,
    delta:
      'The banner reads its width from the parent, so it clips on narrow columns. I am fixing it.',
    at: at({ value: '2026-10-12T09:32:10.000Z' }),
  },
  {
    kind: 'user_text',
    runId: R3,
    text: 'Here are two more screens.',
    attachments: [
      image({ id: 'b1', fileName: 'banner-narrow.png' }),
      image({ id: 'b2', fileName: 'banner-dark.png' }),
    ],
    at: at({ value: '2026-10-12T09:34:00.000Z' }),
  },
  {
    kind: 'tool_call_start',
    runId: R3,
    toolUseId: 't2',
    toolName: 'Grep',
    input: { pattern: 'banner' },
    at: at({ value: '2026-10-12T09:34:04.000Z' }),
  },
  {
    kind: 'tool_call_end',
    runId: R3,
    toolUseId: 't2',
    output: 'ok',
    isError: false,
    at: at({ value: '2026-10-12T09:34:05.000Z' }),
  },
  {
    kind: 'lead_edit',
    runId: R4,
    state: 'applied',
    sha: 'a1f3c9e',
    parentSha: 'b2e4d8f',
    mountId: 'mount-notify-relay',
    worktreePath: '/work/harborline/notify-relay',
    branch: 'ak/harborline-notify-relay-webhook-retry-keys-and-ledger-core-rounding-docs',
    summary: 'docs: explain retry keys',
    files: [
      {
        path: 'packages/notify-relay/src/webhooks/retry/idempotency/keys/by-message/README.md',
        added: 12,
        removed: 4,
      },
    ],
    at: at({ value: '2026-10-12T09:36:00.000Z' }),
  },
  {
    kind: 'assistant_text',
    runId: R5,
    delta: 'Done. The retry keys are documented and the banner clips no more.',
    at: at({ value: '2026-10-12T09:36:10.000Z' }),
  },
];
