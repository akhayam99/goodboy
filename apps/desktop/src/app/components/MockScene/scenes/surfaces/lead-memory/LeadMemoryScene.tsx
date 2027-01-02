import { useEffect } from 'react';
import { leadSummaryOf } from '@goodboy/core/context';
import {
  brandId,
  type IsoDateTime,
  type ProviderRunId,
  type TelemetryRecordId,
  type TurnEvent,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { leadMemoryNoteOf } from '../../../../../../store/slices/turn/leadResume/leadMemoryNoteOf';
import { AUTO_ROOT_ID, AUTO_SESSION } from '../../u24/autoSceneSeed';
import { AutoChatScene } from '../../u24/AutoChatScene';

type Props = {
  readonly isDrawerOpen: boolean;
};

const RUN = brandId<ProviderRunId>({ value: 'mock-memory-run' });

const SLOTS = [
  {
    key: 'goal',
    value: 'Retry failed webhook deliveries in payments-api without charging twice',
    enabled: true,
  },
  {
    key: 'decisions',
    value:
      '- D3 The idempotency key is the delivery id\n- D2 Retries stop after five tries\n- D1 The queue stays in notify-relay',
    enabled: true,
  },
  { key: 'open_questions', value: '- Which tenants get the longer window?', enabled: true },
  {
    key: 'last_output_summary',
    value: leadSummaryOf({
      constraints: '- never touch ledger-core\n- no new dependency',
      failed: '- a lock per tenant: two workers still sent the same delivery',
    }),
    enabled: true,
  },
];

type AtParams = {
  readonly at: IsoDateTime;
};

const movedEvents = ({ at }: AtParams): ReadonlyArray<TurnEvent> => {
  const note = leadMemoryNoteOf({
    input: { origin: 'delegation' },
    kind: 'auto',
    agent: { providerSessionProviderId: 'codex' },
    provider: 'anthropic',
    isRenewed: false,
  });
  return note === null
    ? []
    : [
        { kind: 'decision_note', runId: RUN, ...note, at },
        {
          kind: 'assistant_text',
          runId: RUN,
          delta: 'The retry is in. The Tester runs the two cases that failed before.',
          at,
        },
      ];
};

export const LeadMemoryScene = ({ isDrawerOpen }: Props) => {
  useEffect(() => {
    const at = useAppStore.getState().sessionTelemetry[AUTO_SESSION.id]?.at(-1)?.recordedAt;
    if (at === undefined) {
      return;
    }
    useAppStore.setState((state) => ({
      transcripts: {
        ...state.transcripts,
        [AUTO_ROOT_ID]: [...(state.transcripts[AUTO_ROOT_ID] ?? []), ...movedEvents({ at })],
      },
      agentRunHistory: {
        ...state.agentRunHistory,
        [AUTO_ROOT_ID]: [...(state.agentRunHistory[AUTO_ROOT_ID] ?? []), RUN],
      },
      sessionTelemetry: {
        ...state.sessionTelemetry,
        [AUTO_SESSION.id]: [
          ...(state.sessionTelemetry[AUTO_SESSION.id] ?? []),
          {
            id: brandId<TelemetryRecordId>({ value: 'mock-memory-spend' }),
            runId: RUN,
            sessionId: AUTO_SESSION.id,
            provider: 'anthropic',
            model: 'claude-opus-5-5',
            kind: 'turn',
            inputTokens: 1_200,
            outputTokens: 300,
            contextTokens: 312_000,
            estimatedCostUsd: 0.1,
            recordedAt: at,
          },
        ],
      },
      sessionSlots: { ...state.sessionSlots, [AUTO_SESSION.id]: SLOTS },
      drawer: isDrawerOpen
        ? { kind: 'lead-notes', sessionId: AUTO_SESSION.id, payload: null }
        : null,
    }));
  }, [isDrawerOpen]);
  return <AutoChatScene state="working" hasLeadPage />;
};
