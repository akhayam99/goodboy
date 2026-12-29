import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimIntegrationDraft } from '@goodboy/db';
import type { IntegrationDraft } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../store/storyHarness';
import {
  createFakeSlack,
  SLACK_CHANNEL,
  SLACK_ROOT_TS,
} from '../../../store/slices/slack-drafts/testing/fakeSlack';
import {
  DRAFT_BODY,
  DRAFT_ID,
  DRAFT_SESSION,
  DRAFT_WORKSPACE,
  seedSlackDraft,
} from '../../../store/slices/slack-drafts/testing/seedSlackDraft';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { answerSlackReply } from './answerSlackReply';
import { parseDecideAction } from './parseDecideAction';
import { slackDraftVersionOf } from './versions';

const LOOK = 'It may have been sent. Look at it on your Mac.';

let useAppStore: StoryStore;
let fake: ReturnType<typeof createFakeSlack>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fake = createFakeSlack();
  fake.plug();
});

type AnswerParams = {
  readonly draft: IntegrationDraft;
  readonly verdict?: 'send' | 'discard';
  readonly text?: string;
  readonly verb?: string;
};

const answer = ({ draft, verdict = 'send', text = draft.body, verb }: AnswerParams) => {
  const action = parseDecideAction({
    raw: {
      kind: 'answerSlackReply',
      actionId: 'phone-action-1',
      workspaceId: DRAFT_WORKSPACE,
      sessionId: DRAFT_SESSION,
      verdict,
      draftId: draft.id,
      seenVersion: slackDraftVersionOf({ draft }),
      text,
      ...(verb === undefined ? {} : { verb }),
    },
  });
  if (action === null || action.kind !== 'answerSlackReply') {
    throw new Error('test action did not parse');
  }
  return answerSlackReply({
    action,
    getStore: useAppStore.getState,
    ports: { approvePlan: vi.fn(), setTreeCap: vi.fn() },
  });
};

const REACTION = {
  verb: 'reaction-add',
  target: { channelId: SLACK_CHANNEL, messageTs: SLACK_ROOT_TS },
  body: 'eyes',
};

describe('a reply answered from the phone', () => {
  it('sends the typed words once and closes the draft', async () => {
    const seeded = await seedSlackDraft({ useAppStore });

    const result = await answer({ draft: seeded.current(), text: 'Edited on the phone.' });

    expect(result.kind).toBe('done');
    expect(fake.slack.posts).toEqual(['Edited on the phone.\n\n_Written by Goodboy_']);
    expect(seeded.shown()).toEqual([]);
  });

  it('goes out once when the Mac and the phone press together', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    const draft = seeded.current();

    const [result, outcome] = await Promise.all([
      answer({ draft }),
      useAppStore.getState().sendSessionSlackDraft({ draft, body: DRAFT_BODY }),
    ]);

    expect(fake.slack.posts).toHaveLength(1);
    expect([result.kind, outcome.kind]).toContain(result.kind === 'done' ? 'taken' : 'sent');
  });

  it('says it was already answered when the Mac was first', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    await claimIntegrationDraft({
      db: storySqlite(),
      id: DRAFT_ID,
      body: DRAFT_BODY,
      sinceTs: SLACK_ROOT_TS,
    });

    expect(await answer({ draft: seeded.current() })).toMatchObject({
      kind: 'refused',
      refusal: { code: 'already-decided', message: 'Already answered.' },
    });
    expect(fake.slack.posts).toEqual([]);
  });

  it('gives the reason when Slack refuses, and the draft stays', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'no';

    expect(await answer({ draft: seeded.current() })).toEqual({
      kind: 'failed',
      error: 'Join this channel in Slack first.',
    });
    expect(seeded.current().status).toBe('pending');
  });

  it('points to the Mac when nobody knows, and never posts it again', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'lost';

    expect(await answer({ draft: seeded.current() })).toEqual({
      kind: 'failed',
      error: `Slack didn't answer. ${LOOK}`,
    });
    fake.slack.answer = 'yes';
    expect(await answer({ draft: seeded.current() })).toMatchObject({
      kind: 'refused',
      refusal: { code: 'already-decided', message: LOOK },
    });
    expect(fake.slack.posts).toHaveLength(1);
  });

  it('discards without posting', async () => {
    const seeded = await seedSlackDraft({ useAppStore });

    expect((await answer({ draft: seeded.current(), verdict: 'discard', text: '' })).kind).toBe(
      'done',
    );
    expect(fake.slack.posts).toEqual([]);
    expect(seeded.shown()).toEqual([]);
  });
});

describe('a reaction answered from the phone', () => {
  it('goes out as the emoji of the draft, whatever text came along', async () => {
    const seeded = await seedSlackDraft({ useAppStore, ...REACTION });

    const result = await answer({
      draft: seeded.current(),
      text: 'typed text',
      verb: 'reaction-add',
    });

    expect(result.kind).toBe('done');
    expect(fake.slack.reactions).toEqual([
      expect.objectContaining({ messageTs: SLACK_ROOT_TS, name: 'eyes' }),
    ]);
  });

  it('is left to the Mac by a phone that does not know reactions', async () => {
    const seeded = await seedSlackDraft({ useAppStore, ...REACTION });

    const result = await answer({ draft: seeded.current() });

    expect(result.kind).toBe('refused');
    expect(fake.slack.reactions).toEqual([]);
    expect(seeded.current().status).toBe('pending');
  });
});
