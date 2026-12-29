import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimIntegrationDraft } from '@goodboy/db';
import { overridesWithAttribution } from '../../../__tests__/helpers/attributionOverrides';
import {
  importStore,
  injectDbFault,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { createFakeSlack, SLACK_CHANNEL, SLACK_ROOT_TS } from './testing/fakeSlack';
import {
  DRAFT_BODY,
  DRAFT_ID,
  DRAFT_SESSION,
  DRAFT_WORKSPACE,
  seedSlackDraft,
} from './testing/seedSlackDraft';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

const SIGNED = `${DRAFT_BODY}\n\n_Written by Goodboy_`;
const QUIT_AT = new Date('2026-12-27T10:00:00.000Z');

let useAppStore: StoryStore;
let fake: ReturnType<typeof createFakeSlack>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fake = createFakeSlack();
  fake.plug();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const store = () => useAppStore.getState();

describe('one press', () => {
  it('sends once, signs it, and the draft is gone', async () => {
    const seeded = await seedSlackDraft({ useAppStore });

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: DRAFT_BODY,
    });

    expect(outcome.kind).toBe('sent');
    expect(fake.slack.posts).toEqual([SIGNED]);
    expect(seeded.shown()).toEqual([]);
    expect(await seeded.row()).toMatchObject({ status: 'sent' });
  });

  it('sends the words that were typed, without the footer when it is off', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    useAppStore.setState({
      workspaceOverrides: {
        [DRAFT_WORKSPACE]: overridesWithAttribution({ attributionFooter: false }),
      },
    });

    await store().sendSessionSlackDraft({ draft: seeded.current(), body: 'Fixed & live.' });

    expect(fake.slack.posts).toEqual(['Fixed & live.']);
    expect(await seeded.row()).toMatchObject({ body: 'Fixed & live.' });
  });

  it('goes out once when two windows press together', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    const draft = seeded.current();

    const outcomes = await Promise.all([
      store().sendSessionSlackDraft({ draft, body: DRAFT_BODY }),
      store().sendSessionSlackDraft({ draft, body: DRAFT_BODY }),
    ]);

    expect(outcomes.map(({ kind }) => kind).sort()).toEqual(['sent', 'taken']);
    expect(fake.slack.posts).toHaveLength(1);
  });
});

describe('nothing went out', () => {
  it('keeps the typed words when Slack says no clearly', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'no';

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: 'Edited.',
    });

    expect(outcome.kind).toBe('kept');
    expect(seeded.current()).toMatchObject({ status: 'pending', body: 'Edited.' });
    expect(fake.slack.looks).toBe(0);
  });

  it('posts nothing when the thread cannot be read', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    fake.slack.canRead = false;

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: DRAFT_BODY,
    });

    expect(outcome.kind).toBe('kept');
    expect(fake.slack.posts).toEqual([]);
    expect(seeded.current().status).toBe('pending');
  });

  it('posts nothing when the mark cannot be written', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    injectDbFault({ match: /UPDATE integration_drafts/, message: 'database is locked' });

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: DRAFT_BODY,
    });

    expect(outcome.kind).toBe('kept');
    expect(fake.slack.posts).toEqual([]);
    expect(seeded.current().status).toBe('pending');
  });
});

