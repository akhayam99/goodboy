// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type {
  ChatMessage,
  ChatMessageId,
  ChatId,
  IsoDateTime,
  ProjectId,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import type { AppStore } from '../../store/store';
import { createMemoryChatBackend } from '../../test/createMemoryChatBackend';
import { startWorkFromChat } from './startWorkFromChat';
import { summarizeChatForWork } from './summarizeChatForWork';
import type { WorkBrief } from './workBrief';

const WORKSPACE_ID = 'ws-harborline' as WorkspaceId;
const PROJECT_ID = 'project-notify-relay' as ProjectId;
const AT = '2026-09-28T10:00:00.000Z' as IsoDateTime;
const PROJECTS = ['payments-api', 'notify-relay', 'ledger-core'];

const FAKE_SUMMARY = JSON.stringify({
  title: 'Send notify-relay messages once on a failure',
  goal: 'Stop notify-relay from sending a message twice when a send fails.',
  know: ['worker.ts:52 sets maxAttempts: 2 on the job.'],
  files: ['notify-relay/src/queue/worker.ts:52'],
  projects: ['notify-relay'],
});

type MessageSeed = Pick<ChatMessage, 'role' | 'content'>;

const messageOf = ({ role, content }: MessageSeed): ChatMessage => ({
  id: `${role}-1` as ChatMessageId,
  chatId: 'chat-retry' as ChatId,
  role,
  content,
  status: 'done',
  reads: [],
  attachments: [],
  error: null,
  provider: null,
  model: null,
  effort: null,
  route: null,
  createdAt: AT,
  updatedAt: AT,
});

const MESSAGES: ReadonlyArray<ChatMessage> = [
  messageOf({ role: 'user', content: 'Why does notify-relay retry twice?' }),
  messageOf({
    role: 'assistant',
    content:
      '**Two layers retry the same failure.**\n\n- notify-relay/src/queue/worker.ts:52 sets `maxAttempts: 2`.',
  }),
];

const BRIEF: WorkBrief = {
  title: 'Send notify-relay messages once on a failure',
  goal: 'Stop notify-relay from sending a message twice when a send fails.',
  know: ['worker.ts:52 sets maxAttempts: 2 on the job.'],
  files: ['notify-relay/src/queue/worker.ts:52'],
  projects: ['notify-relay'],
};

const CHAT = {
  title: 'Why does notify-relay retry twice?',
  provider: 'anthropic',
  model: 'sonnet-5',
} as const;

