import { describe, expect, it } from 'vitest';
import { createSessionImportReader } from './createSessionImportReader';
import { SESSION_IMPORT_LIMITS } from './sessionImportLimits';
import type { ImportedConversation, SessionImportOutcome } from './types';

const CLAUDE_ID = '11111111-1111-4111-8111-111111111111';
const CODEX_ID = '22222222-2222-4222-8222-222222222222';

type ReadParams = {
  readonly lines: ReadonlyArray<string | Readonly<Record<string, unknown>>>;
};

const read = ({ lines }: ReadParams): SessionImportOutcome => {
  const reader = createSessionImportReader();
  for (const line of lines) {
    reader.pushLine({ line: typeof line === 'string' ? line : JSON.stringify(line) });
  }
  return reader.finish();
};

const conversationOf = ({ lines }: ReadParams): ImportedConversation => {
  const outcome = read({ lines });
  if (outcome.status !== 'ready') {
    throw new Error(outcome.reason);
  }
  return outcome.conversation;
};

const textsOf = ({ lines }: ReadParams): ReadonlyArray<string> =>
  conversationOf({ lines }).messages.map((message) => `${message.role}: ${message.text}`);

type ClaudeParams = {
  readonly uuid: string;
  readonly role: 'user' | 'assistant';
  readonly content: unknown;
  readonly extra?: Readonly<Record<string, unknown>>;
};

const claude = ({ uuid, role, content, extra = {} }: ClaudeParams) => ({
  type: role,
  uuid,
  isSidechain: false,
  sessionId: CLAUDE_ID,
  cwd: '/work/ledger-core',
  gitBranch: 'main',
  version: '2.1.150',
  timestamp: '2026-06-01T09:00:00.000Z',
  message: { id: 'msg_1', role, content },
  ...extra,
});

const CLAUDE_LINES = [
  { type: 'ai-title', aiTitle: 'Fix duplicate credit', sessionId: CLAUDE_ID },
  claude({ uuid: 'u1', role: 'user', content: 'Why is the credit posted twice?' }),
  claude({
    uuid: 'a1',
    role: 'assistant',
    content: [
      { type: 'thinking', thinking: 'mock thought' },
      { type: 'text', text: 'The retry has no key.' },
      { type: 'tool_use', id: 't1', name: 'Read', input: {} },
    ],
    extra: { timestamp: '2026-06-01T09:00:05.000Z' },
  }),
  claude({
    uuid: 'u2',
    role: 'user',
    content: [{ type: 'tool_result', tool_use_id: 't1', content: 'file text' }],
  }),
];

type CodexParams = {
  readonly type: string;
  readonly payload: Readonly<Record<string, unknown>>;
};

const codex = ({ type, payload }: CodexParams) => ({
  timestamp: '2026-06-02T10:00:00.000Z',
  type,
  payload,
});

const CODEX_META = codex({
  type: 'session_meta',
  payload: {
    id: CODEX_ID,
    cwd: '/work/ledger-core',
    cli_version: '0.118.0',
    git: { branch: 'main' },
  },
});

const codexUser = (text: string) =>
  codex({
    type: 'response_item',
    payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] },
  });

const codexReply = (text: string) =>
  codex({
    type: 'response_item',
    payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] },
  });

const CODEX_LINES = [
  CODEX_META,
  codexUser('<environment_context>mock</environment_context>'),
  codexUser('Add an idempotency key'),
  codex({
    type: 'event_msg',
    payload: { type: 'user_message', message: 'Add an idempotency key' },
  }),
  codex({
    type: 'event_msg',
    payload: { type: 'agent_message', message: 'Added the key to notify-relay.' },
  }),
  codexReply('Added the key to notify-relay.'),
];

