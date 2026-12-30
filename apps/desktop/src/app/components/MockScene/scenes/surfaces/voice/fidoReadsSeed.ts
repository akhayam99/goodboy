import { brandId, type MeetingId, type ProviderId, type VoiceTurnItem } from '@goodboy/types';
import { noReaderLineOf } from '../../../../../../features/voice/privateReads/noReaderLineOf';
import type { MeetingState } from '../../../../../../features/meetings/meetingStateOf';
import { turnEntryOf } from '../../../../../../features/voice/turnEntryOf';
import { turnsStateOf } from '../../../../../../features/voice/turnsStateOf';
import { voiceWorkspaceOf } from '../../../../../../features/voice/voiceWorkspaceOf';
import type { VoiceTurnEntry } from '../../../../../../store/slices/voice/state';
import { useAppStore } from '../../../../../../store';
import { sceneClock } from '../../../sceneClock';
import { installSceneDatabase } from '../../sceneDatabase';

export type FidoReadsVariant =
  | 'off'
  | 'off-long'
  | 'new-provider'
  | 'no-provider'
  | 'slow'
  | 'failed'
  | 'answer'
  | 'answer-long'
  | 'no-report'
  | 'on-after-step'
  | 'refused'
  | 'same-name'
  | 'slack-off'
  | 'slack-answer'
  | 'slack-answer-long'
  | 'slack-not-found'
  | 'slack-private';

type VariantParams = { readonly variant: FidoReadsVariant };

type AskParams = {
  readonly said: string;
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly steps?: VoiceTurnEntry['steps'];
};

type ReadParams = {
  readonly tool: string;
  readonly label: string;
  readonly concluded: string;
};

type AnswerParams = {
  readonly markdown: string;
  readonly labels?: ReadonlyArray<string>;
};

const KEY = 'voice.readsMeetings';
const MEETING_ID = brandId<MeetingId>({ value: 'scene-meeting-northwind' });
const LONG_NAME =
  'Harborline and Northwind, payments-api migration, working session on the order of the services';
const CLOCK = sceneClock({ anchor: '2026-12-29T09:22:00.000Z' });
const OFF_LINE = 'I need your yes to read your meetings.';
const LONG_SAID =
  'yesterday in the long call with Harborline and Northwind about the payments-api migration somebody said that ledger-core has to move first, who was it and what did we decide about the rollout in the end';

const ON = JSON.stringify({ isOn: true, allowed: ['anthropic'], refused: [] });
const REFUSED = JSON.stringify({ isOn: true, allowed: [], refused: ['anthropic', 'copilot'] });
const NEVER = new Promise<string | null>(() => undefined);

const readOf = ({ tool, label, concluded }: ReadParams): VoiceTurnItem => ({
  kind: 'read',
  tool,
  label,
  concluded,
  isUntrusted: true,
});

const answerOf = ({ markdown, labels = [] }: AnswerParams): VoiceTurnItem => ({
  kind: 'answer',
  markdown,
  refs: labels.map((label, index) => ({
    kind: 'meeting',
    id: index === 0 ? MEETING_ID : `scene-meeting-${index}`,
    label,
  })),
  asOf: null,
});

const SEARCHED = readOf({
  tool: 'look.meetings',
  label: 'Meetings',
  concluded: 'Searched your meetings, 8 meetings shown',
});
const REPORT = readOf({
  tool: 'look.report',
  label: 'Meeting report',
  concluded: 'Read the decisions of one report',
});
const SAID = readOf({
  tool: 'look.said',
  label: 'Meeting transcript',
  concluded: 'Read 3 passages of one transcript',
});

const THREADS = readOf({
  tool: 'look.threads',
  label: 'Slack',
  concluded: 'Searched your Slack threads, 10 threads shown',
});
const THREAD = readOf({
  tool: 'look.thread',
  label: 'Slack thread',
  concluded: 'Read one Slack thread',
});