describe('turn a chat into work', () => {
  it('creates a session with the goal, no agent and no model, and hands the ask on', async () => {
    const summarize = vi.fn(async () => FAKE_SUMMARY);
    const backend = createMemoryChatBackend({
      respond: async () => ({ status: 'done' }),
      summarize,
    });
    const brief = await summarizeChatForWork({
      backend,
      chat: CHAT,
      messages: MESSAGES,
      projectNames: PROJECTS,
    });
    const createSession = vi.fn(async () => ({
      session: aSession({ id: 'session-new' as SessionId }),
    }));
    const goal = [
      'Stop notify-relay from sending a message twice when a send fails.',
      '',
      'What we know:',
      '- worker.ts:52 sets maxAttempts: 2 on the job.',
      '',
      'Files:',
      '- notify-relay/src/queue/worker.ts:52',
    ].join('\n');

    const started = await startWorkFromChat({
      workspaceId: WORKSPACE_ID,
      brief,
      target: { kind: 'new', projectIds: [PROJECT_ID] },
      createSession,
    });

    expect(started).toMatchObject({ sessionId: 'session-new', ask: goal });
    expect(summarize).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'anthropic', model: 'sonnet-5' }),
    );
    expect(createSession).toHaveBeenCalledWith({
      workspaceId: WORKSPACE_ID,
      projectId: PROJECT_ID,
      title: 'Send notify-relay messages once on a failure',
      goal,
      outsideTexts: [
        {
          source: 'the chat',
          text: `${goal}\nSend notify-relay messages once on a failure`,
          isDraft: true,
        },
      ],
    });
  });

  it('hands the files staged on the goal to the new session', async () => {
    const createSession = vi.fn<AppStore['createSession']>(async () => ({
      session: aSession(),
    }));
    const attachmentInputs = [
      { id: 'att-1', fileName: 'acme-trace.csv', mimeType: 'text/csv', dataBase64: 'aWQsdG90YWw=' },
    ];

    await startWorkFromChat({
      workspaceId: WORKSPACE_ID,
      brief: BRIEF,
      target: { kind: 'new', projectIds: [PROJECT_ID] },
      createSession,
      attachmentInputs,
    });

    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ attachmentInputs }));
  });

  it('saves the staged files on an existing session and fails before the ask when the save fails', async () => {
    const createSession = vi.fn<AppStore['createSession']>();
    const addGoalAttachments = vi.fn<AppStore['addGoalAttachments']>(async () => undefined);
    const attachmentInputs = [
      { id: 'att-1', fileName: 'acme-trace.csv', mimeType: 'text/csv', dataBase64: 'aWQsdG90YWw=' },
    ];
    const sessionId = aSession().id;
    const base: Parameters<typeof startWorkFromChat>[0] = {
      workspaceId: WORKSPACE_ID,
      brief: BRIEF,
      target: { kind: 'add', sessionId },
      createSession,
      attachmentInputs,
    };

    await startWorkFromChat({ ...base, addGoalAttachments });
    expect(addGoalAttachments).toHaveBeenCalledWith(
      { type: 'session', id: sessionId },
      attachmentInputs,
    );

    addGoalAttachments.mockRejectedValueOnce(new Error('disk full'));
    await expect(startWorkFromChat({ ...base, addGoalAttachments })).rejects.toThrow('disk full');
  });

  it('hands back the brief as the ask for an existing session and creates nothing', async () => {
    const createSession = vi.fn<AppStore['createSession']>();

    const started = await startWorkFromChat({
      workspaceId: WORKSPACE_ID,
      brief: BRIEF,
      target: { kind: 'add', sessionId: 'session-205' as SessionId },
      createSession,
    });

    expect(started.sessionId).toBe('session-205');
    expect(started.ask).toMatch(
      /^Send notify-relay messages once on a failure\n\nStop notify-relay/,
    );
    expect(createSession).not.toHaveBeenCalled();
  });

  it('drafts the brief from the answer when the summary fails', async () => {
    const backend = createMemoryChatBackend({
      respond: async () => ({ status: 'done' }),
      summarize: async () => {
        throw new Error('provider offline');
      },
    });

    const brief = await summarizeChatForWork({
      backend,
      chat: CHAT,
      messages: MESSAGES,
      projectNames: PROJECTS,
    });

    expect(brief.title).toBe('Why does notify-relay retry twice');
    expect(brief.goal).toBe(
      'Follow up on "Why does notify-relay retry twice?". Two layers retry the same failure.',
    );
    expect(brief.files).toEqual(['notify-relay/src/queue/worker.ts:52']);
    expect(brief.projects).toEqual(['notify-relay']);
  });

  it('drafts no project when the answer names no file of a project', async () => {
    const backend = createMemoryChatBackend({
      respond: async () => ({ status: 'done' }),
      summarize: async () => '',
    });

    const brief = await summarizeChatForWork({
      backend,
      chat: CHAT,
      messages: [
        messageOf({ role: 'user', content: 'What is a good release cadence?' }),
        messageOf({ role: 'assistant', content: 'Ship small changes every week.' }),
      ],
      projectNames: PROJECTS,
    });

    expect(brief.projects).toEqual([]);
  });

  it('starts a session with no project, one project or several', async () => {
    const brief = await summarizeChatForWork({
      backend: createMemoryChatBackend({
        respond: async () => ({ status: 'done' }),
        summarize: async () => FAKE_SUMMARY,
      }),
      chat: CHAT,
      messages: MESSAGES,
      projectNames: PROJECTS,
    });
    const createSession = vi.fn<AppStore['createSession']>(async () => ({
      session: aSession({ id: 'session-new' as SessionId }),
    }));
    const start = (projectIds: ReadonlyArray<ProjectId>) =>
      startWorkFromChat({
        workspaceId: WORKSPACE_ID,
        brief,
        target: { kind: 'new', projectIds },
        createSession,
      });

    await start([]);
    await start([PROJECT_ID]);
    await start([PROJECT_ID, 'project-payments-api' as ProjectId]);

    const [none, one, many] = createSession.mock.calls.map(([input]) => input);
    expect(none).not.toHaveProperty('projectId');
    expect(none).not.toHaveProperty('additionalProjectIds');
    expect(one).toMatchObject({ projectId: PROJECT_ID });
    expect(one).not.toHaveProperty('additionalProjectIds');
    expect(many).toMatchObject({
      projectId: PROJECT_ID,
      additionalProjectIds: ['project-payments-api'],
    });
  });
});