describe('the answer got lost', () => {
  it('counts as sent when the message is in the thread, with a Mac clock five minutes ahead', async () => {
    vi.useFakeTimers({ now: Date.now() + 5 * 60_000, toFake: ['Date'] });
    const seeded = await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'lost-after-it-landed';

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: DRAFT_BODY,
    });

    expect(outcome.kind).toBe('sent');
    expect(fake.slack.posts).toHaveLength(1);
    expect(seeded.shown()).toEqual([]);
  });

  it('asks the person when the message is not there, also after a restart', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'lost';

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: DRAFT_BODY,
    });
    useAppStore.setState({ sessionSlackDrafts: {} });
    await store().loadSessionSlackDrafts(DRAFT_SESSION);
    await store().checkSentSlackDrafts();

    expect(outcome.kind).toBe('unknown');
    expect(seeded.current()).toMatchObject({ id: DRAFT_ID, status: 'sent', body: DRAFT_BODY });
    expect(fake.slack.posts).toHaveLength(1);
  });

  const seedUnsure = async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'lost';
    await store().sendSessionSlackDraft({ draft: seeded.current(), body: DRAFT_BODY });
    fake.slack.answer = 'yes';
    return seeded;
  };

  it('looks before it sends again, and does not post what is there', async () => {
    const seeded = await seedUnsure();
    fake.slack.messages.push({ ts: '1700000050.000200', userId: 'U-ME', text: SIGNED });

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: DRAFT_BODY,
    });

    expect(outcome.kind).toBe('sent');
    expect(fake.slack.posts).toHaveLength(1);
    expect(seeded.shown()).toEqual([]);
  });

  it('sends again once when two windows press Send again together', async () => {
    const seeded = await seedUnsure();
    const draft = seeded.current();

    const outcomes = await Promise.all([
      store().sendSessionSlackDraft({ draft, body: DRAFT_BODY }),
      store().sendSessionSlackDraft({ draft, body: DRAFT_BODY }),
    ]);

    expect(outcomes.map(({ kind }) => kind).sort()).toEqual(['sent', 'taken']);
    expect(fake.slack.posts).toHaveLength(2);
  });

  it('posts nothing on Send again when nobody can look', async () => {
    const seeded = await seedUnsure();
    fake.slack.canLook = false;

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: DRAFT_BODY,
    });

    expect(outcome.kind).toBe('unknown');
    expect(fake.slack.posts).toHaveLength(1);
    expect(seeded.current().status).toBe('sent');
  });

  it('is still in doubt when Slack refuses the second try', async () => {
    const seeded = await seedUnsure();
    fake.slack.answer = 'no';

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: DRAFT_BODY,
    });

    expect(outcome.kind).toBe('unknown');
    expect(seeded.current().target.sinceTs).toBe(SLACK_ROOT_TS);
  });

  it('can be thrown away', async () => {
    const seeded = await seedUnsure();

    expect(await store().discardSessionSlackDraft({ draft: seeded.current() })).toBe(true);

    expect(seeded.shown()).toEqual([]);
    expect(await seeded.row()).toMatchObject({ status: 'discarded' });
  });
});

describe('Goodboy quit between the mark and the post', () => {
  const quitAfterTheMark = async () => {
    vi.useFakeTimers({ now: QUIT_AT });
    const seeded = await seedSlackDraft({ useAppStore });
    await claimIntegrationDraft({
      db: storySqlite(),
      id: DRAFT_ID,
      body: DRAFT_BODY,
      sinceTs: SLACK_ROOT_TS,
    });
    await store().loadSessionSlackDrafts(DRAFT_SESSION);
    return seeded;
  };

  it('opened again after ten seconds, the card comes at two minutes and nothing is posted', async () => {
    const seeded = await quitAfterTheMark();
    vi.setSystemTime(QUIT_AT.getTime() + 10_000);

    const checked = store().checkSentSlackDrafts();
    await vi.advanceTimersByTimeAsync(109_000);
    expect(seeded.shown()).toEqual([]);
    await vi.advanceTimersByTimeAsync(2_000);
    await checked;

    expect(seeded.current()).toMatchObject({ id: DRAFT_ID, status: 'sent' });
    expect(fake.slack.posts).toEqual([]);
  });

  it('looks at one draft once when two checks meet, and at one marked meanwhile too', async () => {
    const seeded = await quitAfterTheMark();
    stubStoryInvoke({
      ...fake.handlers,
      slack_has_reply: async (args: Parameters<typeof fake.handlers.slack_has_reply>[0]) => {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 5_000);
        });
        return fake.handlers.slack_has_reply(args);
      },
    });
    vi.setSystemTime(QUIT_AT.getTime() + 10_000);
    const checks = [store().checkSentSlackDrafts(), store().checkSentSlackDrafts()];
    await vi.advanceTimersByTimeAsync(20_000);
    await storySqlite().execute(
      `INSERT INTO integration_drafts
         (id, workspace_id, session_id, provider, verb, target_json, body, status,
          created_at, updated_at, decided_at)
       SELECT 'draft-2', workspace_id, session_id, provider, verb, target_json, body, status,
          created_at + 1, ?, decided_at
         FROM integration_drafts WHERE id = ?`,
      [Date.now(), DRAFT_ID],
    );
    checks.push(store().checkSentSlackDrafts());

    await vi.advanceTimersByTimeAsync(140_000);
    await Promise.all(checks);

    expect(seeded.shown().map(({ id }) => id)).toEqual([DRAFT_ID, 'draft-2']);
    expect(fake.slack.looks).toBe(2);
    expect(fake.slack.posts).toEqual([]);
  });

  it('closes the draft by itself when the message is in Slack', async () => {
    const seeded = await quitAfterTheMark();
    fake.slack.messages.push({ ts: '1700000050.000200', userId: 'U-ME', text: SIGNED });
    vi.setSystemTime(QUIT_AT.getTime() + 200_000);

    await store().checkSentSlackDrafts();

    expect(seeded.shown()).toEqual([]);
    expect(JSON.parse((await seeded.row())?.target_json ?? '')).toEqual({
      channelId: SLACK_CHANNEL,
      threadTs: SLACK_ROOT_TS,
    });
  });

  it('offers a reply the person deleted in Slack, and never sends it by itself', async () => {
    const seeded = await quitAfterTheMark();
    vi.setSystemTime(QUIT_AT.getTime() + 200_000);

    await store().checkSentSlackDrafts();
    await store().checkSentSlackDrafts();

    expect(seeded.current().target.sinceTs).toBe(SLACK_ROOT_TS);
    expect(fake.slack.posts).toEqual([]);
  });
});