describe('createSessionImportReader on Claude Code', () => {
  it('keeps the text of both sides and drops tools and thinking', () => {
    const conversation = conversationOf({ lines: CLAUDE_LINES });

    expect(textsOf({ lines: CLAUDE_LINES })).toEqual([
      'user: Why is the credit posted twice?',
      'assistant: The retry has no key.',
    ]);
    expect(conversation).toMatchObject({
      tool: 'claude-code',
      sourceSessionId: CLAUDE_ID,
      title: 'Fix duplicate credit',
      cwd: '/work/ledger-core',
      gitBranch: 'main',
      startedAt: '2026-06-01T09:00:00.000Z',
      endedAt: '2026-06-01T09:00:05.000Z',
      olderLeftOut: 0,
      unreadableLines: 0,
      hiddenSecrets: 0,
    });
  });

  it.each([
    'isSidechain',
    'isMeta',
    'isVisibleInTranscriptOnly',
    'isApiErrorMessage',
    'isCompactSummary',
  ])('skips a row marked %s', (flag) => {
    const row = claude({
      uuid: 'x1',
      role: 'user',
      content: 'Not a message',
      extra: { [flag]: true },
    });

    expect(textsOf({ lines: [...CLAUDE_LINES, row] })).toHaveLength(2);
  });

  it('skips the rows the tool wrote in the name of the user', () => {
    const rows = [
      claude({ uuid: 'c1', role: 'user', content: '<command-name>/clear</command-name>' }),
      claude({
        uuid: 'c2',
        role: 'user',
        content: [{ type: 'text', text: '<system-reminder>mock</system-reminder>' }],
      }),
    ];

    expect(textsOf({ lines: [...CLAUDE_LINES, ...rows] })).toHaveLength(2);
  });

  it('joins a reply split over two rows and drops a row it already read', () => {
    const second = claude({
      uuid: 'a2',
      role: 'assistant',
      content: [{ type: 'text', text: 'I will add one.' }],
    });

    expect(textsOf({ lines: [...CLAUDE_LINES, second, second] })).toEqual([
      'user: Why is the credit posted twice?',
      'assistant: The retry has no key.',
      'assistant: I will add one.',
    ]);
  });

  it('takes the title the person gave over the generated one, whatever the order', () => {
    const lines = [{ type: 'custom-title', customTitle: 'Ledger credit' }, ...CLAUDE_LINES];

    expect(conversationOf({ lines }).title).toBe('Ledger credit');
  });

  it('names an untitled session after its first request', () => {
    expect(conversationOf({ lines: CLAUDE_LINES.slice(1) }).title).toBe(
      'Why is the credit posted twice?',
    );
  });

  it('takes the session most of the messages belong to', () => {
    const other = claude({
      uuid: 'o1',
      role: 'user',
      content: 'An older session',
      extra: { sessionId: 'older-session' },
    });

    expect(conversationOf({ lines: [other, ...CLAUDE_LINES] }).sourceSessionId).toBe(CLAUDE_ID);
  });
});

describe('createSessionImportReader on Codex', () => {
  it('reads each message once, though the file holds it twice', () => {
    expect(textsOf({ lines: CODEX_LINES })).toEqual([
      'user: Add an idempotency key',
      'assistant: Added the key to notify-relay.',
    ]);
    expect(conversationOf({ lines: CODEX_LINES })).toMatchObject({
      tool: 'codex',
      sourceSessionId: CODEX_ID,
      cwd: '/work/ledger-core',
      gitBranch: 'main',
      olderLeftOut: 0,
    });
  });

  it('falls back to the response rows of an older version, without the injected text', () => {
    const lines = [
      CODEX_META,
      codexUser('# AGENTS.md instructions for ledger-core'),
      codexUser('Add an idempotency key'),
      codexReply('Added.'),
    ];

    expect(textsOf({ lines })).toEqual(['user: Add an idempotency key', 'assistant: Added.']);
  });
});