const OFF: AskParams = {
  said: 'what did we decide with Harborline?',
  items: [answerOf({ markdown: OFF_LINE }), { kind: 'consent', read: 'meetings', providers: [] }],
};

const ASKED: Readonly<Record<FidoReadsVariant, AskParams>> = {
  off: OFF,
  'off-long': { ...OFF, said: LONG_SAID },
  slow: OFF,
  failed: OFF,
  'no-provider': OFF,
  'new-provider': {
    said: 'what did we decide with Harborline?',
    items: [
      answerOf({ markdown: 'Can Copilot read your meetings too? It is in your order.' }),
      { kind: 'consent', read: 'meetings', providers: ['copilot'] },
    ],
  },
  answer: {
    said: 'what did we decide with Harborline?',
    items: [
      SEARCHED,
      REPORT,
      answerOf({ markdown: 'You ship the rollout on Friday.', labels: ['Harborline weekly'] }),
    ],
  },
  'answer-long': {
    said: LONG_SAID,
    items: [
      SEARCHED,
      REPORT,
      SAID,
      answerOf({
        markdown:
          'Dana said it, twelve minutes in: ledger-core moves to the new queue before notify-relay does, because the audit of payments-api reads from it. You decided to ship the rollout on Friday, with Priya on call.',
        labels: [
          'Harborline and Northwind, payments-api migration, second working session on the order of the services',
          'Cascadia sync',
          'Acme review',
        ],
      }),
    ],
  },
  'no-report': {
    said: 'what did Northwind decide?',
    items: [
      SEARCHED,
      readOf({
        tool: 'look.report',
        label: 'Meeting report',
        concluded: 'Looked for a report, there is none',
      }),
      answerOf({ markdown: 'That meeting has no report yet.', labels: ['Northwind planning'] }),
      { kind: 'reportOffer', meetingId: MEETING_ID },
    ],
  },
  'on-after-step': {
    said: 'set the light theme and tell me what we decided with Harborline',
    steps: [
      {
        index: 0,
        commandId: 'theme.set',
        text: 'Set the light theme',
        status: 'done',
        reason: null,
        touched: [],
        inverse: null,
        undoId: null,
      },
    ],
    items: [
      { kind: 'action', stepIndex: 0 },
      answerOf({ markdown: OFF_LINE }),
      { kind: 'consent', read: 'meetings', providers: [] },
    ],
  },
  refused: {
    said: 'what did we decide with Harborline?',
    items: [answerOf({ markdown: noReaderLineOf({ reads: ['meetings'] }) })],
  },
  'slack-off': {
    said: 'what does Ada need from me on Slack?',
    items: [
      answerOf({ markdown: 'I need your yes to read your Slack threads.' }),
      { kind: 'consent', read: 'threads', providers: [] },
    ],
  },
  'slack-answer': {
    said: 'what does Ada need from me on Slack?',
    items: [
      THREADS,
      THREAD,
      answerOf({ markdown: 'Ada asks if the refund job can run on Friday.' }),
    ],
  },
  'slack-answer-long': {
    said: 'somebody wrote in the long channel of the Northwind payments migration that notify-relay has to wait for ledger-core, who was it and what do they still need from me before Friday',
    items: [
      THREADS,
      THREAD,
      THREAD,
      answerOf({
        markdown:
          'Omar wrote it in #northwind-payments-api-migration-working-group: notify-relay waits until ledger-core has the new queue. From you they still need a yes on the refund job, the name of who is on call on Friday, and the list of the three webhooks that Cascadia retries by hand.',
      }),
    ],
  },
  'slack-not-found': {
    said: 'did anybody write about the holiday calendar on Slack?',
    items: [
      readOf({
        tool: 'look.threads',
        label: 'Slack',
        concluded: 'Searched your Slack threads, 0 threads found',
      }),
      answerOf({
        markdown:
          "I didn't find it in the public channels you follow, in the days read so far. It can still be in Slack.",
      }),
    ],
  },
  'slack-private': {
    said: 'what does this thread say?',
    items: [
      THREADS,
      answerOf({
        markdown:
          'I read only public channels you follow. Ask about this one in the thread itself.',
      }),
    ],
  },
  'same-name': {
    said: 'which meetings did we have with Harborline?',
    items: [
      SEARCHED,
      answerOf({
        markdown: 'Two of them have the same name.',
        labels: [LONG_NAME, LONG_NAME, 'Harborline weekly'],
      }),
    ],
  },
};