describe('the end cannot be written', () => {
  it('says sent, and the check closes the draft without a second post', async () => {
    vi.useFakeTimers({ now: QUIT_AT });
    const seeded = await seedSlackDraft({ useAppStore });
    injectDbFault({ match: /UPDATE integration_drafts/, message: 'database is locked', skip: 1 });

    const outcome = await store().sendSessionSlackDraft({
      draft: seeded.current(),
      body: DRAFT_BODY,
    });
    expect(outcome.kind).toBe('sent');
    expect(seeded.shown()).toEqual([]);
    await vi.advanceTimersByTimeAsync(121_000);

    expect(fake.slack.posts).toHaveLength(1);
    expect(JSON.parse((await seeded.row())?.target_json ?? '')).not.toHaveProperty('sinceTs');
  });
});

describe('a draft sent by 0.70.0', () => {
  it('is never asked about', async () => {
    const seeded = await seedSlackDraft({ useAppStore, status: 'sent', decidedAt: 1 });

    await store().checkSentSlackDrafts();

    expect(seeded.shown()).toEqual([]);
    expect(fake.slack.looks).toBe(0);
  });
});

describe('a reaction', () => {
  const reaction = {
    verb: 'reaction-add',
    target: { channelId: SLACK_CHANNEL, messageTs: SLACK_ROOT_TS },
    body: 'eyes',
  };

  it('goes out on the message it names', async () => {
    const seeded = await seedSlackDraft({ useAppStore, ...reaction });

    const outcome = await store().sendSessionSlackDraft({ draft: seeded.current(), body: 'eyes' });

    expect(outcome.kind).toBe('sent');
    expect(fake.slack.reactions).toEqual([
      expect.objectContaining({ messageTs: SLACK_ROOT_TS, name: 'eyes' }),
    ]);
    expect(fake.slack.posts).toEqual([]);
  });

  it('is done when it is already on the message', async () => {
    const seeded = await seedSlackDraft({ useAppStore, ...reaction });
    fake.slack.answer = 'no';
    fake.slack.refusal = { kind: 'api', message: 'already_reacted' };

    const outcome = await store().sendSessionSlackDraft({ draft: seeded.current(), body: 'eyes' });

    expect(outcome.kind).toBe('sent');
    expect(seeded.shown()).toEqual([]);
  });
});