describe('createSessionImportReader on damaged and foreign files', () => {
  it('counts a cut last line and a skipped one', () => {
    const reader = createSessionImportReader();
    for (const line of CLAUDE_LINES) {
      reader.pushLine({ line: JSON.stringify(line) });
    }
    reader.skipLine();
    reader.pushLine({ line: '{"type":"assistant","mess' });

    const outcome = reader.finish();
    expect(outcome.status === 'ready' && outcome.conversation.unreadableLines).toBe(2);
  });

  it('ignores a row type it does not know without a warning', () => {
    const lines = [...CLAUDE_LINES, { type: 'constructor' }, { type: '__proto__', payload: {} }];

    expect(conversationOf({ lines })).toMatchObject({ unreadableLines: 0 });
  });

  it('refuses a file of another kind, a broken one and an empty one', () => {
    const refusal = { status: 'refused', reason: 'not-session' };

    expect(read({ lines: [{ name: 'ledger-core' }] })).toEqual(refusal);
    expect(read({ lines: ['not json', 'at all'] })).toEqual(refusal);
    expect(read({ lines: [] })).toEqual(refusal);
    expect(read({ lines: [CODEX_META, 'broken', 'broken'] })).toEqual(refusal);
  });

  it('stops early on a file that is not a session', () => {
    const reader = createSessionImportReader();
    const answers = Array.from({ length: SESSION_IMPORT_LIMITS.detectLines }, () =>
      reader.pushLine({ line: '{"name":"ledger-core"}' }),
    );

    expect(answers.at(-1)).toBe('stop');
  });

  it('refuses a session with no text to import', () => {
    expect(read({ lines: [CODEX_META] })).toEqual({ status: 'refused', reason: 'no-messages' });
  });

  it.each(['../../etc', 'a/b', 'a:b', 'x'.repeat(65)])('refuses the session id %s', (id) => {
    const lines = [{ ...CODEX_META, payload: { id } }, ...CODEX_LINES.slice(1)];

    expect(read({ lines })).toEqual({ status: 'refused', reason: 'not-session' });
  });
});

describe('createSessionImportReader limits', () => {
  it('keeps the first request and the newest messages of a long session', () => {
    const extra = 30;
    const replies = Array.from({ length: SESSION_IMPORT_LIMITS.messages + extra }, (_, index) =>
      codexReply(`reply ${index}`),
    );
    const conversation = conversationOf({ lines: [...CODEX_LINES.slice(0, 4), ...replies] });

    expect(conversation.messages[0]?.text).toBe('Add an idempotency key');
    expect(conversation.messages).toHaveLength(SESSION_IMPORT_LIMITS.messages + 1);
    expect(conversation.messages[1]?.text).toBe(`reply ${extra}`);
    expect(conversation.olderLeftOut).toBe(extra);
  });

  it('shortens a very long request and says so', () => {
    const lines = [CODEX_META, codexUser('word '.repeat(5_000)), codexReply('Done.')];
    const text = conversationOf({ lines }).messages[0]?.text ?? '';

    expect(text.length).toBeLessThan(SESSION_IMPORT_LIMITS.userChars + 100);
    expect(text).toMatch(/\[shortened: \d+ characters left out\]$/);
  });

  it('hides secrets in the messages and in the title, and counts them', () => {
    const token = `ghp_${'a'.repeat(36)}`;
    const lines = [
      { type: 'custom-title', customTitle: `Rotate ${token}` },
      claude({ uuid: 'u1', role: 'user', content: `Use ${token} for payments-api` }),
    ];
    const conversation = conversationOf({ lines });

    expect(JSON.stringify(conversation)).not.toContain(token);
    expect(conversation.title).toBe('Rotate [redacted: github-token]');
    expect(conversation.hiddenSecrets).toBe(2);
  });

  it.each([
    ['a bearer token', `Bearer ${'a1.'.repeat(8)}`, 'Bearer [redacted: bearer-token]'],
    [
      'a URL password',
      'postgres://ledger:mockpass@db/x',
      'postgres://ledger:[redacted: url-password]@db/x',
    ],
    ['an npm token', `npm_${'a'.repeat(36)}`, '[redacted: npm-token]'],
    ['a live payment key', `sk_${'live'}_${'a'.repeat(24)}`, '[redacted: payment-key]'],
  ])('hides %s', (_name, secret, hidden) => {
    const conversation = conversationOf({
      lines: [claude({ uuid: 'u1', role: 'user', content: `Use ${secret} here` })],
    });

    expect(conversation.messages[0]?.text).toBe(`Use ${hidden} here`);
    expect(conversation.hiddenSecrets).toBeGreaterThan(0);
  });

  it('leaves ordinary words about secrets as they were', () => {
    const content = 'The password validation at https://acme.test:8080/reset needs a bearer token';
    const conversation = conversationOf({ lines: [claude({ uuid: 'u1', role: 'user', content })] });

    expect(conversation.messages[0]?.text).toBe(content);
  });
});