const SETTING: Partial<Record<FidoReadsVariant, string>> = {
  'new-provider': ON,
  'on-after-step': ON,
  refused: REFUSED,
};

const CONNECTED: Partial<Record<FidoReadsVariant, ReadonlyArray<ProviderId>>> = {
  'off-long': ['anthropic', 'copilot', 'opencode'],
  'new-provider': ['anthropic', 'copilot'],
  'no-provider': ['codex'],
  refused: ['anthropic', 'copilot'],
};

const SAME_NAME_MEETINGS: ReadonlyArray<MeetingState> = [
  '2026-12-22T09:30:00.000Z',
  '2026-12-15T14:00:00.000Z',
  '2026-12-28T10:00:00.000Z',
].map((iso, index) => {
  const startAt = CLOCK.ms({ at: iso });
  return {
    meeting: {
      id: index === 0 ? MEETING_ID : brandId<MeetingId>({ value: `scene-meeting-${index}` }),
      sourceId: null,
      eventUid: `scene-${index}@northwind.example`,
      occurrenceDate: startAt,
      titleSnapshot: index === 2 ? 'Harborline weekly' : LONG_NAME,
      startAt,
      endAt: startAt + 1_800_000,
      createdAt: startAt,
      updatedAt: startAt,
    },
    noteCount: 0,
    transcriptMinutes: 30,
    hasReport: true,
    isTranscribing: false,
    marks: [],
  };
});

const FAILING = async (): Promise<string | null> => {
  throw new Error('the database is busy');
};

const READS: Partial<Record<FidoReadsVariant, () => Promise<string | null>>> = {
  slow: () => NEVER,
  failed: FAILING,
};

export const installFidoReads = ({ variant }: VariantParams): void => {
  const { said, items, steps = [] } = ASKED[variant];
  const connected = CONNECTED[variant] ?? ['anthropic'];
  const loadSetting = READS[variant];
  const setting = SETTING[variant];
  installSceneDatabase({ settings: setting === undefined ? {} : { [KEY]: setting } });
  useAppStore.setState((state) => ({
    providers: state.providers.map((provider) => ({
      ...provider,
      connection: connected.includes(provider.id) ? 'connected' : 'installed_disconnected',
      error: null,
    })),
    ...(loadSetting !== undefined && { loadSetting }),
    refreshProviders: async () => undefined,
    answerAfterConsent: async () => true,
    readMeetingReportInput: async () => ({
      lines: [
        {
          id: 'scene-line',
          channel: 'call',
          startMs: 1_000,
          endMs: 4_000,
          text: 'We talked about hiring a designer in March.',
          speakerKey: '1',
        },
      ],
      speakers: [],
      report: null,
    }),
    ...(variant === 'same-name' && { meetingsList: SAME_NAME_MEETINGS }),
    voiceMic: 'ready',
    voiceHeard: null,
    voicePlan: null,
    ...turnsStateOf({
      entries: [
        turnEntryOf({
          id: 'scene-fido-reads',
          said,
          languages: ['en'],
          source: 'typed',
          outcome: 'done',
          status: 'done',
          steps,
          items,
          createdAt: CLOCK.iso({ at: '2026-12-29T09:20:00.000Z' }),
          workspaceId: voiceWorkspaceOf({ state }),
        }),
      ],
    }),
  }));
  useAppStore.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null });
};
