import type {
  Chat,
  EffortLevel,
  ProviderId,
  ChatAttachmentId,
  ChatId,
  ChatMessage,
  ChatMessageId,
  ChatSessionLink,
  ChatSessionLinkId,
  IsoDateTime,
} from '@goodboy/types';
import type {
  ChatSeed,
  ChatSeedImage,
  ChatSeedParams,
} from '../../../../../test/createMemoryChatBackend';
import { MOCK_CHAT_IMAGE_NAME, mockChatImageBlob } from './mockChatImage';
import { MOCK_ARCHIVED_CHATS } from './mockArchivedChats';
import { MOCK_CHAT_ANSWERS } from './mockChatAnswers';
import { mockChatSessionId, type MockChatSessionKey } from './mockChatSessions';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

type FollowUp = {
  readonly question: string;
  readonly answer: string;
  readonly reads: ReadonlyArray<string>;
};

type Routing = {
  readonly provider: ProviderId;
  readonly model: string;
  readonly effort: EffortLevel;
};

const DEFAULT_ROUTING: Routing = { provider: 'anthropic', model: 'sonnet-5', effort: 'medium' };

type SeedChat = {
  readonly key: string;
  readonly routing?: Routing;
  readonly title: string;
  readonly ageMs: number;
  readonly isPinned: boolean;
  readonly linkedSession?: MockChatSessionKey;
  readonly followUps?: ReadonlyArray<FollowUp>;
  readonly hasImage?: boolean;
};

const SEED_CHATS: ReadonlyArray<SeedChat> = [
  {
    key: 'release',
    title: 'Release checklist for payments-api',
    ageMs: 5 * DAY_MS,
    isPinned: true,
    routing: { provider: 'anthropic', model: 'sonnet-5.5', effort: 'medium' },
  },
  {
    key: 'consent',
    title: 'Where is the consent step defined?',
    ageMs: 2 * HOUR_MS,
    isPinned: false,
    routing: { provider: 'anthropic', model: 'sonnet-5.5', effort: 'medium' },
    linkedSession: 'consent',
  },
  {
    key: 'retry',
    title: 'Why does notify-relay retry twice?',
    ageMs: 5 * HOUR_MS,
    isPinned: false,
    routing: { provider: 'codex', model: 'gpt-5.6-sol', effort: 'high' },
    hasImage: true,
  },
  {
    key: 'changes',
    title: 'What changed in payments-api this week',
    ageMs: 3 * DAY_MS,
    isPinned: false,
    followUps: [
      {
        question: 'Which of those touched the refund path?',
        answer:
          'Two of them. The refund amount now rounds half up in ledger-core, and the refund webhook in notify-relay carries the rounded amount instead of the raw one.',
        reads: ['ledger-core/src/refunds/round.ts', 'notify-relay/src/webhooks/refund.ts'],
      },
      {
        question: 'Plan a regression test so the two stay in step.',
        answer: [
          '**Three steps, one test per side and a contract check between them.**',
          '',
          '1. **ledger-core:** pin the half up rounding for 0.005 and 1.005 in `refunds/round.test.ts`.',
          '2. **notify-relay:** assert the refund webhook body carries the rounded amount, not the raw one.',
          '3. **Both:** a contract test that posts one refund through ledger-core and reads it back from the webhook.',
          '',
          'Nothing in payments-api changes. I would run it on `hl/refund-rounding-test`.',
        ].join('\n'),
        reads: [
          'ledger-core/src/refunds/round.test.ts',
          'notify-relay/src/webhooks/refund.test.ts',
        ],
      },
      {
        question: 'Go ahead and run it.',
        answer: [
          '**Started on `hl/refund-rounding-test`: an implementer in ledger-core and a tester in notify-relay.**',
          '',
          '- The implementer added 4 cases to `round.test.ts`; all pass.',
          '- The tester found the webhook sends 12.0 instead of 12.00 for whole amounts. It stopped and left a note instead of changing the payload.',
          '',
          'Do you want the formatting fixed in this branch or in its own pull request?',
        ].join('\n'),
        reads: ['ledger-core/src/refunds/round.test.ts', 'notify-relay/src/webhooks/refund.ts'],
      },
      {
        question: 'Its own pull request, please.',
        answer:
          '**Done. The test branch has the 4 new cases and the formatting fix has its own branch, `hl/refund-amount-format`.** Both are green on checks and wait for review.',
        reads: ['notify-relay/src/webhooks/refund.ts'],
      },
    ],
  },
  {
    key: 'rounding',
    title: 'Ledger rounding on refunds',
    ageMs: 4 * DAY_MS,
    isPinned: false,
    routing: { provider: 'anthropic', model: 'opus-5.5', effort: 'high' },
    linkedSession: 'rounding',
  },
  {
    key: 'lunch',
    title: 'Lunch ideas near the office',
    ageMs: 9 * DAY_MS,
    isPinned: false,
    routing: { provider: 'anthropic', model: 'sonnet-5', effort: 'low' },
  },
  { key: 'webhook', title: 'Rename the webhook table?', ageMs: 14 * DAY_MS, isPinned: false },
  {
    key: 'flaky',
    title: 'Flaky test in ledger-core',
    ageMs: 21 * DAY_MS,
    isPinned: false,
    routing: { provider: 'anthropic', model: 'sonnet-5.5', effort: 'low' },
  },
];

type Params = ChatSeedParams & {
  readonly now?: number;
};

type MsParams = {
  readonly ms: number;
};

const isoAt = ({ ms }: MsParams): IsoDateTime => new Date(ms).toISOString() as IsoDateTime;

