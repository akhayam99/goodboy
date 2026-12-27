import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type OpenQuestionId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  getOpenQuestionById,
  insertOpenQuestion,
  listOpenQuestionsForSession,
  listUndeliveredAnswersForSessions,
  listUndeliveredAnswersOfAgent,
  markOpenQuestionAnswered,
  markOpenQuestionAnswersDelivered,
  markOpenQuestionDismissed,
  markOpenQuestionsResolvedByText,
  moveAnswer,
  reopenUndeliveredAnswer,
  restoreOpenQuestion,
} from './open-question';

const workspaceId = 'w1' as WorkspaceId;
const sessionId = 's1' as SessionId;

async function seed() {
  const db = await makeMigratedTestDatabase();
  const now = Date.now();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
    [workspaceId, 'ws', '/tmp/ws', now, now],
  );
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [sessionId, workspaceId, 'goal', 'idle', now, now],
  );
  return db;
}

describe('open_questions queries', () => {
  it.each([
    { shift: 0, name: 'at the same millisecond as' },
    { shift: 60_000, name: 'a minute before, on a clock that went back,' },
  ])('never dates a question $name the request it answers', async ({ shift }) => {
    const db = await seed();
    const askedAfterMs = Date.now() + shift;
    const { question } = await insertOpenQuestion(db, {
      id: brandId<OpenQuestionId>({ value: 'oq_after' }),
      sessionId,
      text: 'keep the alias',
      suggestedAnswers: [],
      askedAfterMs,
    });

    expect(Date.parse(question.createdAt)).toBeGreaterThan(askedAfterMs);
  });

  it('isBlocking round-trips and defaults to false', async () => {
    const db = await seed();
    await insertOpenQuestion(db, {
      id: 'oq_blocking' as OpenQuestionId,
      sessionId,
      text: 'must answer',
      suggestedAnswers: [],
      isBlocking: true,
    });
    await insertOpenQuestion(db, {
      id: 'oq_nonblocking' as OpenQuestionId,
      sessionId,
      text: 'can default',
      suggestedAnswers: [],
    });

    const blocking = await getOpenQuestionById({ db, id: 'oq_blocking' as OpenQuestionId });
    const nonblocking = await getOpenQuestionById({ db, id: 'oq_nonblocking' as OpenQuestionId });
    expect(blocking?.isBlocking).toBe(true);
    expect(nonblocking?.isBlocking).toBe(false);
  });

  it('omitted turnOrdinal stores null and reads undefined', async () => {
    const db = await seed();
    await insertOpenQuestion(db, {
      id: 'oq2' as OpenQuestionId,
      sessionId,
      text: 'no ordinal',
      suggestedAnswers: [],
    });

    const open = await listOpenQuestionsForSession(db, sessionId, 'open');
    expect(open[0]!.turnOrdinal).toBeUndefined();
  });

  it('recommendedAnswer round-trips and omitted reads undefined', async () => {
    const db = await seed();
    await insertOpenQuestion(db, {
      id: 'oq_rec' as OpenQuestionId,
      sessionId,
      text: 'with rec',
      suggestedAnswers: ['a', 'b'],
      recommendedAnswer: 'a',
    });
    await insertOpenQuestion(db, {
      id: 'oq_norec' as OpenQuestionId,
      sessionId,
      text: 'no rec',
      suggestedAnswers: [],
    });

    const open = await listOpenQuestionsForSession(db, sessionId, 'open');
    const byId = new Map(open.map((q) => [q.id, q]));
    expect(byId.get('oq_rec' as OpenQuestionId)?.recommendedAnswer).toBe('a');
    expect(byId.get('oq_norec' as OpenQuestionId)?.recommendedAnswer).toBeUndefined();
  });

  it('selectMode round-trips and omitted reads undefined', async () => {
    const db = await seed();
    await insertOpenQuestion(db, {
      id: 'oq_one' as OpenQuestionId,
      sessionId,
      text: 'pick one',
      suggestedAnswers: ['a', 'b'],
      selectMode: 'one',
    });
    await insertOpenQuestion(db, {
      id: 'oq_many' as OpenQuestionId,
      sessionId,
      text: 'pick some',
      suggestedAnswers: ['a', 'b', 'c'],
      selectMode: 'many',
    });
    await insertOpenQuestion(db, {
      id: 'oq_mode_omitted' as OpenQuestionId,
      sessionId,
      text: 'unspecified',
      suggestedAnswers: [],
    });

    const open = await listOpenQuestionsForSession(db, sessionId, 'open');
    const byId = new Map(open.map((q) => [q.id, q]));
    expect(byId.get('oq_one' as OpenQuestionId)?.selectMode).toBe('one');
    expect(byId.get('oq_many' as OpenQuestionId)?.selectMode).toBe('many');
    expect(byId.get('oq_mode_omitted' as OpenQuestionId)?.selectMode).toBeUndefined();
  });

  it('answered list returns rows with turnOrdinal preserved', async () => {
    const db = await seed();
    await insertOpenQuestion(db, {
      id: 'oq3' as OpenQuestionId,
      sessionId,
      text: 'answer me',
      suggestedAnswers: [],
      turnOrdinal: 5,
    });
    await markOpenQuestionAnswered(db, 'oq3' as OpenQuestionId, 'yes');

    const answered = await listOpenQuestionsForSession(db, sessionId, 'answered');
    expect(answered).toHaveLength(1);
    expect(answered[0]!.turnOrdinal).toBe(5);
    expect(answered[0]!.userAnswer).toBe('yes');
    expect(answered[0]!.answerSource).toBe('user');
    expect(answered[0]!.answeredByAgentId).toBeUndefined();
  });

  it('answers a question once: a second answer changes nothing and says so', async () => {
    const db = await seed();
    const id = brandId<OpenQuestionId>({ value: 'oq_once' });
    await insertOpenQuestion(db, { id, sessionId, text: 'one answer', suggestedAnswers: [] });

    expect(await markOpenQuestionAnswered(db, id, 'the first window')).toBe(true);
    expect(await markOpenQuestionAnswered(db, id, 'the second window')).toBe(false);

    const [answered] = await listOpenQuestionsForSession(db, sessionId, 'answered');
    expect(answered?.userAnswer).toBe('the first window');
  });

  it('keeps an answer in one state: claimed, not sent, delivered or open again', async () => {
    const db = await seed();
    const id = brandId<OpenQuestionId>({ value: 'oq_moves' });
    const mine = { atMs: 1_000, by: 'main:a:1' };
    const other = { atMs: 2_000, by: 'win-1:b:1' };
    const unsent = async () =>
      (await listUndeliveredAnswersForSessions({ db, sessionIds: [sessionId] })).map(
        (question) => ({
          claim: question.answerClaim,
          error: question.answerError,
        }),
      );
    await insertOpenQuestion(db, { id, sessionId, text: 'move me', suggestedAnswers: [] });
    await markOpenQuestionAnswered(db, id, 'yes', { source: 'user', claim: mine });

    expect(await unsent()).toEqual([{ claim: mine, error: undefined }]);
    expect(await reopenUndeliveredAnswer({ db, id })).toBe(false);
    expect(await moveAnswer({ db, id, move: { to: 'claimed', claim: other, over: null } })).toBe(
      false,
    );
    expect(await moveAnswer({ db, id, move: { to: 'claimed', claim: other, over: other } })).toBe(
      false,
    );
    expect(await moveAnswer({ db, id, move: { to: 'claimed', claim: other, over: mine } })).toBe(
      true,
    );
    expect(await moveAnswer({ db, id, move: { to: 'not-sent', claim: mine, error: 'late' } })).toBe(
      false,
    );
    expect(
      await moveAnswer({ db, id, move: { to: 'not-sent', claim: other, error: 'full' } }),
    ).toBe(true);
    expect(await unsent()).toEqual([{ claim: undefined, error: 'full' }]);

    expect(await moveAnswer({ db, id, move: { to: 'claimed', claim: mine, over: null } })).toBe(
      true,
    );
    expect(await unsent()).toEqual([{ claim: mine, error: undefined }]);
    expect(await moveAnswer({ db, id, move: { to: 'delivered' } })).toBe(true);
    expect(await unsent()).toEqual([]);
    expect(await reopenUndeliveredAnswer({ db, id })).toBe(false);
  });

  it('hides an answer another agent followed only when the row has no mark at all', async () => {
    const db = await seed();
    const claim = { atMs: 1_000, by: 'main:a:1' };
    const waited = brandId<OpenQuestionId>({ value: 'oq_waited' });
    const byAgent = brandId<OpenQuestionId>({ value: 'oq_by_agent' });
    const old = brandId<OpenQuestionId>({ value: 'oq_old' });
    for (const id of [waited, byAgent, old]) {
      await insertOpenQuestion(db, { id, sessionId, text: id, suggestedAnswers: [] });
    }
    await markOpenQuestionAnswered(db, waited, 'yes', { source: 'user', claim });
    await moveAnswer({ db, id: waited, move: { to: 'waiting', claim } });
    await markOpenQuestionAnswered(db, byAgent, 'yes', { source: 'agent' });
    await markOpenQuestionAnswered(db, old, 'yes');
    await db.execute('UPDATE open_questions SET answer_waited_at = NULL WHERE id = ?', [old]);
    await db.execute(
      `INSERT INTO agents (id, session_id, ordinal, name, status, started_at) VALUES (?, ?, ?, ?, ?, ?)`,
      ['agent-next', sessionId, 0, 'Next', 'running', Date.now() + 1_000],
    );

    const unsent = await listUndeliveredAnswersForSessions({ db, sessionIds: [sessionId] });

    expect(unsent.map(({ id }) => id).sort()).toEqual([byAgent, waited].sort());
  });

  it('lists what an agent never got, also while another question of it is open', async () => {
    const db = await seed();
    const claim = { atMs: 1_000, by: 'main:a:1' };
    const waited = brandId<OpenQuestionId>({ value: 'oq_waited' });
    const open = brandId<OpenQuestionId>({ value: 'oq_open' });
    for (const id of [waited, open]) {
      await insertOpenQuestion(db, { id, sessionId, text: id, suggestedAnswers: [] });
    }
    await markOpenQuestionAnswered(db, waited, 'yes', { source: 'user', claim });
    await moveAnswer({ db, id: waited, move: { to: 'waiting', claim } });

    expect(await listUndeliveredAnswersForSessions({ db, sessionIds: [sessionId] })).toEqual([]);
    const ofNoAgent = await listUndeliveredAnswersOfAgent({ db, sessionId, agentId: null });
    expect(ofNoAgent.map(({ id }) => id)).toEqual([waited]);
    const agentId = brandId<AgentId>({ value: 'agent-next' });
    expect(await listUndeliveredAnswersOfAgent({ db, sessionId, agentId })).toEqual([]);
  });

  it('lists an answer that waits also when its agent was marked done', async () => {
    const db = await seed();
    const agentId = brandId<AgentId>({ value: 'agent-asker' });
    await db.execute(
      'INSERT INTO agents (id, session_id, ordinal, name, status, started_at, done_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [agentId, sessionId, 0, 'Asker', 'completed', 1, Date.now()],
    );
    const claim = { atMs: 1_000, by: 'main:a:1' };
    const waited = brandId<OpenQuestionId>({ value: 'oq_waited' });
    const onItsWay = brandId<OpenQuestionId>({ value: 'oq_on_its_way' });
    for (const id of [waited, onItsWay]) {
      await insertOpenQuestion(db, {
        id,
        sessionId,
        createdByAgentId: agentId,
        text: id,
        suggestedAnswers: [],
      });
      await markOpenQuestionAnswered(db, id, 'yes', { source: 'user', claim });
    }
    await moveAnswer({ db, id: waited, move: { to: 'waiting', claim } });

    const answers = await listUndeliveredAnswersOfAgent({ db, sessionId, agentId });

    expect(answers.map(({ id }) => id)).toEqual([waited]);
    expect(await listUndeliveredAnswersForSessions({ db, sessionIds: [sessionId] })).toEqual([]);
  });

  it('says which saved answer its agent went past, so it never goes out', async () => {
    const db = await seed();
    const agentId = brandId<AgentId>({ value: 'agent-asker' });
    const minute = 60_000;
    const now = Date.now();
    await db.execute(
      'INSERT INTO agents (id, session_id, ordinal, name, status, started_at, last_finished_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [agentId, sessionId, 0, 'Asker', 'completed', now - 5 * minute, now - minute],
    );
    const past = brandId<OpenQuestionId>({ value: 'oq_past' });
    const waits = brandId<OpenQuestionId>({ value: 'oq_waits' });
    const got = brandId<OpenQuestionId>({ value: 'oq_got' });
    for (const id of [past, waits, got]) {
      await insertOpenQuestion(db, {
        id,
        sessionId,
        createdByAgentId: agentId,
        text: id,
        suggestedAnswers: [],
      });
      await markOpenQuestionAnswered(db, id, 'yes');
    }
    await db.execute(
      'UPDATE open_questions SET answer_waited_at = NULL, answered_at = ? WHERE id = ?',
      [now - 10 * minute, past],
    );
    await markOpenQuestionAnswersDelivered({ db, ids: [got] });

    const answered = await listOpenQuestionsForSession(db, sessionId, 'answered');

    expect(
      answered.filter(({ isAnswerLeftBehind }) => isAnswerLeftBehind === true).map(({ id }) => id),
    ).toEqual([past]);
    const goOut = await listUndeliveredAnswersOfAgent({ db, sessionId, agentId });
    expect(goOut.map(({ id }) => id)).toEqual([waits]);
  });

  it('dismisses only an open question, and restores only a dismissed one', async () => {
    const db = await seed();
    const id = brandId<OpenQuestionId>({ value: 'oq_late' });
    await insertOpenQuestion(db, { id, sessionId, text: 'too late', suggestedAnswers: [] });

    expect(await markOpenQuestionDismissed(db, id)).toBe(true);
    await restoreOpenQuestion(db, id);
    await markOpenQuestionAnswered(db, id, 'yes');
    expect(await markOpenQuestionDismissed(db, id)).toBe(false);
    await restoreOpenQuestion(db, id);

    expect(await getOpenQuestionById({ db, id })).toMatchObject({
      status: 'answered',
      userAnswer: 'yes',
    });
  });

  it('opens an answer that did not go out again, with no trace of the failure', async () => {
    const db = await seed();
    const id = brandId<OpenQuestionId>({ value: 'oq_back' });
    const claim = { atMs: 1_000, by: 'main:a:1' };
    await insertOpenQuestion(db, { id, sessionId, text: 'take me back', suggestedAnswers: [] });
    await markOpenQuestionAnswered(db, id, 'yes', { source: 'user', claim });
    await moveAnswer({ db, id, move: { to: 'not-sent', claim, error: 'full' } });

    expect(await reopenUndeliveredAnswer({ db, id })).toBe(true);

    const [open] = await listOpenQuestionsForSession(db, sessionId, 'open');
    expect(open?.answerError).toBeUndefined();
    expect(await listUndeliveredAnswersForSessions({ db, sessionIds: [sessionId] })).toEqual([]);
  });

  it('stores agent answer provenance with the agent id', async () => {
    const db = await seed();
    const agentId = 'agent_answerer' as AgentId;
    await db.execute(
      `INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, ?, ?, ?)`,
      [agentId, sessionId, 0, 'delegate', 'completed'],
    );
    await insertOpenQuestion(db, {
      id: 'oq_agent_answered' as OpenQuestionId,
      sessionId,
      text: 'delegate me',
      suggestedAnswers: [],
    });

    await markOpenQuestionAnswered(db, 'oq_agent_answered' as OpenQuestionId, 'agent answer', {
      source: 'agent',
      agentId,
    });

    const answered = await getOpenQuestionById({
      db,
      id: 'oq_agent_answered' as OpenQuestionId,
    });
    expect(answered?.answerSource).toBe('agent');
    expect(answered?.answeredByAgentId).toBe(agentId);
  });

  it('returns null for a missing id', async () => {
    const db = await seed();

    await expect(
      getOpenQuestionById({ db, id: 'missing_question' as OpenQuestionId }),
    ).resolves.toBeNull();
  });

  it('resolves every matched open question in one pass and counts only the rows it changed', async () => {
    const db = await seed();
    const questions: ReadonlyArray<readonly [string, string]> = [
      ['oq-a', 'Which database?'],
      ['oq-b', '- Which cache layer?'],
      ['oq-c', 'Unrelated question'],
    ];
    for (const [id, text] of questions) {
      await insertOpenQuestion(db, {
        id: id as OpenQuestionId,
        sessionId,
        text,
        suggestedAnswers: [],
      });
    }
    await markOpenQuestionAnswered(db, 'oq-b' as OpenQuestionId, 'redis');

    const resolved = await markOpenQuestionsResolvedByText(db, sessionId, [
      'which database?',
      'which cache layer?',
    ]);

    expect(resolved).toBe(1);
    expect((await listOpenQuestionsForSession(db, sessionId, 'open')).map((q) => q.id)).toEqual([
      'oq-c',
    ]);
  });

  it('reads malformed suggested answers as none instead of failing the list', async () => {
    const db = await seed();
    await insertOpenQuestion(db, {
      id: 'oq-broken' as OpenQuestionId,
      sessionId,
      text: 'which queue?',
      suggestedAnswers: ['sqs'],
    });
    await db.execute("UPDATE open_questions SET suggested_answers = '[1' WHERE id = 'oq-broken'");

    const open = await listOpenQuestionsForSession(db, sessionId, 'open');

    expect(open.map((question) => [question.id, question.suggestedAnswers])).toEqual([
      ['oq-broken', []],
    ]);
  });

  it('reopens an answer the agent has not started on, and refuses one it has', async () => {
    const db = await seed();
    const pending = brandId<OpenQuestionId>({ value: 'oq-pending' });
    const started = brandId<OpenQuestionId>({ value: 'oq-started' });
    for (const id of [pending, started]) {
      await insertOpenQuestion(db, { id, sessionId, text: `which ${id}?`, suggestedAnswers: [] });
      await markOpenQuestionAnswered(db, id, 'sqs');
    }
    await markOpenQuestionAnswersDelivered({ db, ids: [started] });

    expect(await reopenUndeliveredAnswer({ db, id: pending })).toBe(true);
    expect(await reopenUndeliveredAnswer({ db, id: started })).toBe(false);

    const reopened = await getOpenQuestionById({ db, id: pending });
    expect(reopened?.status).toBe('open');
    expect(reopened?.userAnswer).toBeNull();
    expect((await getOpenQuestionById({ db, id: started }))?.status).toBe('answered');

    await markOpenQuestionAnswersDelivered({ db, ids: [pending] });
    expect((await getOpenQuestionById({ db, id: pending }))?.answerDeliveredAt).toBeUndefined();
  });
});
