// @vitest-environment node
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GitlabMrDiscussion } from '../../../../features/integrations/gitlab/client';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { gitlabMrFixture } from '../../mount-request/testing/gitlabMrFixture';
import { conversationCommentsOf } from './conversationCommentsOf';
import { conversationOf } from './conversationOf';

const { session, ledger, ledgerMount, makeMr, mountState, seedState } = gitlabMrFixture;

const TARGET = { sessionId: session.id, mountId: ledgerMount, prNumber: 57 };
const ANSWER = 'Yes, the guard covers it.';

type NoteParams = {
  readonly id: number;
  readonly body: string;
  readonly isResolvable: boolean;
};

const noteOf = ({ id, body, isResolvable }: NoteParams) => ({
  id,
  body,
  system: false,
  author: null,
  createdAt: '2026-10-06T09:30:00Z',
  resolvable: isResolvable,
  resolved: isResolvable ? false : null,
  position: null,
});

let store: StoryStore;
let discussions: ReadonlyArray<GitlabMrDiscussion>;
let answers: number;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  answers = 0;
  discussions = [
    {
      id: 'plain',
      individualNote: true,
      notes: [noteOf({ id: 11, body: 'Is this safe?', isResolvable: false })],
    },
  ];
  stubStoryInvoke({
    gitlab_list_mr_discussions: () => discussions,
    gitlab_reply_to_mr_discussion: (payload: unknown) => {
      answers += 1;
      const sent = gitlabMrFixture.recordOf({ value: payload });
      discussions = [
        {
          id: 'plain',
          individualNote: false,
          notes: [
            noteOf({ id: 11, body: 'Is this safe?', isResolvable: true }),
            noteOf({ id: 12, body: String(sent['body']), isResolvable: true }),
          ],
        },
      ];
      throw new Error('the request timed out');
    },
  });
  store.setState({
    ...seedState(),
    mountRequests: {
      [ledgerMount]: mountState({
        mountId: ledgerMount,
        projectId: ledger.id,
        name: 'ledger-core',
        mr: makeMr({ iid: 57, name: 'ledger-core' }),
      }),
    },
  });
});

const now = () => conversationOf({ state: store.getState(), ...TARGET });

describe('an answer on GitLab that arrived after a timeout', () => {
  it('is found by Retry, sent once, and stays under its comment', async () => {
    await store.getState().loadConversation(TARGET);
    store.getState().setConversationDraft({
      ...TARGET,
      draft: { text: ANSWER, reply: { to: 'plain', login: 'omar-t' } },
    });

    await store.getState().sendConversationComment(TARGET);
    expect(now()).toMatchObject({ send: { kind: 'failed' }, draft: { text: ANSWER } });

    await store.getState().sendConversationComment(TARGET);

    expect(answers).toBe(1);
    expect(now()).toMatchObject({ send: { kind: 'idle' }, draft: { text: '' }, attempt: null });
    expect(
      conversationCommentsOf({ conversation: now() }).map(({ id, replyTo }) => [id, replyTo]),
    ).toEqual([
      ['11', 'plain'],
      ['12', 'plain'],
    ]);
  });
});