export const mockChatSeed = ({ workspaceId, now = Date.now() }: Params): ChatSeed => {
  const chats: Chat[] = [];
  const messages: ChatMessage[] = [];
  const links: ChatSessionLink[] = [];
  const images: ChatSeedImage[] = [];
  for (const seed of SEED_CHATS) {
    const answer = MOCK_CHAT_ANSWERS.find((candidate) => candidate.key === seed.key);
    if (answer === undefined) {
      continue;
    }
    const chatId = `mock-chat-${workspaceId}-${seed.key}` as ChatId;
    const askedAt = isoAt({ ms: now - seed.ageMs - 60_000 });
    const answeredAt = isoAt({ ms: now - seed.ageMs });
    const routing = seed.routing ?? DEFAULT_ROUTING;
    const questionId = `${chatId}-question` as ChatMessageId;
    const imageId = `${chatId}-image` as ChatAttachmentId;
    if (seed.hasImage === true) {
      images.push({ chatId, attachmentId: imageId, blob: mockChatImageBlob() });
    }
    chats.push({
      id: chatId,
      workspaceId,
      title: seed.title,
      provider: seed.followUps === undefined ? routing.provider : 'codex',
      model: seed.followUps === undefined ? routing.model : 'gpt-5.6-sol',
      effort: seed.followUps === undefined ? routing.effort : 'high',
      pinnedAt: seed.isPinned ? askedAt : null,
      archivedAt: null,
      lastActivityAt: answeredAt,
      createdAt: askedAt,
      updatedAt: answeredAt,
    });
    messages.push(
      {
        id: questionId,
        chatId,
        role: 'user',
        content: answer.question,
        status: 'done',
        reads: [],
        attachments:
          seed.hasImage === true
            ? [
                {
                  id: imageId,
                  chatId,
                  messageId: questionId,
                  position: 0,
                  fileName: MOCK_CHAT_IMAGE_NAME,
                  mimeType: 'image/png',
                  byteSize: 41_200,
                  createdAt: askedAt,
                },
              ]
            : [],
        error: null,
        provider: null,
        model: null,
        effort: null,
        route: null,
        createdAt: askedAt,
        updatedAt: askedAt,
      },
      {
        id: `${chatId}-answer` as ChatMessageId,
        chatId,
        role: 'assistant',
        content: answer.text,
        status: 'done',
        reads: answer.reads,
        attachments: [],
        error: null,
        provider: routing.provider,
        model: routing.model,
        effort: routing.effort,
        route: 'Sign in',
        createdAt: answeredAt,
        updatedAt: answeredAt,
      },
    );
    for (const [index, followUp] of (seed.followUps ?? []).entries()) {
      const suffix = index === 0 ? '' : `-${index}`;
      const followedAt = isoAt({ ms: now - seed.ageMs + (2 + 3 * index) * 60_000 });
      const repliedAt = isoAt({ ms: now - seed.ageMs + (3 + 3 * index) * 60_000 });
      messages.push(
        {
          id: `${chatId}-follow-up-question${suffix}` as ChatMessageId,
          chatId,
          role: 'user',
          content: followUp.question,
          status: 'done',
          reads: [],
          attachments: [],
          error: null,
          provider: null,
          model: null,
          effort: null,
          route: null,
          createdAt: followedAt,
          updatedAt: followedAt,
        },
        {
          id: `${chatId}-follow-up-answer${suffix}` as ChatMessageId,
          chatId,
          role: 'assistant',
          content: followUp.answer,
          status: 'done',
          reads: followUp.reads,
          attachments: [],
          error: null,
          provider: 'codex',
          model: 'gpt-5.6-sol',
          effort: 'high',
          route: 'Sign in',
          createdAt: repliedAt,
          updatedAt: repliedAt,
        },
      );
    }
    if (seed.linkedSession !== undefined) {
      links.push({
        id: `${chatId}-link` as ChatSessionLinkId,
        chatId,
        sessionId: mockChatSessionId({ workspaceId, key: seed.linkedSession }),
        messageId: `${chatId}-answer` as ChatMessageId,
        kind: 'new',
        createdAt: answeredAt,
      });
    }
  }
  for (const archived of MOCK_ARCHIVED_CHATS) {
    const chatId = `mock-chat-${workspaceId}-${archived.key}` as ChatId;
    const askedAt = isoAt({ ms: now - archived.ageMs - 60_000 });
    const answeredAt = isoAt({ ms: now - archived.ageMs });
    chats.push({
      id: chatId,
      workspaceId,
      title: archived.title,
      provider: 'anthropic',
      model: 'sonnet-5',
      effort: null,
      pinnedAt: null,
      archivedAt: isoAt({ ms: now - archived.archivedAgoMs }),
      lastActivityAt: answeredAt,
      createdAt: askedAt,
      updatedAt: isoAt({ ms: now - archived.archivedAgoMs }),
    });
    messages.push(
      {
        id: `${chatId}-question` as ChatMessageId,
        chatId,
        role: 'user',
        content: archived.question,
        status: 'done',
        reads: [],
        attachments: [],
        error: null,
        provider: null,
        model: null,
        effort: null,
        route: null,
        createdAt: askedAt,
        updatedAt: askedAt,
      },
      {
        id: `${chatId}-answer` as ChatMessageId,
        chatId,
        role: 'assistant',
        content: archived.answer,
        status: 'done',
        reads: [],
        attachments: [],
        error: null,
        provider: 'anthropic',
        model: 'sonnet-5',
        effort: 'medium',
        route: 'Sign in',
        createdAt: answeredAt,
        updatedAt: answeredAt,
      },
    );
  }
  return { chats, messages, links, images };
};
